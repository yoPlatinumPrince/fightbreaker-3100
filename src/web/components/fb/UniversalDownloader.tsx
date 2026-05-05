import { useState, useRef, useCallback } from "react";
import { pollJob, triggerFileDownload } from "../../lib/downloader";

/* ── Types ── */
interface UniversalInfo {
  title: string;
  thumbnail: string;
  url: string;
  extractor: string;
  duration_string?: string;
  uploader?: string;
}

type FormatPreset = "best-video" | "best-audio-mp3" | "best-audio-m4a";

const FORMAT_OPTIONS: { id: FormatPreset; label: string; desc: string; icon: string }[] = [
  { id: "best-video", label: "Best Video", desc: "Highest quality + audio · MP4", icon: "▶" },
  { id: "best-audio-mp3", label: "Best Audio MP3", desc: "320kbps · MP3", icon: "♪" },
  { id: "best-audio-m4a", label: "Best Audio M4A", desc: "Best bitrate · M4A", icon: "♪" },
];

const SUPPORTED_SITES = [
  "Pinterest", "Instagram", "TikTok", "Vimeo", "SoundCloud",
  "Reddit", "Twitter/X", "Facebook", "Dailymotion", "Twitch",
  "Bandcamp", "Mixcloud",
];

/* ── AERuler (inline, no external dep) ── */
function AERuler({ loading, done }: { loading?: boolean; done?: boolean }) {
  return (
    <div className="ae-ruler">
      {Array.from({ length: 41 }, (_, i) => {
        const major = i % 5 === 0;
        return (
          <div
            key={i}
            className={`ae-ruler-tick ${major ? "ae-ruler-tick-major" : "ae-ruler-tick-minor"}`}
            style={{ left: `${(i / 40) * 100}%` }}
          />
        );
      })}
      {(loading || done) && (
        <div
          className="ae-playhead-line"
          style={{ left: done ? "100%" : "50%", transition: done ? "left 0.4s ease" : "none" }}
        >
          <div className="ae-playhead-head" />
        </div>
      )}
    </div>
  );
}

function PanelHeader({ label, right, color }: { label: string; right?: React.ReactNode; color?: string }) {
  return (
    <div className="ae-panel-header">
      <span style={{ width: "3px", height: "14px", background: color ?? "var(--purple)", borderRadius: "1px", flexShrink: 0 }} />
      <span className="ae-panel-header-label">{label}</span>
      <div style={{ flex: 1 }} />
      {right}
    </div>
  );
}

export function UniversalDownloader({ isMobile }: { isMobile?: boolean }) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<UniversalInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<FormatPreset>("best-video");
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState(0);
  const [infoDone, setInfoDone] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFetch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    setLoading(true); setInfoDone(false); setError(null); setInfo(null); setJobStatus(null); setJobProgress(0);
    try {
      const res = await fetch(`/node-api/universal-info?url=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch info");
      setInfo(data);
      setInfoDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const startDownload = useCallback(async () => {
    if (!info) return;
    setJobStatus("starting");
    setJobProgress(0);
    try {
      const res = await fetch("/node-api/universal-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), preset, title: info.title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start download");
      const { jobId } = data;

      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        try {
          const job = await pollJob(jobId);
          setJobProgress(job.overall ?? 0);
          setJobStatus(job.phase ?? job.status);
          if (job.status === "done") {
            clearInterval(pollRef.current!);
            pollRef.current = null;
            triggerFileDownload(jobId, job.filename);
            setJobStatus("done");
            setJobProgress(100);
          }
          if (job.status === "error") {
            clearInterval(pollRef.current!);
            pollRef.current = null;
            setJobStatus("error");
            setError(job.error || "Download failed");
          }
        } catch (_) {
          clearInterval(pollRef.current!);
          pollRef.current = null;
          setJobStatus("error");
        }
      }, 700);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Download failed");
      setJobStatus(null);
    }
  }, [info, url, preset]);

  const isDownloading = jobStatus !== null && jobStatus !== "done" && jobStatus !== "error";

  const extractorColor = (ext: string) => {
    const map: Record<string, string> = {
      instagram: "#e1306c", tiktok: "#010101", pinterest: "#e60023",
      vimeo: "#1ab7ea", soundcloud: "#ff5500", reddit: "#ff4500",
      twitter: "#1da1f2", facebook: "#1877f2", dailymotion: "#0066dc",
      twitch: "#9146ff", bandcamp: "#1da0c3", mixcloud: "#5000ff",
      youtube: "var(--accent)",
    };
    const key = ext.toLowerCase();
    for (const [k, v] of Object.entries(map)) {
      if (key.includes(k)) return v;
    }
    return "var(--blue)";
  };

  return (
    <div className="ae-panel ae-bracketed ae-fadein" style={{ position: "relative" }}>
      <PanelHeader
        label="Universal Downloader"
        color="var(--blue)"
        right={
          <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>
            yt-dlp · 1000+ sites
          </span>
        }
      />
      <AERuler loading={loading} done={infoDone} />

      {/* Supported sites chips */}
      <div style={{ padding: "10px 16px 8px", borderBottom: "1px solid var(--border)", display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
        <span style={{ fontFamily: "var(--font-b)", fontSize: "9px", color: "var(--text3)", fontWeight: 600, letterSpacing: "0.4px", textTransform: "uppercase", marginRight: "2px", flexShrink: 0 }}>Supports</span>
        {SUPPORTED_SITES.map(site => (
          <span
            key={site}
            style={{
              fontFamily: "var(--font-b)", fontSize: "9px", fontWeight: 600,
              padding: "2px 7px", borderRadius: "2px",
              background: "var(--bg3)", border: "1px solid var(--border2)",
              color: "var(--text2)", letterSpacing: "0.2px",
            }}
          >
            {site}
          </span>
        ))}
        <span style={{ fontFamily: "var(--font-b)", fontSize: "9px", color: "var(--text3)" }}>+ more</span>
      </div>

      {/* URL input */}
      <div style={{ padding: isMobile ? "14px" : "16px 20px 12px" }}>
        <form onSubmit={handleFetch}>
          <div className="ae-track-row" style={{ borderRadius: "var(--r)", border: "1px solid var(--border2)", overflow: "hidden", marginBottom: "8px" }}>
            <div className="ae-track-label" style={{ width: isMobile ? "80px" : "110px" }}>
              <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", letterSpacing: "0.5px" }}>URL</span>
            </div>
            <div className="ae-track-content" style={{ padding: 0 }}>
              <input
                ref={inputRef}
                type="text"
                placeholder="https://www.instagram.com/p/… or any supported URL"
                value={url}
                onChange={e => setUrl(e.target.value)}
                className="ae-input"
                style={{ width: "100%", height: "100%", padding: "0 14px", background: "transparent", border: "none", fontSize: "12px", fontFamily: "var(--font-m)", outline: "none", color: "var(--text)" }}
              />
            </div>
            <button
              type="submit"
              disabled={loading || !url.trim()}
              style={{
                background: loading ? "var(--bg3)" : "var(--grad)",
                border: "none", color: "#fff", padding: "0 18px",
                fontFamily: "var(--font-h)", fontWeight: 700, fontSize: "11px",
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", gap: "8px",
                whiteSpace: "nowrap", flexShrink: 0,
                transition: "background .15s", height: "100%",
                minWidth: isMobile ? "70px" : "110px",
              }}
            >
              {loading
                ? <span style={{ width: "11px", height: "11px", border: "2px solid rgba(255,255,255,.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "ae-spin .7s linear infinite", flexShrink: 0 }} />
                : "Analyze →"}
            </button>
          </div>
        </form>

        {error && (
          <div style={{ marginBottom: "12px", display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(232,55,44,.08)", border: "1px solid rgba(232,55,44,.25)", borderLeft: "3px solid var(--accent)", borderRadius: "var(--r)", padding: "8px 14px", fontFamily: "var(--font-m)", fontSize: "11px", color: "var(--accent)" }}>
            ⚠ {error}
          </div>
        )}

        {/* Info result */}
        {info && (
          <div className="ae-fadein" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>

            {/* Footage row */}
            <div className="ae-track-row" style={{ border: "1px solid var(--border)", borderRadius: "var(--r)", overflow: "hidden" }}>
              <div className="ae-track-label" style={{ width: "80px" }}>
                <span style={{ fontSize: "9px" }}>📁</span>
                <span style={{ fontSize: "10px" }}>Footage</span>
              </div>
              <div className="ae-track-content" style={{ gap: "12px" }}>
                {info.thumbnail && (
                  <img
                    src={info.thumbnail}
                    alt=""
                    style={{ width: "56px", height: "32px", objectFit: "cover", borderRadius: "2px", border: "1px solid var(--border2)", flexShrink: 0 }}
                    onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                )}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <p style={{ fontFamily: "var(--font-h)", fontWeight: 700, fontSize: "12px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: isMobile ? "160px" : "380px", letterSpacing: "-0.2px" }}>
                    {info.title}
                  </p>
                  {info.uploader && (
                    <p style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", marginTop: "2px" }}>
                      {info.uploader}{info.duration_string ? ` · ${info.duration_string}` : ""}
                    </p>
                  )}
                </div>
                <span
                  className="ae-tag"
                  style={{
                    background: `${extractorColor(info.extractor)}18`,
                    color: extractorColor(info.extractor),
                    border: `1px solid ${extractorColor(info.extractor)}40`,
                    flexShrink: 0,
                    fontSize: "9px",
                  }}
                >
                  {info.extractor.split(":")[0].toUpperCase()}
                </span>
              </div>
            </div>

            {/* Format selector */}
            <div className="ae-track-row" style={{ border: "1px solid var(--border)", borderRadius: "var(--r)", overflow: "hidden", minHeight: "auto" }}>
              <div className="ae-track-label" style={{ width: "80px", alignSelf: "stretch" }}>
                <span style={{ fontSize: "9px" }}>⚙</span>
                <span style={{ fontSize: "10px" }}>Quality</span>
              </div>
              <div className="ae-track-content" style={{ gap: "6px", flexWrap: "wrap", padding: "10px 14px" }}>
                {FORMAT_OPTIONS.map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setPreset(opt.id)}
                    style={{
                      background: preset === opt.id ? "rgba(79,142,247,.12)" : "var(--bg3)",
                      border: `1px solid ${preset === opt.id ? "rgba(79,142,247,.5)" : "var(--border)"}`,
                      borderRadius: "var(--r)",
                      padding: "6px 12px",
                      cursor: "pointer",
                      display: "flex", flexDirection: "column", gap: "2px",
                      transition: "all .15s",
                      minWidth: "130px",
                    }}
                  >
                    <span style={{ fontFamily: "var(--font-b)", fontSize: "11px", fontWeight: 600, color: preset === opt.id ? "var(--blue)" : "var(--text2)", display: "flex", alignItems: "center", gap: "5px" }}>
                      <span style={{ fontSize: "10px" }}>{opt.icon}</span>
                      {opt.label}
                    </span>
                    <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Download button + progress */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <button
                onClick={startDownload}
                disabled={isDownloading}
                className="ae-btn ae-btn-primary"
                style={{
                  opacity: isDownloading ? 0.7 : 1,
                  cursor: isDownloading ? "not-allowed" : "pointer",
                  background: isDownloading ? "var(--bg3)" : undefined,
                  paddingLeft: "20px", paddingRight: "20px",
                }}
              >
                {isDownloading
                  ? <>
                      <span style={{ width: "11px", height: "11px", border: "2px solid rgba(255,255,255,.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "ae-spin .7s linear infinite" }} />
                      {jobProgress > 0 ? `${jobProgress}%` : "Starting…"}
                    </>
                  : jobStatus === "done"
                    ? "✓ Downloaded"
                    : "↓ Download"}
              </button>

              {isDownloading && (
                <div style={{ flex: 1, minWidth: "120px" }}>
                  <div style={{ height: "3px", background: "var(--bg3)", borderRadius: "2px", overflow: "hidden" }}>
                    <div style={{
                      height: "100%",
                      width: `${jobProgress}%`,
                      background: "var(--grad)",
                      borderRadius: "2px",
                      transition: "width 0.4s ease",
                    }} />
                  </div>
                  <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", marginTop: "3px", display: "block" }}>
                    {jobStatus?.replace(/_/g, " ").toUpperCase()}
                  </span>
                </div>
              )}

              {jobStatus === "done" && (
                <span style={{ fontFamily: "var(--font-m)", fontSize: "10px", color: "var(--green)" }}>
                  ✓ File saved
                </span>
              )}
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
