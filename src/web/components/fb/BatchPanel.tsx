import { useState, useCallback, useRef } from "react";
import type { BatchItem, Format } from "../../lib/types";
import { startDownload, pollJob, triggerFileDownload } from "../../lib/downloader";
import { addHistory } from "../../lib/history";
import { ProgressBar } from "./ProgressBar";
import type { DownloadJob } from "../../lib/types";

interface Props {
  onClose: () => void;
}

type BatchMode = "parallel" | "queue";

export function BatchPanel({ onClose }: Props) {
  const [rawUrls, setRawUrls] = useState("");
  const [items, setItems] = useState<BatchItem[]>([]);
  const [mode, setMode] = useState<BatchMode>("parallel");
  const [jobs, setJobs] = useState<Record<string, DownloadJob>>({});
  const [running, setRunning] = useState(false);
  const pollTimers = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  function updateItem(id: string, patch: Partial<BatchItem>) {
    setItems(prev => prev.map(it => it.id === id ? { ...it, ...patch } : it));
  }

  async function handleFetchAll() {
    const urls = rawUrls.split("\n").map(u => u.trim()).filter(u => u.startsWith("http"));
    if (urls.length === 0) return;

    const newItems: BatchItem[] = urls.map(url => ({
      id: crypto.randomUUID(),
      url,
      status: "fetching",
      info: null,
      error: null,
      jobId: null,
    }));
    setItems(newItems);

    await Promise.all(newItems.map(async (item) => {
      try {
        const res = await fetch(`/node-api/info?url=${encodeURIComponent(item.url)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        updateItem(item.id, { status: "ready", info: data });
      } catch (err: unknown) {
        updateItem(item.id, { status: "error", error: err instanceof Error ? err.message : "Failed" });
      }
    }));
  }

  const pollJob_ = useCallback((jobId: string, itemId: string, info: typeof items[0]["info"]) => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/node-api/job/${jobId}`);
        if (!res.ok) { clearInterval(timer); return; }
        const data: DownloadJob = { ...await res.json(), jobId };
        setJobs(prev => ({ ...prev, [jobId]: data }));

        if (data.status === "done") {
          clearInterval(timer);
          delete pollTimers.current[jobId];
          triggerFileDownload(jobId, data.filename);
          if (info) {
            addHistory({
              title: info.title,
              thumbnail: info.thumbnail,
              uploader: info.uploader,
              formatLabel: "Editor HQ",
              ext: "mp4",
              duration_string: info.duration_string,
            });
          }
        }
        if (data.status === "error") {
          clearInterval(timer);
          delete pollTimers.current[jobId];
        }
      } catch (_) { clearInterval(timer); }
    }, 700);
    pollTimers.current[jobId] = timer;
  }, []);

  async function downloadItem(item: BatchItem) {
    if (!item.info) return;
    const info = item.info;
    const fmt = info.formats.find((f: Format) => f.format_id === info.editor_hq_format_id)
      || info.formats.filter((f: Format) => f.type === "video")[0];
    if (!fmt) return;

    try {
      const jobId = await startDownload({
        url: item.url,
        format_id: fmt.format_id,
        title: info.title,
        ext: fmt.ext,
        audio_only: false,
        codec_family: fmt.codec_family,
        best_aac_audio_id: info.best_aac_audio_id,
      });
      updateItem(item.id, { jobId });
      setJobs(prev => ({ ...prev, [jobId]: { jobId, status: "pending", phase: "starting", progress: 0, overall: 0, speed: "", eta: "", error: null, filename: "" } }));
      pollJob_(jobId, item.id, info);
    } catch (err: unknown) {
      updateItem(item.id, { status: "error", error: err instanceof Error ? err.message : "Failed" });
    }
  }

  async function handleDownloadAll() {
    setRunning(true);
    const readyItems = items.filter(it => it.status === "ready");

    if (mode === "parallel") {
      await Promise.all(readyItems.map(downloadItem));
    } else {
      // Queue: one at a time
      for (const item of readyItems) {
        await downloadItem(item);
        // Wait for this job to complete before next
        if (item.jobId) {
          await new Promise<void>(resolve => {
            const check = setInterval(() => {
              const j = item.jobId ? jobs[item.jobId] : null;
              if (j?.status === "done" || j?.status === "error") { clearInterval(check); resolve(); }
            }, 800);
          });
        }
        await new Promise(r => setTimeout(r, 500));
      }
    }
    setRunning(false);
  }

  const readyCount = items.filter(it => it.status === "ready").length;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 999, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{
        width: "100%", maxWidth: "800px", background: "#F5F5F0",
        maxHeight: "85vh", display: "flex", flexDirection: "column",
        animation: "slideUp 0.25s ease",
      }}>
        <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>

        {/* Header */}
        <div style={{ padding: "24px 28px 16px", background: "#111110", color: "#F5F5F0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#E8372C", letterSpacing: "2px", margin: "0 0 4px" }}>EDITOR HQ QUALITY</p>
            <h2 style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "20px", margin: 0 }}>Batch Download</h2>
          </div>
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            {/* Mode toggle */}
            <div style={{ display: "flex", gap: "0" }}>
              {(["parallel", "queue"] as BatchMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  style={{
                    background: mode === m ? "#E8372C" : "#1A1A18",
                    color: "#fff", border: "none",
                    padding: "8px 14px",
                    fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "10px",
                    letterSpacing: "1px", cursor: "pointer",
                  }}
                >
                  {m === "parallel" ? "PARALLEL" : "QUEUE"}
                </button>
              ))}
            </div>
            <button onClick={onClose} style={{ background: "none", border: "none", color: "#888882", fontSize: "22px", cursor: "pointer" }}>×</button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: "20px 28px" }}>
          {items.length === 0 ? (
            <>
              <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#888882", marginBottom: "10px", letterSpacing: "0.5px" }}>
                Paste YouTube URLs — one per line. All will download at Editor HQ quality.
              </p>
              <textarea
                value={rawUrls}
                onChange={e => setRawUrls(e.target.value)}
                placeholder={"https://youtube.com/watch?v=...\nhttps://youtube.com/watch?v=...\nhttps://youtube.com/watch?v=..."}
                rows={6}
                style={{
                  width: "100%", background: "#1A1A18", border: "1px solid #333",
                  color: "#F5F5F0", padding: "14px 16px", fontFamily: "'Space Mono', monospace",
                  fontSize: "12px", resize: "vertical", outline: "none", boxSizing: "border-box",
                }}
              />
              <button
                onClick={handleFetchAll}
                disabled={!rawUrls.trim()}
                style={{
                  marginTop: "12px", background: "#111110", color: "#F5F5F0",
                  border: "none", padding: "12px 24px",
                  fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "12px",
                  letterSpacing: "1px", cursor: "pointer",
                }}
              >
                FETCH INFO →
              </button>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {items.map(item => {
                const job = item.jobId ? jobs[item.jobId] : null;
                return (
                  <div key={item.id} style={{ background: "#fff", border: "1px solid #E0E0DA", padding: "14px 16px" }}>
                    {item.status === "fetching" && (
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <div style={{ width: "60px", height: "34px", background: "#F0F0EA", animation: "pulse 1.5s infinite" }} />
                        <div>
                          <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#888882" }}>Fetching...</p>
                          <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "11px", color: "#888882", margin: 0 }}>{item.url.slice(0, 60)}...</p>
                        </div>
                      </div>
                    )}
                    {item.status === "error" && (
                      <div>
                        <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#E8372C", margin: 0 }}>⚠ {item.error}</p>
                        <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "11px", color: "#888882", margin: "4px 0 0" }}>{item.url.slice(0, 70)}</p>
                      </div>
                    )}
                    {(item.status === "ready") && item.info && (
                      <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
                        <img src={item.info.thumbnail} alt="" style={{ width: "80px", height: "45px", objectFit: "cover", flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontFamily: "'DM Sans', sans-serif", fontWeight: 600, fontSize: "13px", color: "#111110", margin: "0 0 3px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {item.info.title}
                          </p>
                          <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", margin: 0 }}>
                            {item.info.duration_string} · {item.info.formats.filter((f: Format) => f.type === "video").length} formats
                          </p>
                          {job && <div style={{ marginTop: "8px" }}><ProgressBar job={job} /></div>}
                        </div>
                        {job?.status === "done" && (
                          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#10B981", fontWeight: 700 }}>✓</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        {readyCount > 0 && (
          <div style={{ padding: "16px 28px", borderTop: "1px solid #D8D8D2", display: "flex", gap: "12px", alignItems: "center" }}>
            <button
              onClick={handleDownloadAll}
              disabled={running}
              style={{
                background: running ? "#888" : "#E8372C", color: "#fff", border: "none",
                padding: "13px 28px", fontFamily: "'Space Mono', monospace", fontWeight: 700,
                fontSize: "12px", letterSpacing: "1px", cursor: running ? "not-allowed" : "pointer",
              }}
            >
              {running ? "DOWNLOADING..." : `↓ DOWNLOAD ALL (${readyCount})`}
            </button>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#888882" }}>
              Editor HQ · {mode} mode
            </span>
            <button
              onClick={() => { setItems([]); setRawUrls(""); setJobs({}); }}
              style={{ marginLeft: "auto", background: "none", border: "1px solid #D8D8D2", color: "#888882", padding: "8px 14px", fontFamily: "'Space Mono', monospace", fontSize: "10px", cursor: "pointer" }}
            >
              RESET
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
