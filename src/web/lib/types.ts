export interface Format {
  format_id: string;
  label: string;
  ext: string;
  type: "video" | "audio";
  resolution: string | null;
  height: number;
  fps: number | null;
  filesize: number | null;
  vcodec: string | null;
  acodec: string | null;
  codec_family: "h264" | "vp9" | "av1" | "audio";
  has_audio: boolean;
  tbr: number | null;
  format_note: string | null;
  abr?: number | null;
}

export interface Chapter {
  title: string;
  start_time: number;
  end_time: number;
  start_label: string;
  end_label: string;
}

export interface SubtitleTrack {
  lang: string;
  name: string;
  auto?: boolean;
}

export interface VideoInfo {
  id: string;
  title: string;
  thumbnail: string;
  duration: number;
  duration_string: string;
  uploader: string;
  view_count: number;
  best_aac_audio_id: string;
  editor_hq_format_id: string | null;
  chapters: Chapter[];
  subtitles: SubtitleTrack[];
  storyboard: Storyboard | null;
  formats: Format[];
}

export interface DownloadJob {
  jobId: string;
  status: "pending" | "downloading" | "done" | "error";
  phase: string;
  progress: number;
  overall: number;
  speed: string;
  eta: string;
  error: string | null;
  filename: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  thumbnail: string;
  uploader: string;
  formatLabel: string;
  ext: string;
  downloadedAt: number; // timestamp
  duration_string: string;
}

export interface Storyboard {
  tile_w: number;
  tile_h: number;
  cols: number;
  rows: number;
  fps: number;
  fragments: { url: string; duration: number }[];
}

export interface Clip {
  id: string;
  start: number;
  end: number;
  label: string;
}

export interface BatchItem {
  id: string;
  url: string;
  status: "idle" | "fetching" | "ready" | "error";
  info: VideoInfo | null;
  error: string | null;
  jobId: string | null;
}
