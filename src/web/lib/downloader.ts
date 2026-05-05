import type { DownloadJob } from "./types";

export async function startDownload(params: {
  url: string;
  format_id: string;
  title: string;
  ext: string;
  audio_only: boolean;
  codec_family: string;
  best_aac_audio_id: string;
  trim_start?: number | null;
  trim_end?: number | null;
}): Promise<string> {
  const res = await fetch("/node-api/start-download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to start download");
  return data.jobId;
}

export async function concatClips(params: {
  jobIds: string[];
  title: string;
}): Promise<string> {
  const res = await fetch("/node-api/concat-clips", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to concat clips");
  return data.jobId;
}

export async function pollJob(jobId: string): Promise<DownloadJob & { jobId: string }> {
  const res = await fetch(`/node-api/job/${jobId}`);
  if (!res.ok) throw new Error("Job not found");
  const data = await res.json();
  return { ...data, jobId };
}

export function triggerFileDownload(jobId: string, filename: string): void {
  const a = document.createElement("a");
  a.href = `/node-api/download-file/${jobId}`;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
