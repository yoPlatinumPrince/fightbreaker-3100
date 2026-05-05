import type { DownloadJob } from "../../lib/types";
import { phaseLabel } from "../../lib/utils";

export function ProgressBar({ job }: { job: DownloadJob }) {
  const pct = job.status === "done" ? 100 : job.overall ?? 0;
  const isDone = job.status === "done";
  const isErr = job.status === "error";

  return (
    <div style={{ width: "100%" }}>
      {/* AE-style render progress track */}
      <div style={{
        background: "var(--bg0, #0b0b0e)",
        height: "4px",
        width: "100%",
        overflow: "hidden",
        borderRadius: "2px",
        border: "1px solid var(--border, rgba(255,255,255,0.06))",
        position: "relative",
      }}>
        <div style={{
          height: "100%",
          width: `${pct}%`,
          background: isDone
            ? "linear-gradient(90deg, var(--green, #22d3a0), #4ade80)"
            : isErr
            ? "var(--accent, #E8372C)"
            : "linear-gradient(90deg, var(--purple, #7c6cf8), var(--blue, #4f8ef7))",
          transition: "width 0.35s ease",
          borderRadius: "2px",
        }} />
        {/* shimmer on active */}
        {job.status === "downloading" && (
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
            background: "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.15) 50%, transparent 100%)",
            animation: "ae-shimmer 1.5s infinite",
            backgroundSize: "200% 100%",
          }} />
        )}
      </div>

      {/* Stats */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "5px" }}>
        <span style={{ fontFamily: "var(--font-m, 'JetBrains Mono', monospace)", fontSize: "9px", color: "var(--text3, #55556a)" }}>
          {isErr ? "FAILED" : isDone ? "✓ COMPLETE" : `${phaseLabel(job.phase).toUpperCase()} · ${pct}%`}
        </span>
        {job.status === "downloading" && (
          <div style={{ display: "flex", gap: "8px" }}>
            {job.speed && <span style={{ fontFamily: "var(--font-m, 'JetBrains Mono', monospace)", fontSize: "9px", color: "var(--text3, #55556a)" }}>{job.speed}</span>}
            {job.eta && job.eta !== "Unknown" && <span style={{ fontFamily: "var(--font-m, 'JetBrains Mono', monospace)", fontSize: "9px", color: "var(--text3, #55556a)" }}>ETA {job.eta}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
