export function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K views`;
  return `${n} views`;
}

export function getQualityBadge(height: number): { label: string; color: string } {
  if (height >= 4320) return { label: "8K", color: "#8B5CF6" };
  if (height >= 2160) return { label: "4K", color: "#0EA5E9" };
  if (height >= 1440) return { label: "2K", color: "#10B981" };
  if (height >= 1080) return { label: "FHD", color: "#E8372C" };
  if (height >= 720) return { label: "HD", color: "#F59E0B" };
  return { label: "SD", color: "#888882" };
}

export function secToHMS(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

export function hmsToSec(hms: string): number {
  const parts = hms.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function phaseLabel(phase: string): string {
  switch (phase) {
    case "starting": return "Starting...";
    case "downloading_video": return "Downloading video";
    case "downloading_audio": return "Downloading audio";
    case "encoding": return "Encoding...";
    case "done": return "Done";
    default: return "Processing...";
  }
}
