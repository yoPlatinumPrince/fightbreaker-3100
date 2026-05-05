import { useState, useEffect, useRef } from "react";
import type { DownloadJob } from "../../lib/types";
import { phaseLabel } from "../../lib/utils";

interface ActiveEntry {
  jobId: string;
  title: string;
  formatLabel: string;
  thumbnail: string;
  job: DownloadJob;
}

interface Props {
  entries: ActiveEntry[];
  onDismiss: (jobId: string) => void;
}

function useSmoothedProgress(realPct: number, isActive: boolean, isDone: boolean): number {
  const [display, setDisplay] = useState(realPct);
  const rafRef = useRef<number | null>(null);
  const fakeRef = useRef(0);

  useEffect(() => {
    if (isDone) { setDisplay(100); return; }
    if (!isActive) { setDisplay(realPct); return; }
    if (realPct > fakeRef.current) {
      fakeRef.current = realPct;
      setDisplay(realPct);
    }
    const tick = () => {
      fakeRef.current = fakeRef.current + (82 - fakeRef.current) * 0.012;
      const val = realPct > fakeRef.current ? realPct : fakeRef.current;
      setDisplay(Math.min(val, 99));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [realPct, isActive, isDone]);

  return display;
}

function DownloadEntry({ entry, onDismiss }: { entry: ActiveEntry; onDismiss: (id: string) => void }) {
  const { job } = entry;
  const isActive = job.status === "downloading" || job.status === "pending";
  const isDone = job.status === "done";
  const isError = job.status === "error";
  const realPct = isDone ? 100 : (job.overall ?? 0);
  const displayPct = useSmoothedProgress(realPct, isActive, isDone);
  const isIndeterminate = isActive && realPct === 0;

  return (
    <div style={{
      padding: "14px 16px",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
      display: "flex", gap: "12px", alignItems: "flex-start",
    }}>
      <img
        src={entry.thumbnail}
        alt=""
        style={{ width: "52px", height: "30px", objectFit: "cover", flexShrink: 0, borderRadius: "4px", border: "1px solid rgba(255,255,255,0.07)" }}
      />

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          fontFamily: "var(--font-body, 'Inter', sans-serif)",
          fontSize: "12px",
          fontWeight: 500,
          color: "#e8e8f0",
          margin: "0 0 4px",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>
          {entry.title}
        </p>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
          <span style={{ fontFamily: "var(--font-body, 'Inter', sans-serif)", fontSize: "10px", color: "rgba(107,107,128,0.8)", fontWeight: 500 }}>
            {entry.formatLabel}
          </span>
          <span style={{
            fontFamily: "var(--font-body, 'Inter', sans-serif)",
            fontSize: "10px",
            fontWeight: 600,
            color: isError ? "#E8372C" : isDone ? "#22d3a0" : "#7c6cf8",
          }}>
            {isError ? "Failed" : isDone ? "Saved ✓" : phaseLabel(job.phase)}
          </span>
        </div>

        {(isActive || isDone) && (
          <div>
            <div style={{ background: "rgba(255,255,255,0.06)", height: "3px", width: "100%", overflow: "hidden", borderRadius: "2px", position: "relative" }}>
              {isIndeterminate && (
                <div style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(90deg, transparent 0%, rgba(124,108,248,0.4) 40%, rgba(124,108,248,0.8) 50%, rgba(124,108,248,0.4) 60%, transparent 100%)",
                  animation: "ae-shimmer 1.4s infinite",
                  backgroundSize: "200% 100%",
                }} />
              )}
              {!isIndeterminate && (
                <div style={{
                  height: "100%",
                  width: `${displayPct}%`,
                  background: isDone
                    ? "linear-gradient(90deg, #22d3a0, #4ade80)"
                    : "linear-gradient(90deg, #7c6cf8, #4f8ef7)",
                  borderRadius: "2px",
                  transition: isDone ? "width 0.3s ease" : "none",
                }} />
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "5px" }}>
              <span style={{ fontFamily: "var(--font-body, 'Inter', sans-serif)", fontSize: "10px", color: "rgba(107,107,128,0.7)", fontWeight: 500 }}>
                {isDone ? "100%" : isIndeterminate ? "—" : `${Math.floor(displayPct)}%`}
                {job.speed && !isDone ? ` · ${job.speed}` : ""}
              </span>
              {job.eta && job.eta !== "Unknown" && !isDone && (
                <span style={{ fontFamily: "var(--font-body, 'Inter', sans-serif)", fontSize: "10px", color: "rgba(107,107,128,0.7)" }}>
                  ETA {job.eta}
                </span>
              )}
            </div>
          </div>
        )}

        {isError && (
          <p style={{ fontFamily: "var(--font-body, 'Inter', sans-serif)", fontSize: "10px", color: "#E8372C", margin: "4px 0 0" }}>
            {(job.error || "Unknown error").slice(0, 60)}
          </p>
        )}
      </div>

      {(isDone || isError) && (
        <button
          onClick={() => onDismiss(entry.jobId)}
          style={{
            background: "none", border: "none",
            color: "rgba(107,107,128,0.5)",
            fontSize: "16px", cursor: "pointer", flexShrink: 0, lineHeight: 1,
            transition: "color 0.15s",
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function ActiveDownloads({ entries, onDismiss }: Props) {
  const [collapsed, setCollapsed] = useState(false);

  if (entries.length === 0) return null;

  const activeCount = entries.filter(e => e.job.status === "downloading" || e.job.status === "pending").length;
  const doneCount = entries.filter(e => e.job.status === "done").length;

  return (
    <div style={{
      position: "fixed", bottom: "24px", right: "24px", zIndex: 900,
      width: collapsed ? "200px" : "340px",
      background: "rgba(19,19,26,0.95)",
      backdropFilter: "blur(20px)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: "12px",
      boxShadow: "0 16px 48px rgba(0,0,0,0.6), 0 0 0 1px rgba(124,108,248,0.1)",
      transition: "width 0.2s ease",
      overflow: "hidden",
    }}>
      {/* Header */}
      <div
        style={{
          padding: "12px 16px",
          display: "flex", alignItems: "center", justifyContent: "space-between",
          cursor: "pointer",
          borderBottom: collapsed ? "none" : "1px solid rgba(255,255,255,0.05)",
          background: "rgba(124,108,248,0.05)",
        }}
        onClick={() => setCollapsed(c => !c)}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {activeCount > 0 && (
            <span style={{
              width: "7px", height: "7px", borderRadius: "50%",
              background: "var(--purple, #7c6cf8)",
              display: "inline-block",
              animation: "ae-pulse 1.5s infinite",
              boxShadow: "0 0 8px rgba(124,108,248,0.6)",
            }} />
          )}
          {activeCount === 0 && doneCount > 0 && (
            <span style={{ color: "#22d3a0", fontSize: "13px" }}>✓</span>
          )}
          <span style={{
            fontFamily: "var(--font-head, 'Syne', sans-serif)",
            fontWeight: 700,
            fontSize: "11px",
            color: "#e8e8f0",
            letterSpacing: "0.3px",
          }}>
            {activeCount > 0 ? `${activeCount} Downloading` : `${doneCount} Complete`}
          </span>
        </div>
        <span style={{ color: "rgba(107,107,128,0.6)", fontSize: "11px" }}>
          {collapsed ? "▲" : "▼"}
        </span>
      </div>

      {!collapsed && (
        <div style={{ maxHeight: "360px", overflowY: "auto" }}>
          {entries.map(entry => (
            <DownloadEntry key={entry.jobId} entry={entry} onDismiss={onDismiss} />
          ))}
        </div>
      )}
    </div>
  );
}
