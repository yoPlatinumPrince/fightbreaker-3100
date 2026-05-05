import { useState } from "react";
import type { Format, DownloadJob } from "../../lib/types";
import { formatBytes, getQualityBadge } from "../../lib/utils";
import { ProgressBar } from "./ProgressBar";

interface Props {
  fmt: Format;
  job: DownloadJob | null;
  isEditorHQ?: boolean;
  onDownload: (fmt: Format) => void;
  onCopyUrl: (fmt: Format) => void;
}

const CODEC_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  h264: { bg: "rgba(34,211,160,0.1)",  color: "#22d3a0", border: "rgba(34,211,160,0.25)" },
  av1:  { bg: "rgba(79,142,247,0.1)",  color: "#4f8ef7", border: "rgba(79,142,247,0.25)" },
  vp9:  { bg: "rgba(251,191,36,0.1)",  color: "#fbbf24", border: "rgba(251,191,36,0.25)" },
};

export function FormatCard({ fmt, job, isEditorHQ, onDownload, onCopyUrl }: Props) {
  const [copied, setCopied] = useState(false);

  const isActive = job?.status === "pending" || job?.status === "downloading";
  const isDone = job?.status === "done";
  const isError = job?.status === "error";
  const badge = fmt.type === "video" && fmt.height ? getQualityBadge(fmt.height) : null;

  function btnLabel() {
    if (!job || isError) return "↓  Download";
    if (job.status === "pending") return "Starting...";
    if (job.status === "downloading") return `${Math.round(job.overall ?? 0)}%`;
    if (isDone) return "✓  Saved";
    return "↓  Download";
  }

  async function handleCopy() {
    onCopyUrl(fmt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const codecStyle = fmt.codec_family && CODEC_STYLE[fmt.codec_family] ? CODEC_STYLE[fmt.codec_family] : null;

  return (
    <div
      className="ae-card"
      style={{
        background: "var(--bg2)",
        border: "1px solid var(--border)",
        borderRadius: "10px",
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Subtle gradient top accent */}
      {isEditorHQ && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: "2px",
          background: "linear-gradient(90deg, var(--purple), var(--blue))",
          borderRadius: "10px 10px 0 0",
        }} />
      )}

      {/* Editor HQ tag */}
      {isEditorHQ && (
        <div style={{
          position: "absolute", top: "10px", left: "10px",
          background: "var(--grad)",
          color: "#fff",
          fontFamily: "var(--font-head)",
          fontSize: "8px",
          fontWeight: 700,
          padding: "3px 8px",
          borderRadius: "4px",
          letterSpacing: "0.5px",
          textTransform: "uppercase",
        }}>
          Editor HQ
        </div>
      )}

      {/* Top row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginTop: isEditorHQ ? "18px" : "0" }}>
        <div>
          {/* Resolution + quality badge */}
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "7px" }}>
            <span style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: "18px", color: "var(--text)", letterSpacing: "-0.3px" }}>
              {fmt.label}
            </span>
            {badge && (
              <span style={{
                background: badge.color + "22",
                color: badge.color,
                border: `1px solid ${badge.color}44`,
                fontFamily: "var(--font-body)",
                fontSize: "9px",
                fontWeight: 700,
                padding: "2px 6px",
                borderRadius: "4px",
                letterSpacing: "0.5px",
              }}>
                {badge.label}
              </span>
            )}
          </div>

          {/* Meta row */}
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontFamily: "var(--font-body)", fontSize: "11px", color: "var(--muted)" }}>
              {fmt.type === "video" ? ".mp4" : ".mp3"}
            </span>
            {fmt.fps && (
              <span style={{ fontFamily: "var(--font-body)", fontSize: "11px", color: "var(--muted)" }}>
                · {fmt.fps}fps
              </span>
            )}
            {fmt.type === "video" && codecStyle && (
              <span style={{
                fontFamily: "var(--font-body)",
                fontSize: "10px",
                fontWeight: 600,
                padding: "2px 6px",
                background: codecStyle.bg,
                color: codecStyle.color,
                border: `1px solid ${codecStyle.border}`,
                borderRadius: "4px",
              }}>
                {fmt.codec_family?.toUpperCase()}
              </span>
            )}
            {fmt.type === "audio" && fmt.abr && (
              <span style={{ fontFamily: "var(--font-body)", fontSize: "11px", color: "var(--muted)" }}>
                · {fmt.abr}kbps
              </span>
            )}
            {fmt.type === "video" && (fmt.codec_family === "vp9" || fmt.codec_family === "av1") && (
              <span style={{ fontFamily: "var(--font-body)", fontSize: "10px", color: "rgba(251,191,36,0.7)" }}>transcodes</span>
            )}
          </div>
        </div>

        {/* Right col */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
          {fmt.filesize && (
            <span style={{ fontFamily: "var(--font-body)", fontSize: "12px", color: "var(--muted)", fontWeight: 500 }}>
              {formatBytes(fmt.filesize)}
            </span>
          )}
          <button
            onClick={handleCopy}
            title="Copy stream URL"
            style={{
              background: "var(--bg3)",
              border: "1px solid var(--border2)",
              padding: "3px 8px",
              fontFamily: "var(--font-body)",
              fontSize: "10px",
              fontWeight: 500,
              color: copied ? "var(--green)" : "var(--muted)",
              cursor: "pointer",
              borderRadius: "4px",
              transition: "color 0.15s",
            }}
          >
            {copied ? "Copied!" : "⧉ URL"}
          </button>
        </div>
      </div>

      {/* Progress */}
      {(isActive || isDone) && job && <ProgressBar job={job} />}

      {/* Error */}
      {isError && job?.error && (
        <p style={{ fontFamily: "var(--font-body)", fontSize: "11px", color: "var(--accent)", margin: 0 }}>
          ⚠ {job.error.slice(0, 100)}
        </p>
      )}

      {/* Download button */}
      <button
        onClick={() => { if (!isActive) onDownload(fmt); }}
        disabled={isActive}
        className="ae-dl-btn"
        style={{
          background: isDone ? "rgba(34,211,160,0.15)" : isActive ? "var(--bg3)" : "rgba(124,108,248,0.15)",
          color: isDone ? "var(--green)" : isActive ? "var(--muted)" : "var(--purple)",
          border: `1px solid ${isDone ? "rgba(34,211,160,0.3)" : isActive ? "var(--border)" : "rgba(124,108,248,0.3)"}`,
          padding: "10px 16px",
          fontFamily: "var(--font-head)",
          fontWeight: 700,
          fontSize: "12px",
          letterSpacing: "0.3px",
          cursor: isActive ? "not-allowed" : "pointer",
          textAlign: "center",
          borderRadius: "6px",
          width: "100%",
        }}
      >
        {btnLabel()}
      </button>
    </div>
  );
}
