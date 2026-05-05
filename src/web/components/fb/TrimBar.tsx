import { useState, useRef, useCallback } from "react";
import { secToHMS, hmsToSec } from "../../lib/utils";
import type { Chapter, Clip, Storyboard } from "../../lib/types";
import { StoryboardPreview } from "./StoryboardPreview";

const CLIP_COLORS = ["#E8372C", "#0EA5E9", "#10B981", "#F59E0B", "#8B5CF6"];

function genId() {
  return Math.random().toString(36).slice(2, 9);
}

interface Props {
  duration: number;
  chapters: Chapter[];
  storyboard: Storyboard | null;
  // Single-clip legacy (used when clips.length === 0 / multiclip disabled)
  trimStart: number | null;
  trimEnd: number | null;
  onChange: (start: number | null, end: number | null) => void;
  // Multi-clip
  clips: Clip[];
  clipMode: "separate" | "merged";
  onClipsChange: (clips: Clip[], mode: "separate" | "merged") => void;
}

export function TrimBar({
  duration, chapters, trimStart, trimEnd, storyboard,
  onChange, clips, clipMode, onClipsChange,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [startInput, setStartInput] = useState(trimStart != null ? secToHMS(trimStart) : "");
  const [endInput, setEndInput] = useState(trimEnd != null ? secToHMS(trimEnd) : "");
  const [enabled, setEnabled] = useState(false);
  const [multiEnabled, setMultiEnabled] = useState(false);
  const [hoverSec, setHoverSec] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState(0);
  // For editing a specific clip's time inputs
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [clipStartInput, setClipStartInput] = useState("");
  const [clipEndInput, setClipEndInput] = useState("");

  const start = trimStart ?? 0;
  const end = trimEnd ?? duration;
  const startPct = (start / duration) * 100;
  const endPct = (end / duration) * 100;
  const clipDuration = end - start;

  function toggleEnabled() {
    if (enabled) {
      setEnabled(false);
      setStartInput(""); setEndInput("");
      onChange(null, null);
    } else {
      setEnabled(true);
    }
  }

  function toggleMulti() {
    if (multiEnabled) {
      setMultiEnabled(false);
      onClipsChange([], clipMode);
    } else {
      setMultiEnabled(true);
      // seed with current single clip if set, else default 0→duration/4
      if (trimStart != null || trimEnd != null) {
        onClipsChange([{ id: genId(), start: trimStart ?? 0, end: trimEnd ?? duration, label: "Clip 1" }], clipMode);
      } else {
        const quarter = Math.floor(duration / 4);
        onClipsChange([{ id: genId(), start: 0, end: quarter, label: "Clip 1" }], clipMode);
      }
    }
  }

  function addClip() {
    if (clips.length >= 5) return;
    const lastEnd = clips.length > 0 ? clips[clips.length - 1].end : 0;
    const newStart = Math.min(lastEnd, duration - 5);
    const newEnd = Math.min(newStart + Math.max(Math.floor((duration - newStart) / 4), 5), duration);
    onClipsChange([...clips, { id: genId(), start: newStart, end: newEnd, label: `Clip ${clips.length + 1}` }], clipMode);
  }

  function removeClip(id: string) {
    const next = clips.filter(c => c.id !== id);
    onClipsChange(next, clipMode);
    if (editingClipId === id) setEditingClipId(null);
  }

  function updateClip(id: string, start: number, end: number) {
    onClipsChange(clips.map(c => c.id === id ? { ...c, start, end } : c), clipMode);
  }

  function applyInputs() {
    const s = startInput ? hmsToSec(startInput) : null;
    const e = endInput ? hmsToSec(endInput) : null;
    if (s != null && s < 0) return;
    if (e != null && e > duration) return;
    if (s != null && e != null && s >= e) return;
    onChange(s, e);
  }

  function openClipEdit(clip: Clip) {
    setEditingClipId(clip.id);
    setClipStartInput(secToHMS(clip.start));
    setClipEndInput(secToHMS(clip.end));
  }

  function applyClipInputs(id: string) {
    const s = clipStartInput ? hmsToSec(clipStartInput) : null;
    const e = clipEndInput ? hmsToSec(clipEndInput) : null;
    if (s == null || e == null) return;
    if (s < 0 || e > duration || s >= e) return;
    updateClip(id, s, e);
  }

  function handleChapterClick(ch: Chapter) {
    if (multiEnabled) {
      // Add chapter as a clip
      if (clips.length >= 5) return;
      const exists = clips.find(c => Math.abs(c.start - ch.start_time) < 0.5);
      if (exists) return;
      onClipsChange([...clips, { id: genId(), start: ch.start_time, end: ch.end_time, label: ch.title.slice(0, 20) }], clipMode);
    } else {
      setStartInput(ch.start_label);
      setEndInput(ch.end_label);
      onChange(ch.start_time, ch.end_time);
    }
  }

  // Drag handle for single clip
  const startDrag = useCallback((which: "start" | "end") => (e: React.MouseEvent) => {
    e.preventDefault();
    const track = trackRef.current;
    if (!track) return;
    function onMove(ev: MouseEvent) {
      const rect = track!.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const sec = Math.round(pct * duration * 10) / 10;
      if (which === "start") {
        const newStart = Math.min(sec, (trimEnd ?? duration) - 1);
        setStartInput(secToHMS(newStart));
        onChange(newStart, trimEnd);
      } else {
        const newEnd = Math.max(sec, (trimStart ?? 0) + 1);
        setEndInput(secToHMS(newEnd));
        onChange(trimStart, newEnd);
      }
    }
    function onUp() { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [duration, trimStart, trimEnd, onChange]);

  // Drag handle for multi-clip
  const startClipDrag = useCallback((clipId: string, which: "start" | "end") => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const track = trackRef.current;
    if (!track) return;
    function onMove(ev: MouseEvent) {
      const rect = track!.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const sec = Math.round(pct * duration * 10) / 10;
      const clip = clips.find(c => c.id === clipId);
      if (!clip) return;
      if (which === "start") {
        const newStart = Math.min(sec, clip.end - 0.5);
        updateClip(clipId, Math.max(0, newStart), clip.end);
      } else {
        const newEnd = Math.max(sec, clip.start + 0.5);
        updateClip(clipId, clip.start, Math.min(duration, newEnd));
      }
    }
    function onUp() { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration, clips]);

  function onTrackMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverSec(pct * duration);
    setHoverX(e.clientX - rect.left);
  }

  const totalMultiDuration = clips.reduce((sum, c) => sum + (c.end - c.start), 0);

  return (
    <div style={{ background: "#fff", border: "1px solid #E0E0DA", padding: "18px 20px 14px" }}>
      {/* ── Header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: (enabled || multiEnabled) ? "16px" : "0", flexWrap: "wrap", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span style={{ fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "12px", color: "#111110", letterSpacing: "1px" }}>
            ✂ TRIM
          </span>
          {enabled && !multiEnabled && (trimStart != null || trimEnd != null) && (
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#E8372C" }}>
              {secToHMS(clipDuration)}
            </span>
          )}
          {multiEnabled && clips.length > 0 && (
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#0EA5E9" }}>
              {clips.length} clips · {secToHMS(totalMultiDuration)}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          {/* Multi-clip toggle */}
          <button
            onClick={toggleMulti}
            title="Multi-clip mode"
            style={{
              background: multiEnabled ? "#0EA5E9" : "transparent",
              color: multiEnabled ? "#fff" : "#888882",
              border: `1px solid ${multiEnabled ? "#0EA5E9" : "#D8D8D2"}`,
              padding: "5px 12px", fontFamily: "'Space Mono', monospace", fontWeight: 700,
              fontSize: "10px", letterSpacing: "1px", cursor: "pointer",
            }}
          >
            MULTI
          </button>
          {/* Single trim toggle */}
          {!multiEnabled && (
            <button
              onClick={toggleEnabled}
              style={{
                background: enabled ? "#E8372C" : "#111110", color: "#fff", border: "none",
                padding: "5px 14px", fontFamily: "'Space Mono', monospace", fontWeight: 700,
                fontSize: "10px", letterSpacing: "1px", cursor: "pointer",
              }}
            >
              {enabled ? "CANCEL" : "ENABLE"}
            </button>
          )}
        </div>
      </div>

      {/* ── Single-clip mode ── */}
      {enabled && !multiEnabled && (
        <>
          {/* Time inputs */}
          <div style={{ display: "flex", gap: "12px", marginBottom: "14px", alignItems: "flex-end", flexWrap: "wrap" }}>
            <div>
              <label style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", display: "block", marginBottom: "4px", letterSpacing: "1px" }}>START</label>
              <input
                value={startInput} placeholder="0:00"
                onChange={(e) => setStartInput(e.target.value)}
                onBlur={applyInputs} onKeyDown={(e) => e.key === "Enter" && applyInputs()}
                style={{ width: "90px", background: "#F5F5F0", border: "1px solid #D8D8D2", padding: "8px 10px", fontFamily: "'Space Mono', monospace", fontSize: "13px", color: "#111110", outline: "none" }}
              />
            </div>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "18px", color: "#D8D8D2", paddingBottom: "6px" }}>→</span>
            <div>
              <label style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", display: "block", marginBottom: "4px", letterSpacing: "1px" }}>END</label>
              <input
                value={endInput} placeholder={secToHMS(duration)}
                onChange={(e) => setEndInput(e.target.value)}
                onBlur={applyInputs} onKeyDown={(e) => e.key === "Enter" && applyInputs()}
                style={{ width: "90px", background: "#F5F5F0", border: "1px solid #D8D8D2", padding: "8px 10px", fontFamily: "'Space Mono', monospace", fontSize: "13px", color: "#111110", outline: "none" }}
              />
            </div>
            <button onClick={applyInputs} style={{ background: "#111110", color: "#fff", border: "none", padding: "8px 16px", fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "11px", cursor: "pointer" }}>
              SET
            </button>
            {trimStart != null && trimEnd != null && (
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#10B981", paddingBottom: "4px" }}>
                ✓ {secToHMS(clipDuration)}
              </span>
            )}
          </div>

          {/* Storyboard previews */}
          {storyboard && (trimStart != null || trimEnd != null) && (
            <div style={{ display: "flex", gap: "20px", marginBottom: "14px", alignItems: "flex-start" }}>
              {trimStart != null && <StoryboardPreview storyboard={storyboard} second={trimStart} label={`START · ${secToHMS(trimStart)}`} size={140} />}
              {trimEnd != null && <StoryboardPreview storyboard={storyboard} second={trimEnd} label={`END · ${secToHMS(trimEnd)}`} size={140} />}
            </div>
          )}

          {/* Single scrubber */}
          <SingleScrubber
            trackRef={trackRef}
            duration={duration}
            startPct={startPct}
            endPct={endPct}
            hoverSec={hoverSec}
            hoverX={hoverX}
            storyboard={storyboard}
            chapters={chapters}
            onChapterClick={handleChapterClick}
            onTrackMouseMove={onTrackMouseMove}
            onMouseLeave={() => setHoverSec(null)}
            onStartDrag={startDrag("start")}
            onEndDrag={startDrag("end")}
          />

          {/* Chapter buttons */}
          {chapters.length > 0 && (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "12px", alignItems: "center" }}>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882", letterSpacing: "1px" }}>CHAPTERS:</span>
              {chapters.map(ch => (
                <button key={ch.start_time} onClick={() => handleChapterClick(ch)} title={`${ch.start_label} → ${ch.end_label}`}
                  style={{ background: "#F0F0EA", border: "1px solid #D8D8D2", padding: "3px 8px", fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#111110", cursor: "pointer", maxWidth: "140px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {ch.title}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Multi-clip mode ── */}
      {multiEnabled && (
        <>
          {/* Mode toggle + add button */}
          <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "14px", flexWrap: "wrap" }}>
            <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", letterSpacing: "1px" }}>OUTPUT:</span>
            {(["separate", "merged"] as const).map(m => (
              <button key={m} onClick={() => onClipsChange(clips, m)}
                style={{
                  background: clipMode === m ? "#111110" : "transparent",
                  color: clipMode === m ? "#fff" : "#888882",
                  border: `1px solid ${clipMode === m ? "#111110" : "#D8D8D2"}`,
                  padding: "4px 12px", fontFamily: "'Space Mono', monospace", fontWeight: 700,
                  fontSize: "10px", letterSpacing: "1px", cursor: "pointer",
                }}>
                {m === "separate" ? "SEPARATE FILES" : "MERGED FILE"}
              </button>
            ))}
            <div style={{ flex: 1 }} />
            {clips.length < 5 && (
              <button onClick={addClip}
                style={{ background: "#0EA5E9", color: "#fff", border: "none", padding: "5px 14px", fontFamily: "'Space Mono', monospace", fontWeight: 700, fontSize: "10px", letterSpacing: "1px", cursor: "pointer" }}>
                + ADD CLIP
              </button>
            )}
          </div>

          {/* Clip rows */}
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "14px" }}>
            {clips.map((clip, idx) => {
              const color = CLIP_COLORS[idx % CLIP_COLORS.length];
              const dur = clip.end - clip.start;
              const isEditing = editingClipId === clip.id;
              return (
                <div key={clip.id} style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", background: "#F8F8F5", border: `1px solid ${color}30`, padding: "8px 10px" }}>
                  <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: color, flexShrink: 0 }} />
                  <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#111110", minWidth: "50px" }}>{clip.label}</span>
                  {isEditing ? (
                    <>
                      <input value={clipStartInput} onChange={e => setClipStartInput(e.target.value)}
                        onBlur={() => applyClipInputs(clip.id)} onKeyDown={e => e.key === "Enter" && applyClipInputs(clip.id)}
                        style={{ width: "80px", background: "#fff", border: "1px solid #D8D8D2", padding: "4px 6px", fontFamily: "'Space Mono', monospace", fontSize: "11px", outline: "none" }}
                      />
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "12px", color: "#D8D8D2" }}>→</span>
                      <input value={clipEndInput} onChange={e => setClipEndInput(e.target.value)}
                        onBlur={() => applyClipInputs(clip.id)} onKeyDown={e => e.key === "Enter" && applyClipInputs(clip.id)}
                        style={{ width: "80px", background: "#fff", border: "1px solid #D8D8D2", padding: "4px 6px", fontFamily: "'Space Mono', monospace", fontSize: "11px", outline: "none" }}
                      />
                      <button onClick={() => { applyClipInputs(clip.id); setEditingClipId(null); }}
                        style={{ background: "#111110", color: "#fff", border: "none", padding: "4px 10px", fontFamily: "'Space Mono', monospace", fontSize: "10px", cursor: "pointer" }}>OK</button>
                    </>
                  ) : (
                    <>
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: color, cursor: "pointer" }} onClick={() => openClipEdit(clip)}>
                        {secToHMS(clip.start)} → {secToHMS(clip.end)}
                      </span>
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882" }}>({secToHMS(dur)})</span>
                    </>
                  )}
                  <div style={{ flex: 1 }} />
                  <button onClick={() => removeClip(clip.id)}
                    style={{ background: "transparent", color: "#888882", border: "none", padding: "2px 6px", fontFamily: "'Space Mono', monospace", fontSize: "12px", cursor: "pointer", lineHeight: 1 }}
                    title="Remove clip">×</button>
                </div>
              );
            })}
          </div>

          {/* Multi scrubber */}
          <div style={{ position: "relative" }}>
            <div
              ref={trackRef}
              style={{ position: "relative", height: "40px", background: "#F0F0EA", cursor: "crosshair" }}
              onMouseMove={onTrackMouseMove}
              onMouseLeave={() => setHoverSec(null)}
            >
              {/* Chapter ticks */}
              {chapters.map(ch => (
                <div key={ch.start_time} title={ch.title} onClick={() => handleChapterClick(ch)}
                  style={{ position: "absolute", top: 0, bottom: 0, left: `${(ch.start_time / duration) * 100}%`, width: "2px", background: "#888882", opacity: 0.5, cursor: "pointer" }}
                />
              ))}

              {/* Clip ranges */}
              {clips.map((clip, idx) => {
                const color = CLIP_COLORS[idx % CLIP_COLORS.length];
                const lPct = (clip.start / duration) * 100;
                const rPct = (clip.end / duration) * 100;
                return (
                  <div key={clip.id}>
                    {/* Fill */}
                    <div style={{ position: "absolute", top: 0, bottom: 0, left: `${lPct}%`, width: `${rPct - lPct}%`, background: `${color}22`, borderTop: `2px solid ${color}`, borderBottom: `2px solid ${color}` }} />
                    {/* Start handle */}
                    <div onMouseDown={startClipDrag(clip.id, "start")}
                      style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${lPct}% - 5px)`, width: "10px", background: color, cursor: "ew-resize", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ width: "2px", height: "14px", background: "#fff" }} />
                    </div>
                    {/* End handle */}
                    <div onMouseDown={startClipDrag(clip.id, "end")}
                      style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${rPct}% - 5px)`, width: "10px", background: color, cursor: "ew-resize", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ width: "2px", height: "14px", background: "#fff" }} />
                    </div>
                    {/* Clip index label */}
                    <div style={{ position: "absolute", top: "2px", left: `${lPct + 0.5}%`, fontFamily: "'Space Mono', monospace", fontSize: "9px", color, fontWeight: 700, pointerEvents: "none", userSelect: "none" }}>
                      {idx + 1}
                    </div>
                  </div>
                );
              })}

              {/* Hover line */}
              {hoverSec != null && storyboard && (
                <div style={{ position: "absolute", top: 0, bottom: 0, left: hoverX, width: "1px", background: "rgba(0,0,0,0.25)", pointerEvents: "none", zIndex: 5 }}>
                  <div style={{ position: "absolute", bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", pointerEvents: "none", zIndex: 10 }}>
                    <StoryboardPreview storyboard={storyboard} second={hoverSec} size={100} />
                    <div style={{ textAlign: "center", fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882", marginTop: "2px" }}>{secToHMS(hoverSec)}</div>
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>0:00</span>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>{secToHMS(duration / 2)}</span>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>{secToHMS(duration)}</span>
            </div>
          </div>

          {/* Chapter quick-add */}
          {chapters.length > 0 && (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "12px", alignItems: "center" }}>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882", letterSpacing: "1px" }}>+ CHAPTERS:</span>
              {chapters.map(ch => (
                <button key={ch.start_time} onClick={() => handleChapterClick(ch)} title={`Add ${ch.start_label}→${ch.end_label}`}
                  style={{ background: "#F0F0EA", border: "1px solid #D8D8D2", padding: "3px 8px", fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#111110", cursor: "pointer", maxWidth: "140px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {ch.title}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Single scrubber sub-component ─────────────────────────────────────────────
interface ScrubberProps {
  trackRef: React.RefObject<HTMLDivElement>;
  duration: number;
  startPct: number;
  endPct: number;
  hoverSec: number | null;
  hoverX: number;
  storyboard: Storyboard | null;
  chapters: Chapter[];
  onChapterClick: (ch: Chapter) => void;
  onTrackMouseMove: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave: () => void;
  onStartDrag: (e: React.MouseEvent) => void;
  onEndDrag: (e: React.MouseEvent) => void;
}

function SingleScrubber({ trackRef, duration, startPct, endPct, hoverSec, hoverX, storyboard, chapters, onChapterClick, onTrackMouseMove, onMouseLeave, onStartDrag, onEndDrag }: ScrubberProps) {
  return (
    <div style={{ position: "relative" }}>
      <div ref={trackRef} style={{ position: "relative", height: "36px", background: "#F0F0EA", cursor: "crosshair" }}
        onMouseMove={onTrackMouseMove} onMouseLeave={onMouseLeave}>
        {/* Selected range */}
        <div style={{ position: "absolute", top: 0, bottom: 0, left: `${startPct}%`, width: `${endPct - startPct}%`, background: "rgba(232,55,44,0.12)", borderTop: "2px solid #E8372C", borderBottom: "2px solid #E8372C" }} />
        {/* Chapter ticks */}
        {chapters.map(ch => (
          <div key={ch.start_time} title={ch.title} onClick={() => onChapterClick(ch)}
            style={{ position: "absolute", top: 0, bottom: 0, left: `${(ch.start_time / duration) * 100}%`, width: "2px", background: "#888882", opacity: 0.6, cursor: "pointer" }}
          />
        ))}
        {/* Hover preview */}
        {hoverSec != null && storyboard && (
          <div style={{ position: "absolute", top: 0, bottom: 0, left: hoverX, width: "1px", background: "rgba(232,55,44,0.5)", pointerEvents: "none", zIndex: 5 }}>
            <div style={{ position: "absolute", bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", pointerEvents: "none", zIndex: 10 }}>
              <StoryboardPreview storyboard={storyboard} second={hoverSec} size={100} />
              <div style={{ textAlign: "center", fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882", marginTop: "2px" }}>{secToHMS(hoverSec)}</div>
            </div>
          </div>
        )}
        {/* Start handle */}
        <div onMouseDown={onStartDrag} style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${startPct}% - 6px)`, width: "12px", background: "#E8372C", cursor: "ew-resize", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: "2px", height: "14px", background: "#fff" }} />
        </div>
        {/* End handle */}
        <div onMouseDown={onEndDrag} style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${endPct}% - 6px)`, width: "12px", background: "#E8372C", cursor: "ew-resize", zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: "2px", height: "14px", background: "#fff" }} />
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px" }}>
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>0:00</span>
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>{secToHMS(duration / 2)}</span>
        <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#888882" }}>{secToHMS(duration)}</span>
      </div>
    </div>
  );
}
