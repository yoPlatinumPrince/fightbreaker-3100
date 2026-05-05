import { Hono } from 'hono';
import { cors } from "hono/cors";
import { spawn } from "child_process";

const app = new Hono();

// Proxy all /node-api/* requests to the local Node.js API server
app.all('/node-api/*', async (c) => {
  const url = new URL(c.req.url);
  const target = `http://localhost:9032${url.pathname}${url.search}`;
  const req = new Request(target, {
    method: c.req.method,
    headers: c.req.raw.headers,
    body: ['GET', 'HEAD'].includes(c.req.method) ? undefined : c.req.raw.body,
  });
  try {
    return await fetch(req);
  } catch (_) {
    return c.json({ error: 'API server unavailable' }, 503);
  }
});

const apiApp = new Hono().basePath('api');

apiApp.use(cors({ origin: "*" }));

apiApp.get('/ping', (c) => c.json({ message: `Pong! ${Date.now()}` }));

// Fetch video info + all available formats
apiApp.get('/info', async (c) => {
  const url = c.req.query('url');
  if (!url) return c.json({ error: 'URL is required' }, 400);

  // Validate it's a YouTube URL
  const ytRegex = /^(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/|embed\/)|youtu\.be\/)/;
  if (!ytRegex.test(url)) {
    return c.json({ error: 'Please enter a valid YouTube URL' }, 400);
  }

  try {
    const result = await runYtDlp(['--dump-json', '--no-playlist', url]);
    const info = JSON.parse(result);

    // Build format list
    const formats: Format[] = [];

    // Add all video+audio combined formats
    if (info.formats) {
      for (const f of info.formats) {
        if (!f.url) continue;

        const hasVideo = f.vcodec && f.vcodec !== 'none';
        const hasAudio = f.acodec && f.acodec !== 'none';

        if (hasVideo) {
          const height = f.height || 0;
          const label = height
            ? `${height}p`
            : f.format_note || f.format_id;

          formats.push({
            format_id: f.format_id,
            label,
            ext: f.ext || 'mp4',
            type: 'video',
            resolution: f.resolution || (height ? `${f.width || '?'}x${height}` : null),
            height: f.height || 0,
            width: f.width || 0,
            fps: f.fps || null,
            filesize: f.filesize || f.filesize_approx || null,
            vcodec: f.vcodec || null,
            acodec: f.acodec || null,
            has_audio: hasAudio,
            tbr: f.tbr || null,
            format_note: f.format_note || null,
          });
        } else if (hasAudio && !hasVideo) {
          formats.push({
            format_id: f.format_id,
            label: f.format_note || `Audio ${f.abr ? f.abr + 'kbps' : f.format_id}`,
            ext: f.ext || 'webm',
            type: 'audio',
            resolution: null,
            height: 0,
            width: 0,
            fps: null,
            filesize: f.filesize || f.filesize_approx || null,
            vcodec: null,
            acodec: f.acodec || null,
            has_audio: true,
            tbr: f.tbr || null,
            format_note: f.format_note || null,
            abr: f.abr || null,
          });
        }
      }
    }

    // Sort: video by height desc, then audio
    const videoFormats = formats
      .filter(f => f.type === 'video')
      .sort((a, b) => (b.height || 0) - (a.height || 0));
    const audioFormats = formats.filter(f => f.type === 'audio');

    return c.json({
      id: info.id,
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      duration_string: info.duration_string,
      uploader: info.uploader,
      view_count: info.view_count,
      formats: [...videoFormats, ...audioFormats],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: 'Failed to fetch video info. ' + message }, 500);
  }
});

// Download endpoint — streams the file back
apiApp.get('/download', async (c) => {
  const url = c.req.query('url');
  const formatId = c.req.query('format_id');
  const title = c.req.query('title') || 'video';
  const ext = c.req.query('ext') || 'mp4';
  const isAudioOnly = c.req.query('audio_only') === '1';

  if (!url || !formatId) {
    return c.json({ error: 'url and format_id are required' }, 400);
  }

  // Sanitize filename
  const safeTitle = title.replace(/[^\w\s\-_.()]/g, '').trim().slice(0, 100) || 'video';
  const filename = `${safeTitle}.${ext}`;

  try {
    const args: string[] = [];

    if (isAudioOnly) {
      args.push('-f', formatId, '-x', '--audio-format', 'mp3', '-o', '-', '--no-playlist', url);
    } else {
      // For video-only formats, merge with best audio
      args.push('-f', `${formatId}+bestaudio/best[height<=${formatId}]/best`, '-o', '-', '--no-playlist', '--merge-output-format', ext, url);
    }

    const ytdlp = spawn('yt-dlp', args);

    const chunks: Buffer[] = [];
    for await (const chunk of ytdlp.stdout) {
      chunks.push(chunk as Buffer);
    }

    const buffer = Buffer.concat(chunks);

    const mimeType = isAudioOnly ? 'audio/mpeg' :
      ext === 'webm' ? 'video/webm' : 'video/mp4';

    return new Response(buffer, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
      }
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: 'Download failed. ' + message }, 500);
  }
});

function runYtDlp(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn('yt-dlp', args);
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr || `yt-dlp exited with code ${code}`));
    });
  });
}

interface Format {
  format_id: string;
  label: string;
  ext: string;
  type: 'video' | 'audio';
  resolution: string | null;
  height: number;
  width: number;
  fps: number | null;
  filesize: number | null;
  vcodec: string | null;
  acodec: string | null;
  has_audio: boolean;
  tbr: number | null;
  format_note: string | null;
  abr?: number | null;
}

app.route("/", apiApp);
export default app;
