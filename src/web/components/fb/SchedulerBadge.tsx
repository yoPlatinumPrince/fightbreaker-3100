import { useState, useEffect, useRef } from "react";

interface Props {
  onTrigger: () => void; // called when scheduled time arrives
}

function msUntil(hh: number, mm: number): number {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hh, mm, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1); // tomorrow
  return target.getTime() - now.getTime();
}

function fmtCountdown(ms: number): string {
  if (ms <= 0) return "now";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function SchedulerBadge({ onTrigger }: Props) {
  const [open, setOpen] = useState(false);
  const [timeValue, setTimeValue] = useState(""); // "HH:MM"
  const [scheduled, setScheduled] = useState(false);
  const [msLeft, setMsLeft] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function clear() {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; }
  }

  function cancel() {
    clear();
    setScheduled(false);
    setTimeValue("");
    setOpen(false);
  }

  function schedule() {
    if (!timeValue) return;
    const [hhStr, mmStr] = timeValue.split(":");
    const hh = parseInt(hhStr, 10);
    const mm = parseInt(mmStr, 10);
    if (isNaN(hh) || isNaN(mm)) return;

    clear();
    const ms = msUntil(hh, mm);
    setMsLeft(ms);
    setScheduled(true);
    setOpen(false);

    timerRef.current = setTimeout(() => {
      clear();
      setScheduled(false);
      onTrigger();
    }, ms);

    tickRef.current = setInterval(() => {
      setMsLeft(prev => {
        const next = prev - 1000;
        return next < 0 ? 0 : next;
      });
    }, 1000);
  }

  useEffect(() => () => clear(), []);

  if (scheduled) {
    return (
      <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
        <div style={{
          display: "flex", alignItems: "center", gap: "6px",
          background: "#FEF3C7", border: "1px solid #F59E0B",
          padding: "4px 10px", cursor: "default",
        }}>
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#92400E", letterSpacing: "1px" }}>⏰ SCHEDULED</span>
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#D97706", fontWeight: 700 }}>
            {fmtCountdown(msLeft)}
          </span>
          <button
            onClick={cancel}
            title="Cancel schedule"
            style={{ background: "none", border: "none", color: "#92400E", cursor: "pointer", padding: "0 2px", fontFamily: "'Space Mono', monospace", fontSize: "11px", lineHeight: 1 }}
          >
            ×
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        onClick={() => setOpen(o => !o)}
        title="Schedule download"
        style={{
          background: open ? "#F59E0B" : "transparent",
          color: open ? "#fff" : "#888882",
          border: `1px solid ${open ? "#F59E0B" : "#D8D8D2"}`,
          padding: "5px 10px", fontFamily: "'Space Mono', monospace",
          fontSize: "11px", cursor: "pointer", lineHeight: 1,
        }}
      >
        ⏰
      </button>

      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 200,
          background: "#fff", border: "1px solid #E0E0DA",
          padding: "14px 16px", minWidth: "200px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
        }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", letterSpacing: "1px", marginBottom: "10px" }}>SCHEDULE DOWNLOAD</div>
          <input
            type="time"
            value={timeValue}
            onChange={e => setTimeValue(e.target.value)}
            style={{
              width: "100%", background: "#F5F5F0", border: "1px solid #D8D8D2",
              padding: "8px 10px", fontFamily: "'Space Mono', monospace", fontSize: "14px",
              color: "#111110", outline: "none", marginBottom: "10px", boxSizing: "border-box",
            }}
          />
          {timeValue && (
            <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", marginBottom: "10px" }}>
              Starts in ~{fmtCountdown(msUntil(parseInt(timeValue.split(":")[0]), parseInt(timeValue.split(":")[1])))}
            </div>
          )}
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              onClick={schedule}
              disabled={!timeValue}
              style={{
                flex: 1, background: timeValue ? "#F59E0B" : "#D8D8D2", color: "#fff",
                border: "none", padding: "8px", fontFamily: "'Space Mono', monospace",
                fontWeight: 700, fontSize: "10px", letterSpacing: "1px",
                cursor: timeValue ? "pointer" : "not-allowed",
              }}
            >
              SET
            </button>
            <button
              onClick={() => setOpen(false)}
              style={{ background: "transparent", color: "#888882", border: "1px solid #D8D8D2", padding: "8px 12px", fontFamily: "'Space Mono', monospace", fontSize: "10px", cursor: "pointer" }}
            >
              CANCEL
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
