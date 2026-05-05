import { useState } from "react";
import type { HistoryEntry } from "../../lib/types";
import { getHistory, clearHistory, removeHistoryEntry } from "../../lib/history";

interface Props {
  onClose: () => void;
  onReload?: (url: string) => void;
}

export function HistoryDrawer({ onClose, onReload }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[]>(getHistory);

  function handleClear() {
    clearHistory();
    setEntries([]);
  }

  function handleRemove(id: string) {
    removeHistoryEntry(id);
    setEntries(getHistory());
  }

  function timeAgo(ts: number): string {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  return (
    <div style={{
      position: "fixed", top: 0, right: 0, bottom: 0, width: "360px",
      background: "#111110", color: "#F5F5F0", zIndex: 1000,
      boxShadow: "-8px 0 40px rgba(0,0,0,0.4)",
      display: "flex", flexDirection: "column",
      animation: "slideIn 0.2s ease",
    }}>
      <style>{`@keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>

      {/* Header */}
      <div style={{ padding: "24px 20px 16px", borderBottom: "1px solid #222220", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#E8372C", letterSpacing: "2px", margin: "0 0 4px" }}>DOWNLOAD</p>
          <h2 style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "18px", margin: 0 }}>History</h2>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {entries.length > 0 && (
            <button onClick={handleClear} style={{ background: "none", border: "1px solid #333", color: "#888882", padding: "6px 12px", fontFamily: "'Space Mono', monospace", fontSize: "10px", cursor: "pointer", letterSpacing: "1px" }}>
              CLEAR ALL
            </button>
          )}
          <button onClick={onClose} style={{ background: "none", border: "none", color: "#888882", fontSize: "20px", cursor: "pointer", lineHeight: 1 }}>×</button>
        </div>
      </div>

      {/* List */}
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 0" }}>
        {entries.length === 0 ? (
          <div style={{ padding: "48px 20px", textAlign: "center" }}>
            <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "12px", color: "#444442" }}>No downloads yet.</p>
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              style={{ padding: "12px 20px", borderBottom: "1px solid #1A1A18", display: "flex", gap: "12px", alignItems: "flex-start" }}
            >
              <img
                src={entry.thumbnail}
                alt=""
                style={{ width: "72px", height: "40px", objectFit: "cover", flexShrink: 0, border: "1px solid #222" }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{
                  fontFamily: "'DM Sans', sans-serif", fontSize: "12px", color: "#F5F5F0",
                  margin: "0 0 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}>
                  {entry.title}
                </p>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#E8372C" }}>
                    {entry.formatLabel}
                  </span>
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#555552" }}>
                    .{entry.ext}
                  </span>
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#555552" }}>
                    {timeAgo(entry.downloadedAt)}
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                {onReload && (
                  <button
                    onClick={() => { onClose(); }}
                    title="Reload this video"
                    style={{ background: "none", border: "1px solid #333", color: "#888882", padding: "4px 8px", fontFamily: "'Space Mono', monospace", fontSize: "9px", cursor: "pointer" }}
                  >
                    ↺
                  </button>
                )}
                <button
                  onClick={() => handleRemove(entry.id)}
                  style={{ background: "none", border: "none", color: "#444442", fontSize: "14px", cursor: "pointer", padding: "2px 4px" }}
                >
                  ×
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ padding: "12px 20px", borderTop: "1px solid #1A1A18" }}>
        <p style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#333330", textAlign: "center" }}>
          Stored locally · {entries.length}/50
        </p>
      </div>
    </div>
  );
}
