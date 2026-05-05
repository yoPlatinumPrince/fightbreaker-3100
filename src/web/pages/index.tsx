import { useState, useRef, useEffect, useCallback } from "react";
import type { Format, VideoInfo, DownloadJob, Clip } from "../lib/types";
import { formatViews } from "../lib/utils";
import { startDownload, pollJob, triggerFileDownload, concatClips } from "../lib/downloader";
import { addHistory } from "../lib/history";
import { FormatCard } from "../components/fb/FormatCard";
import { TrimBar } from "../components/fb/TrimBar";
import { HistoryDrawer } from "../components/fb/HistoryDrawer";
import { BatchPanel } from "../components/fb/BatchPanel";
import { ActiveDownloads } from "../components/fb/ActiveDownloads";
import { SchedulerBadge } from "../components/fb/SchedulerBadge";
import { UniversalDownloader } from "../components/fb/UniversalDownloader";

/* ─── CSS ──────────────────────────────────────────────────────────── */
const AE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}

/* ── Dark theme (default) ── */
:root,[data-theme="dark"]{
  --bg0:#0b0b0e; --bg1:#111116; --bg2:#17171e; --bg3:#1e1e27; --bg4:#252530;
  --border:rgba(255,255,255,0.06); --border2:rgba(255,255,255,0.10); --border3:rgba(255,255,255,0.16);
  --text:#dddde8; --text2:#9999b0; --text3:#55556a;
  --surface:#ffffff08; --surface2:#ffffff03;
  --shadow:rgba(0,0,0,0.5);
}
/* ── Light theme ── */
[data-theme="light"]{
  --bg0:#f0f0f4; --bg1:#fafafa; --bg2:#e8e8ef; --bg3:#dddde8; --bg4:#d0d0dc;
  --border:rgba(0,0,0,0.08); --border2:rgba(0,0,0,0.12); --border3:rgba(0,0,0,0.18);
  --text:#1a1a2e; --text2:#555570; --text3:#9999b0;
  --surface:rgba(0,0,0,0.03); --surface2:rgba(0,0,0,0.015);
  --shadow:rgba(0,0,0,0.12);
}

:root{
  --accent:#E8372C; --purple:#7c6cf8; --blue:#4f8ef7;
  --green:#22d3a0; --amber:#f59e0b;
  --grad:linear-gradient(135deg,#7c6cf8,#4f8ef7);
  --panel-h:28px; --r:4px;
  --font-h:'Syne',sans-serif; --font-b:'Inter',sans-serif; --font-m:'JetBrains Mono',monospace;
}

body{background:var(--bg0);color:var(--text);font-family:var(--font-b)}
::selection{background:rgba(124,108,248,0.3)}
::-webkit-scrollbar{width:3px;height:3px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--bg4);border-radius:2px}

/* panels */
.ae-panel{background:var(--bg1);border:1px solid var(--border);border-radius:var(--r);overflow:hidden}
.ae-panel-header{height:var(--panel-h);background:var(--bg2);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 10px;gap:8px;user-select:none}
.ae-panel-header-label{font-family:var(--font-b);font-size:11px;font-weight:600;color:var(--text2);letter-spacing:.3px;text-transform:uppercase}

/* ruler */
.ae-ruler{height:20px;background:var(--bg2);border-bottom:1px solid var(--border);position:relative;overflow:hidden;flex-shrink:0}
.ae-ruler-tick{position:absolute;bottom:0;width:1px;background:var(--border3)}
.ae-ruler-tick-major{height:11px;background:var(--text3)}
.ae-ruler-tick-minor{height:5px}
.ae-ruler-label{position:absolute;bottom:2px;font-family:var(--font-m);font-size:8px;color:var(--text3);transform:translateX(-50%)}

/* playhead */
.ae-playhead-line{
  position:absolute; top:0; bottom:0; width:2px;
  background:var(--accent);
  box-shadow:0 0 8px 1px var(--accent),0 0 2px var(--accent);
  transition:left 0.08s linear;
  z-index:10;
  pointer-events:none;
}
.ae-playhead-head{
  position:absolute; top:0; left:50%; transform:translateX(-50%);
  width:0; height:0;
  border-left:4px solid transparent;
  border-right:4px solid transparent;
  border-top:6px solid var(--accent);
}

/* timecode */
.ae-timecode{font-family:var(--font-m);font-size:11px;font-weight:500;color:var(--text3);letter-spacing:1px;background:var(--bg0);border:1px solid var(--border);padding:2px 8px;border-radius:2px}

/* corner brackets */
.ae-bracketed{position:relative}
.ae-bracketed::before,.ae-bracketed::after{content:'';position:absolute;width:12px;height:12px;border-color:var(--border3);border-style:solid;pointer-events:none;z-index:1}
.ae-bracketed::before{top:-1px;left:-1px;border-width:1px 0 0 1px}
.ae-bracketed::after{bottom:-1px;right:-1px;border-width:0 1px 1px 0}

/* track rows */
.ae-track-row{border-bottom:1px solid var(--border);display:flex;align-items:stretch;min-height:36px;transition:background .1s}
.ae-track-row:hover{background:var(--surface)}
.ae-track-label{width:140px;flex-shrink:0;background:var(--bg2);border-right:1px solid var(--border);display:flex;align-items:center;padding:0 12px;gap:7px;font-family:var(--font-b);font-size:11px;font-weight:500;color:var(--text2)}
.ae-track-content{flex:1;display:flex;align-items:center;padding:0 14px}

/* tags */
.ae-tag{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 7px;border-radius:2px;font-family:var(--font-b);font-size:9px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}

/* inputs */
.ae-input{background:var(--bg0)!important;border:1px solid var(--border2)!important;color:var(--text)!important;font-family:var(--font-b)!important;border-radius:var(--r)!important;outline:none!important;transition:border-color .15s,box-shadow .15s!important}
.ae-input:focus{border-color:var(--purple)!important;box-shadow:0 0 0 3px rgba(124,108,248,.12)!important}

/* buttons */
.ae-btn{font-family:var(--font-b);font-weight:600;font-size:12px;cursor:pointer;border:none;border-radius:var(--r);transition:all .15s;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.ae-btn-primary{background:var(--grad);color:#fff;padding:10px 22px}
.ae-btn-primary:hover{filter:brightness(1.1);box-shadow:0 4px 20px rgba(124,108,248,.35)}
.ae-btn-ghost{background:transparent;border:1px solid var(--border2)!important;color:var(--text2);padding:6px 14px}
.ae-btn-ghost:hover{border-color:var(--purple)!important;color:var(--purple);background:rgba(124,108,248,.07)!important}

/* nav */
.ae-nav-tool{height:28px;padding:0 12px;background:transparent;border:none;border-right:1px solid var(--border);font-family:var(--font-b);font-size:11px;font-weight:500;color:var(--text2);cursor:pointer;display:flex;align-items:center;gap:5px;transition:background .12s,color .12s;white-space:nowrap}
.ae-nav-tool:hover{background:var(--bg3);color:var(--text)}

/* seps */
.ae-sep{width:1px;background:var(--border);align-self:stretch;flex-shrink:0}
.ae-hsep{height:1px;background:var(--border);width:100%}

/* tabs */
.ae-tab{height:var(--panel-h);padding:0 14px;background:var(--bg2);border:none;border-right:1px solid var(--border);font-family:var(--font-b);font-size:11px;font-weight:600;color:var(--text3);cursor:pointer;transition:all .12s;display:flex;align-items:center;gap:6px;white-space:nowrap}
.ae-tab:hover{color:var(--text2);background:var(--bg3)}
.ae-tab-active{color:var(--text)!important;background:var(--bg1)!important;border-bottom:2px solid var(--purple)!important}

/* format card */
.ae-format-card{background:var(--bg1);border:1px solid var(--border);border-radius:var(--r);overflow:hidden;transition:border-color .15s,box-shadow .15s,transform .15s}
.ae-format-card:hover{border-color:rgba(124,108,248,.35);box-shadow:0 0 0 1px rgba(124,108,248,.1),0 8px 24px rgba(0,0,0,.4);transform:translateY(-1px)}

/* theme toggle */
.ae-theme-toggle{
  position:relative; display:flex; align-items:center;
  width:44px; height:20px; cursor:pointer;
  background:var(--bg0); border:1px solid var(--border2);
  border-radius:10px; padding:0 3px;
  transition:border-color .2s;
}
.ae-theme-toggle:hover{border-color:var(--purple)}
.ae-theme-knob{
  width:14px; height:14px; border-radius:50%;
  background:var(--grad);
  transition:transform .22s cubic-bezier(.4,0,.2,1);
  flex-shrink:0;
  box-shadow:0 1px 4px rgba(0,0,0,.4);
}
.ae-theme-knob-dark{transform:translateX(0)}
.ae-theme-knob-light{transform:translateX(22px)}

/* mobile drawer */
.ae-drawer-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);z-index:200;animation:ae-fadein .2s ease}
.ae-drawer{
  position:fixed; bottom:0; left:0; right:0;
  background:var(--bg1); border-top:1px solid var(--border2);
  border-radius:16px 16px 0 0;
  z-index:201; max-height:80vh; overflow-y:auto;
  animation:ae-slide-up .28s cubic-bezier(.4,0,.2,1);
}
.ae-drawer-handle{width:36px;height:4px;background:var(--border3);border-radius:2px;margin:10px auto 14px}

/* mobile fab */
.ae-fab{
  position:fixed; bottom:24px; left:50%; transform:translateX(-50%);
  display:flex; gap:10px; z-index:199; align-items:center;
}
.ae-fab-btn{
  display:flex; align-items:center; gap:6px;
  background:var(--bg2); border:1px solid var(--border2);
  border-radius:20px; padding:8px 16px;
  font-family:var(--font-b); font-size:12px; font-weight:600;
  color:var(--text2); cursor:pointer;
  box-shadow:0 4px 20px var(--shadow);
  transition:all .15s;
}
.ae-fab-btn:hover{border-color:var(--purple);color:var(--purple);background:rgba(124,108,248,.1)}
.ae-fab-btn-active{border-color:var(--purple)!important;color:var(--purple)!important;background:rgba(124,108,248,.12)!important}

/* ── animations ── */
@keyframes ae-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.7)}}
@keyframes ae-spin{to{transform:rotate(360deg)}}
@keyframes ae-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes ae-fadein{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes ae-slide-up{from{transform:translateY(100%)}to{transform:translateY(0)}}
@keyframes ae-scan{0%{top:-100%}100%{top:200%}}
@keyframes ae-iris-open{0%{clip-path:circle(0% at 50% 50%);opacity:0}60%{clip-path:circle(55% at 50% 50%);opacity:1}100%{clip-path:circle(150% at 50% 50%);opacity:1}}
@keyframes ae-hud-in{from{opacity:0;letter-spacing:6px}to{opacity:1;letter-spacing:.3px}}
@keyframes ae-flicker{0%,100%{opacity:1}92%{opacity:1}93%{opacity:.4}94%{opacity:1}97%{opacity:.6}98%{opacity:1}}

.ae-fadein{animation:ae-fadein .35s ease both}
.ae-iris-open{animation:ae-iris-open .6s cubic-bezier(.4,0,.2,1) both}
.ae-grad-text{background:var(--grad);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
.ae-flicker{animation:ae-flicker 8s infinite}

/* scanline effect */
.ae-scanlines{pointer-events:none;position:absolute;inset:0;overflow:hidden;border-radius:inherit;z-index:5}
.ae-scanlines::before{content:'';position:absolute;left:0;right:0;height:40%;background:linear-gradient(to bottom,transparent,rgba(124,108,248,.04),transparent);animation:ae-scan 4s linear infinite}
.ae-scanlines::after{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,.03) 2px,rgba(0,0,0,.03) 4px);pointer-events:none}

/* ── responsive ── */
@media(max-width:768px){
  .ae-sidebar-left,.ae-sidebar-right{display:none!important}
  .ae-menu-items{display:none!important}
  .ae-toolbar-labels{display:none!important}
}
@media(min-width:769px){
  .ae-fab{display:none!important}
}
`;

/* ─── Animated Ruler with Playhead ────────────────────────────────── */
function AERuler({ loading, done }: { loading?: boolean; done?: boolean }) {
  const [playPct, setPlayPct] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const DURATION = 2800; // ms for one sweep

  useEffect(() => {
    if (loading) {
      // Continuous sweep while loading
      const animate = (ts: number) => {
        if (!startRef.current) startRef.current = ts;
        const elapsed = (ts - startRef.current) % DURATION;
        setPlayPct((elapsed / DURATION) * 100);
        rafRef.current = requestAnimationFrame(animate);
      };
      rafRef.current = requestAnimationFrame(animate);
    } else {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (done) {
        // Ease to end
        const start = performance.now();
        const from = playPct;
        const ease = (ts: number) => {
          const t = Math.min((ts - start) / 400, 1);
          setPlayPct(from + (100 - from) * (1 - Math.pow(1 - t, 3)));
          if (t < 1) rafRef.current = requestAnimationFrame(ease);
        };
        rafRef.current = requestAnimationFrame(ease);
      } else {
        setPlayPct(0);
      }
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [loading, done]);

  const ticks = [];
  const count = 40;
  for (let i = 0; i <= count; i++) {
    const major = i % 5 === 0;
    ticks.push(
      <div key={i} className={`ae-ruler-tick ${major ? "ae-ruler-tick-major" : "ae-ruler-tick-minor"}`}
        style={{ left: `${(i / count) * 100}%` }} />
    );
    if (major && i > 0) {
      ticks.push(
        <span key={`l${i}`} className="ae-ruler-label" style={{ left: `${(i / count) * 100}%` }}>
          {String(i * 3).padStart(2, "0")}f
        </span>
      );
    }
  }

  return (
    <div className="ae-ruler">
      {ticks}
      {(loading || done) && (
        <div className="ae-playhead-line" style={{ left: `${playPct}%` }}>
          <div className="ae-playhead-head" />
        </div>
      )}
    </div>
  );
}

/* ─── Panel header ─────────────────────────────────────────────────── */
function PanelHeader({ label, right, color }: { label: string; right?: React.ReactNode; color?: string }) {
  return (
    <div className="ae-panel-header">
      <span style={{ width: "3px", height: "14px", background: color ?? "var(--purple)", borderRadius: "1px", flexShrink: 0 }} />
      <span className="ae-panel-header-label">{label}</span>
      <div style={{ flex: 1 }} />
      {right}
    </div>
  );
}

/* ─── Timecode ─────────────────────────────────────────────────────── */
function Timecode({ val }: { val: string }) {
  return <span className="ae-timecode">{val}</span>;
}

/* ─── Theme Toggle ─────────────────────────────────────────────────── */
function ThemeToggle({ theme, onToggle }: { theme: "dark" | "light"; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="ae-theme-toggle"
      title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      style={{ border: "none", outline: "none" }}
    >
      <div className={`ae-theme-knob ${theme === "dark" ? "ae-theme-knob-dark" : "ae-theme-knob-light"}`} />
      <span style={{
        position: "absolute",
        right: theme === "dark" ? "5px" : undefined,
        left: theme === "light" ? "5px" : undefined,
        fontSize: "9px", color: "var(--text3)", fontFamily: "var(--font-m)",
        pointerEvents: "none",
      }}>
        {theme === "dark" ? "☾" : "☀"}
      </span>
    </button>
  );
}

/* ─── Logo with iris-open animation ───────────────────────────────── */
function AppLogo() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 60); return () => clearTimeout(t); }, []);
  return (
    <div style={{
      width: "36px", height: "28px",
      background: ready ? "var(--grad)" : "transparent",
      display: "flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0, borderRight: "1px solid var(--border)",
      fontFamily: "var(--font-h)", fontWeight: 800, fontSize: "12px", color: "#fff",
      letterSpacing: "-0.5px", overflow: "hidden", position: "relative",
      transition: "background .4s",
      className: ready ? "ae-iris-open" : "",
    }}>
      <span className={ready ? "ae-iris-open ae-flicker" : ""} style={{ opacity: ready ? 1 : 0 }}>fb</span>
      {/* Scanline */}
      <div className="ae-scanlines" />
    </div>
  );
}


/* ─── Mobile Drawer ────────────────────────────────────────────────── */
function MobileDrawer({ title, color, children, onClose }: {
  title: string; color?: string; children: React.ReactNode; onClose: () => void;
}) {
  return (
    <>
      <div className="ae-drawer-overlay" onClick={onClose} />
      <div className="ae-drawer">
        <div className="ae-drawer-handle" />
        <PanelHeader label={title} color={color} right={
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text3)", fontSize: "16px", cursor: "pointer" }}>✕</button>
        } />
        <div style={{ padding: "16px", paddingBottom: "32px" }}>
          {children}
        </div>
      </div>
    </>
  );
}

/* ─── Main ─────────────────────────────────────────────────────────── */
export default function Index() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysisDone, setAnalysisDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [activeTab, setActiveTab] = useState<"video" | "audio">("video");
  const [trimStart, setTrimStart] = useState<number | null>(null);
  const [trimEnd, setTrimEnd] = useState<number | null>(null);
  const [jobs, setJobs] = useState<Record<string, DownloadJob>>({});
  const [formatJobs, setFormatJobs] = useState<Record<string, string>>({});
  const [showHistory, setShowHistory] = useState(false);
  const [showBatch, setShowBatch] = useState(false);
  const [subtitleDownloading, setSubtitleDownloading] = useState<string | null>(null);
  const [copyingUrl, setCopyingUrl] = useState<string | null>(null);
  const [activeEntries, setActiveEntries] = useState<Record<string, { title: string; formatLabel: string; thumbnail: string; job: DownloadJob }>>({});
  const [clips, setClips] = useState<Clip[]>([]);
  const [clipMode, setClipMode] = useState<"separate" | "merged">("separate");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [mobileDrawer, setMobileDrawer] = useState<"project" | "properties" | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);
  const pollTimers = useRef<Record<string, ReturnType<typeof setInterval>>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  // Detect mobile
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Apply theme to root
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Ctrl+V shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const active = document.activeElement;
      const isInInput = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || (active as HTMLElement)?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key === "v" && active !== inputRef.current && !isInInput) {
        e.preventDefault();
        navigator.clipboard.readText().then((text) => {
          if (text.includes("youtube.com") || text.includes("youtu.be")) {
            setUrl(text.trim());
            inputRef.current?.focus();
            setTimeout(() => {
              document.getElementById("analyze-form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
            }, 100);
          } else inputRef.current?.focus();
        }).catch(() => inputRef.current?.focus());
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => { return () => { Object.values(pollTimers.current).forEach(clearInterval); }; }, []);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;
    setLoading(true); setAnalysisDone(false); setError(null); setInfo(null);
    setJobs({}); setFormatJobs({}); setTrimStart(null); setTrimEnd(null); setClips([]);
    try {
      const res = await fetch(`/node-api/info?url=${encodeURIComponent(trimmedUrl)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch info");
      setInfo(data);
      setAnalysisDone(true);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally { setLoading(false); }
  }

  const startPollJob = useCallback((jobId: string, fmt: Format, videoInfo: VideoInfo) => {
    const timer = setInterval(async () => {
      try {
        const data = await pollJob(jobId);
        setJobs(prev => ({ ...prev, [jobId]: data }));
        setActiveEntries(prev => ({ ...prev, [jobId]: { title: videoInfo.title, formatLabel: fmt.label, thumbnail: videoInfo.thumbnail, job: data } }));
        if (data.status === "done") {
          clearInterval(timer); delete pollTimers.current[jobId];
          triggerFileDownload(jobId, data.filename);
          addHistory({ title: videoInfo.title, thumbnail: videoInfo.thumbnail, uploader: videoInfo.uploader, formatLabel: fmt.label, ext: fmt.type === "audio" ? "mp3" : "mp4", duration_string: videoInfo.duration_string });
        }
        if (data.status === "error") { clearInterval(timer); delete pollTimers.current[jobId]; }
      } catch (_) { clearInterval(timer); }
    }, 700);
    pollTimers.current[jobId] = timer;
  }, []);

  const startPollConcatJob = useCallback((jobId: string, videoInfo: VideoInfo) => {
    const timer = setInterval(async () => {
      try {
        const data = await pollJob(jobId);
        setJobs(prev => ({ ...prev, [jobId]: data }));
        setActiveEntries(prev => ({ ...prev, [jobId]: { title: videoInfo.title, formatLabel: "Merged clips", thumbnail: videoInfo.thumbnail, job: data } }));
        if (data.status === "done") { clearInterval(timer); delete pollTimers.current[jobId]; triggerFileDownload(jobId, data.filename); }
        if (data.status === "error") { clearInterval(timer); delete pollTimers.current[jobId]; }
      } catch (_) { clearInterval(timer); }
    }, 700);
    pollTimers.current[jobId] = timer;
  }, []);

  async function handleDownload(fmt: Format) {
    if (!info) return;
    if (clips.length > 0) { await handleMultiClipDownload(fmt); return; }
    try {
      const jobId = await startDownload({ url: url.trim(), format_id: fmt.format_id, title: info.title, ext: fmt.ext, audio_only: fmt.type === "audio", codec_family: fmt.codec_family, best_aac_audio_id: info.best_aac_audio_id, trim_start: trimStart, trim_end: trimEnd });
      setJobs(prev => ({ ...prev, [jobId]: { jobId, status: "pending", phase: "starting", progress: 0, overall: 0, speed: "", eta: "", error: null, filename: "" } }));
      setFormatJobs(prev => ({ ...prev, [fmt.format_id]: jobId }));
      startPollJob(jobId, fmt, info);
    } catch (err: unknown) { alert(err instanceof Error ? err.message : "Failed to start download"); }
  }

  async function handleMultiClipDownload(fmt: Format) {
    if (!info || clips.length === 0) return;
    if (clipMode === "separate") {
      for (const clip of clips) {
        try {
          const jobId = await startDownload({ url: url.trim(), format_id: fmt.format_id, title: `${info.title} - ${clip.label}`, ext: fmt.ext, audio_only: fmt.type === "audio", codec_family: fmt.codec_family, best_aac_audio_id: info.best_aac_audio_id, trim_start: clip.start, trim_end: clip.end });
          setJobs(prev => ({ ...prev, [jobId]: { jobId, status: "pending", phase: "starting", progress: 0, overall: 0, speed: "", eta: "", error: null, filename: "" } }));
          startPollJob(jobId, { ...fmt, label: `${fmt.label} · ${clip.label}` }, info);
        } catch (err: unknown) { alert(`Clip ${clip.label}: ${err instanceof Error ? err.message : err}`); }
      }
    } else {
      const ids: string[] = [];
      for (const clip of clips) {
        try {
          const jobId = await startDownload({ url: url.trim(), format_id: fmt.format_id, title: `${info.title} - ${clip.label}`, ext: fmt.ext, audio_only: fmt.type === "audio", codec_family: fmt.codec_family, best_aac_audio_id: info.best_aac_audio_id, trim_start: clip.start, trim_end: clip.end });
          ids.push(jobId);
          setJobs(prev => ({ ...prev, [jobId]: { jobId, status: "pending", phase: "starting", progress: 0, overall: 0, speed: "", eta: "", error: null, filename: "" } }));
          startPollJob(jobId, { ...fmt, label: `${fmt.label} · ${clip.label}` }, info);
        } catch (err: unknown) { alert(`Clip ${clip.label}: ${err instanceof Error ? err.message : err}`); return; }
      }
      await new Promise<void>((res, rej) => {
        const t = setInterval(async () => {
          const s = await Promise.all(ids.map(id => pollJob(id)));
          const err = s.find(x => x.status === "error");
          if (err) { clearInterval(t); rej(new Error(err.error ?? "")); }
          if (s.every(x => x.status === "done")) { clearInterval(t); res(); }
        }, 1000);
      }).catch(e => { alert(`Concat failed: ${(e as Error).message}`); });
      try {
        const cjid = await concatClips({ jobIds: ids, title: info.title });
        setJobs(prev => ({ ...prev, [cjid]: { jobId: cjid, status: "pending", phase: "encoding", progress: 0, overall: 50, speed: "", eta: "", error: null, filename: "" } }));
        startPollConcatJob(cjid, info);
      } catch (e: unknown) { alert(`Concat: ${e instanceof Error ? e.message : e}`); }
    }
  }

  async function handleCopyUrl(fmt: Format) {
    if (!info || copyingUrl === fmt.format_id) return;
    setCopyingUrl(fmt.format_id);
    try {
      const res = await fetch(`/node-api/stream-url?url=${encodeURIComponent(url.trim())}&format_id=${fmt.format_id}`);
      const data = await res.json();
      if (data.urls?.[0]) await navigator.clipboard.writeText(data.urls[0]);
    } catch (_) {}
    setCopyingUrl(null);
  }

  async function handleSubtitle(lang: string, isAuto: boolean) {
    if (!info || subtitleDownloading) return;
    setSubtitleDownloading(lang);
    try {
      const res = await fetch(`/node-api/subtitle?${new URLSearchParams({ url: url.trim(), lang, auto: isAuto ? "1" : "0" })}`);
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${info.title.slice(0, 60)}.${lang}.srt`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch (err: unknown) { alert(err instanceof Error ? err.message : "Subtitle download failed"); }
    finally { setSubtitleDownloading(null); }
  }

  const videoFormats = info?.formats.filter(f => f.type === "video") ?? [];
  const audioFormats = info?.formats.filter(f => f.type === "audio") ?? [];

  /* ── Sidebar content (shared between desktop sidebar & mobile drawer) ── */
  const ProjectContent = (
    <div style={{ padding: "8px 0" }}>
      <div style={{ padding: "5px 12px", display: "flex", alignItems: "center", gap: "7px", background: info ? "rgba(124,108,248,0.08)" : "transparent", borderLeft: info ? "2px solid var(--purple)" : "2px solid transparent" }}>
        <span style={{ fontSize: "10px", color: "var(--purple)" }}>▶</span>
        <div style={{ minWidth: 0 }}>
          <p style={{ fontFamily: "var(--font-b)", fontSize: "11px", fontWeight: 500, color: "var(--text2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "160px" }}>
            {info ? info.title : "No footage loaded"}
          </p>
          {info && <p style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", marginTop: "2px" }}>{info.duration_string} · {info.formats.length} formats</p>}
        </div>
      </div>
      {info && (
        <>
          <div className="ae-hsep" style={{ margin: "8px 0" }} />
          {[
            { label: "Uploader", val: info.uploader.slice(0, 18) },
            { label: "Views", val: formatViews(info.view_count) },
            { label: "Subtitles", val: String(info.subtitles.length) },
            { label: "Chapters", val: String(info.chapters.length) },
          ].map(({ label, val }) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "4px 12px" }}>
              <span style={{ fontFamily: "var(--font-b)", fontSize: "10px", color: "var(--text3)" }}>{label}</span>
              <span style={{ fontFamily: "var(--font-m)", fontSize: "10px", color: "var(--text2)" }}>{val}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );

  const PropertiesContent = (
    <div>
      {info ? (
        <>
          <div style={{ padding: "10px 10px 0" }}>
            <img src={info.thumbnail} alt="" style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", borderRadius: "3px", border: "1px solid var(--border)" }} />
          </div>
          {[
            { label: "Duration", val: info.duration_string },
            { label: "Uploader", val: info.uploader.slice(0, 14) },
            { label: "Views", val: formatViews(info.view_count) },
            { label: "Formats", val: String(info.formats.length) },
            { label: "Chapters", val: String(info.chapters.length) },
            { label: "Subtitles", val: String(info.subtitles.length) },
          ].map(({ label, val }) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", borderBottom: "1px solid var(--border)" }}>
              <span style={{ fontFamily: "var(--font-b)", fontSize: "10px", color: "var(--text3)", fontWeight: 500 }}>{label}</span>
              <span style={{ fontFamily: "var(--font-m)", fontSize: "10px", color: "var(--text2)" }}>{val}</span>
            </div>
          ))}
        </>
      ) : (
        <div style={{ padding: "24px 12px", display: "flex", flexDirection: "column", gap: "6px", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-m)", fontSize: "20px", opacity: 0.2 }}>□</span>
          <span style={{ fontFamily: "var(--font-b)", fontSize: "11px", color: "var(--text3)", textAlign: "center" }}>Paste a URL to load footage</span>
        </div>
      )}
    </div>
  );

  return (
    <div data-theme={theme} style={{ fontFamily: "var(--font-b,'Inter',sans-serif)", background: "var(--bg0)", minHeight: "100vh", color: "var(--text)", display: "flex", flexDirection: "column" }}>
      <style dangerouslySetInnerHTML={{ __html: AE_CSS }} />

      {/* ═══════ MENU BAR ═══════ */}
      <div style={{ height: "36px", background: "var(--bg2)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "stretch", flexShrink: 0, position: "sticky", top: 0, zIndex: 100 }}>
        <AppLogo />
        {/* status */}
        <div style={{ display: "flex", alignItems: "center", padding: "0 16px", gap: "8px", borderRight: "1px solid var(--border)" }}>
          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: loading ? "var(--amber)" : info ? "var(--green)" : "var(--text3)", animation: loading ? "ae-pulse 1s infinite" : "none", flexShrink: 0 }} />
          <span style={{ fontFamily: "var(--font-m)", fontSize: "10px", color: "var(--text3)" }}>
            {loading ? "analyzing…" : info ? info.title.slice(0, 28) + (info.title.length > 28 ? "…" : "") : "fightbreaker"}
          </span>
        </div>
        <div style={{ flex: 1 }} />
        <button className="ae-nav-tool" onClick={() => setShowBatch(true)}>
          <span style={{ fontSize: "10px" }}>⊞</span> Batch
        </button>
        <button className="ae-nav-tool" onClick={() => setShowHistory(true)} style={{ borderLeft: "1px solid var(--border)" }}>
          <span style={{ fontSize: "10px" }}>◷</span> History
        </button>
        <div style={{ display: "flex", alignItems: "center", borderLeft: "1px solid var(--border)", padding: "0 10px" }}>
          <ThemeToggle theme={theme} onToggle={() => setTheme(t => t === "dark" ? "light" : "dark")} />
        </div>
        {info && (
          <div style={{ display: "flex", alignItems: "center", borderLeft: "1px solid var(--border)", padding: "0 12px" }}>
            <Timecode val={info.duration_string} />
          </div>
        )}
      </div>

      {/* ═══════ WORKSPACE ═══════ */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden", minHeight: 0 }}>

        {/* LEFT SIDEBAR */}
        <div className="ae-sidebar-left" style={{ width: "220px", flexShrink: 0, background: "var(--bg1)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <PanelHeader label="Project" color="var(--purple)" />
          {ProjectContent}
        </div>

        {/* CENTER */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "auto", minWidth: 0 }}>

          {/* Comp tabs */}
          <div style={{ background: "var(--bg2)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "stretch", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", padding: "0 14px", gap: "8px", borderRight: "1px solid var(--border)" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: loading ? "var(--amber)" : info ? "var(--green)" : "var(--text3)", animation: loading ? "ae-pulse 1s infinite" : "none", flexShrink: 0 }} />
              <span style={{ fontFamily: "var(--font-b)", fontSize: "11px", fontWeight: 600, color: "var(--text2)" }}>Downloader</span>
            </div>
            <div style={{ flex: 1 }} />
            {info && (
              <div style={{ display: "flex", alignItems: "center", padding: "0 12px", gap: "8px" }}>
                <span className="ae-tag" style={{ background: "var(--bg3)", color: "var(--text3)", border: "1px solid var(--border)" }}>{info.formats.length} formats</span>
              </div>
            )}
          </div>

          {/* Content area */}
          <div style={{ flex: 1, padding: isMobile ? "12px" : "20px 24px", display: "flex", flexDirection: "column", gap: "16px", overflowY: "auto" }}>

            {/* SOURCE IMPORT */}
            <div className="ae-panel ae-bracketed ae-fadein" style={{ position: "relative" }}>
              <PanelHeader label="Source Import" color="var(--accent)" right={<span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>youtube · web</span>} />
              <AERuler loading={loading} done={analysisDone} />
              <div style={{ padding: isMobile ? "16px" : "20px 20px 16px" }}>
                <div style={{ marginBottom: "20px" }}>
                  <h1 style={{ fontFamily: "var(--font-h)", fontWeight: 800, fontSize: "clamp(24px, 4vw, 48px)", lineHeight: 1.1, letterSpacing: "-1.5px", marginBottom: "10px" }}>
                    Every format.<br /><span className="ae-grad-text">8K to MP3.</span>
                  </h1>
                  <p style={{ fontFamily: "var(--font-b)", color: "var(--text2)", fontSize: "13px", lineHeight: 1.6, maxWidth: "460px" }}>
                    Trim, batch, subtitle. H.264 + AAC — import directly into DaVinci, Premiere, Final Cut.
                  </p>
                </div>

                <form id="analyze-form" onSubmit={handleAnalyze}>
                  <div className="ae-track-row" style={{ borderRadius: "var(--r)", border: "1px solid var(--border2)", overflow: "hidden", marginBottom: "8px" }}>
                    <div className="ae-track-label" style={{ width: isMobile ? "80px" : "110px" }}>
                      <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", letterSpacing: "0.5px" }}>URL</span>
                    </div>
                    <div className="ae-track-content" style={{ padding: 0 }}>
                      <input
                        ref={inputRef}
                        type="text"
                        placeholder="https://youtube.com/watch?v=…"
                        value={url}
                        onChange={e => setUrl(e.target.value)}
                        className="ae-input"
                        style={{ width: "100%", height: "100%", padding: "0 14px", background: "transparent", border: "none", fontSize: "13px", fontFamily: "var(--font-m)", outline: "none", color: "var(--text)" }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading || !url.trim()}
                      style={{ background: loading ? "var(--bg3)" : "var(--grad)", border: "none", color: "#fff", padding: "0 20px", fontFamily: "var(--font-h)", fontWeight: 700, fontSize: "12px", cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", gap: "8px", whiteSpace: "nowrap", flexShrink: 0, transition: "background .15s", height: "100%", minWidth: isMobile ? "80px" : "120px" }}
                    >
                      {loading
                        ? <span style={{ width: "12px", height: "12px", border: "2px solid rgba(255,255,255,.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "ae-spin .7s linear infinite", flexShrink: 0 }} />
                        : "Import →"}
                    </button>
                  </div>
                </form>

                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="ae-timecode">Ctrl+V</span>
                  <span style={{ fontFamily: "var(--font-b)", fontSize: "11px", color: "var(--text3)" }}>auto-paste + analyze</span>
                </div>

                {error && (
                  <div style={{ marginTop: "12px", display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(232,55,44,.08)", border: "1px solid rgba(232,55,44,.25)", borderLeft: "3px solid var(--accent)", borderRadius: "var(--r)", padding: "8px 14px", fontFamily: "var(--font-m)", fontSize: "11px", color: "var(--accent)" }}>
                    ⚠  {error}
                  </div>
                )}
              </div>
            </div>

            {/* UNIVERSAL DOWNLOADER */}
            <UniversalDownloader isMobile={isMobile} />

            {/* RESULTS */}
            {info && (
              <div ref={resultsRef} className="ae-fadein" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>

                {/* FOOTAGE PROPERTIES */}
                <div className="ae-panel ae-bracketed">
                  <PanelHeader label="Footage Properties" color="var(--green)"
                    right={<div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <span className="ae-tag" style={{ background: "rgba(34,211,160,.1)", color: "var(--green)", border: "1px solid rgba(34,211,160,.2)" }}>✓ ready</span>
                      <Timecode val={info.duration_string} />
                    </div>}
                  />
                  <AERuler />
                  <div>
                    <div className="ae-track-row">
                      <div className="ae-track-label"><span>📁</span><span>Footage</span></div>
                      <div className="ae-track-content" style={{ gap: "16px" }}>
                        <img src={info.thumbnail} alt="" style={{ width: "64px", height: "36px", objectFit: "cover", borderRadius: "2px", border: "1px solid var(--border2)", flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <p style={{ fontFamily: "var(--font-h)", fontWeight: 700, fontSize: "13px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: isMobile ? "180px" : "400px", letterSpacing: "-0.2px" }}>{info.title}</p>
                          <p style={{ fontFamily: "var(--font-m)", fontSize: "10px", color: "var(--text3)", marginTop: "3px" }}>{info.uploader} · {formatViews(info.view_count)}</p>
                        </div>
                      </div>
                    </div>
                    <div className="ae-track-row">
                      <div className="ae-track-label"><span>⊞</span><span>Formats</span></div>
                      <div className="ae-track-content" style={{ gap: "6px" }}>
                        {[{ label: `${videoFormats.length} video`, color: "var(--purple)" }, { label: `${audioFormats.length} audio`, color: "var(--blue)" }, { label: `${info.formats.length} total`, color: "var(--text3)" }].map(t => (
                          <span key={t.label} className="ae-tag" style={{ background: "var(--bg3)", color: t.color, border: "1px solid var(--border)" }}>{t.label}</span>
                        ))}
                      </div>
                    </div>
                    {info.subtitles.length > 0 && (
                      <div className="ae-track-row">
                        <div className="ae-track-label"><span>♪</span><span>Subtitles</span></div>
                        <div className="ae-track-content" style={{ gap: "6px", flexWrap: "wrap" }}>
                          {info.subtitles.map(sub => (
                            <button key={sub.lang} onClick={() => handleSubtitle(sub.lang, !!sub.auto)} disabled={!!subtitleDownloading} className="ae-btn ae-btn-ghost" style={{ fontSize: "10px", padding: "3px 9px", height: "22px" }}>
                              {subtitleDownloading === sub.lang ? "↓ …" : `↓ ${sub.name}`}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* TIMELINE */}
                <div className="ae-panel">
                  <PanelHeader label="Timeline" color="var(--amber)"
                    right={<div style={{ display: "flex", gap: "6px" }}>
                      {trimStart !== null && <Timecode val={`IN  ${new Date(trimStart * 1000).toISOString().slice(11, 19)}`} />}
                      {trimEnd !== null && <Timecode val={`OUT ${new Date(trimEnd * 1000).toISOString().slice(11, 19)}`} />}
                    </div>}
                  />
                  <div style={{ padding: "12px 14px" }}>
                    <TrimBar
                      duration={info.duration} chapters={info.chapters}
                      trimStart={trimStart} trimEnd={trimEnd} storyboard={info.storyboard}
                      onChange={(s, e) => { setTrimStart(s); setTrimEnd(e); }}
                      clips={clips} clipMode={clipMode}
                      onClipsChange={(c, m) => { setClips(c); setClipMode(m); }}
                    />
                  </div>
                </div>

                {/* RENDER QUEUE */}
                <div className="ae-panel">
                  <PanelHeader label="Render Queue" color="var(--accent)"
                    right={<div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <span className="ae-tag" style={{ background: "rgba(34,211,160,.08)", color: "var(--green)", border: "1px solid rgba(34,211,160,.2)" }}>H.264 + AAC</span>
                      <span className="ae-tag" style={{ background: "rgba(34,211,160,.08)", color: "var(--green)", border: "1px solid rgba(34,211,160,.2)" }}>NLE READY</span>
                    </div>}
                  />

                  {info.editor_hq_format_id && (() => {
                    const hqFmt = info.formats.find(f => f.format_id === info.editor_hq_format_id);
                    return hqFmt ? (
                      <div className="ae-track-row" style={{ background: "rgba(124,108,248,.03)" }}>
                        <div className="ae-track-label" style={{ background: "rgba(124,108,248,.06)", borderRight: "2px solid var(--purple)" }}>
                          <span>⚡</span><span style={{ color: "var(--purple)" }}>Editor HQ</span>
                        </div>
                        <div className="ae-track-content" style={{ gap: "10px", flexWrap: "wrap" }}>
                          <span style={{ fontFamily: "var(--font-m)", fontSize: "11px", color: "var(--text2)" }}>{hqFmt.label} · H264+AAC · Best quality</span>
                          <div style={{ marginLeft: "auto", display: "flex", gap: "8px", alignItems: "center" }}>
                            <SchedulerBadge onTrigger={() => handleDownload(hqFmt)} />
                            <button className="ae-btn ae-btn-primary" onClick={() => handleDownload(hqFmt)} style={{ fontSize: "11px", padding: "6px 18px" }}>⚡ Render Best</button>
                          </div>
                        </div>
                      </div>
                    ) : null;
                  })()}

                  {clips.length > 0 && (
                    <div className="ae-track-row" style={{ background: "rgba(79,142,247,.04)" }}>
                      <div className="ae-track-label" style={{ borderRight: "2px solid var(--blue)", color: "var(--blue)" }}><span>◈</span><span>Multi-clip</span></div>
                      <div className="ae-track-content">
                        <span style={{ fontFamily: "var(--font-m)", fontSize: "11px", color: "var(--text2)" }}>
                          {clips.length} clips · {clipMode === "merged" ? "1 merged output" : `${clips.length} separate files`}
                        </span>
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", borderBottom: "1px solid var(--border)" }}>
                    {(["video", "audio"] as const).map(tab => (
                      <button key={tab} onClick={() => setActiveTab(tab)} className={`ae-tab ${activeTab === tab ? "ae-tab-active" : ""}`} style={{ fontSize: "11px" }}>
                        {tab === "video" ? `▶  Video (${videoFormats.length})` : `♫  Audio (${audioFormats.length})`}
                      </button>
                    ))}
                  </div>

                  <div style={{ padding: "16px", display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${isMobile ? "100%" : "250px"}, 1fr))`, gap: "10px" }}>
                    {(activeTab === "video" ? videoFormats : audioFormats).map(fmt => (
                      <div key={fmt.format_id} style={{ position: "relative" }}>
                        <FormatCard
                          fmt={fmt}
                          job={formatJobs[fmt.format_id] ? jobs[formatJobs[fmt.format_id]] : null}
                          isEditorHQ={fmt.format_id === info.editor_hq_format_id}
                          onDownload={handleDownload}
                          onCopyUrl={handleCopyUrl}
                        />
                        <div style={{ position: "absolute", top: "8px", right: "8px", zIndex: 10 }}>
                          <SchedulerBadge onTrigger={() => handleDownload(fmt)} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* WORKFLOW — no info */}
            {!info && (
              <div className="ae-panel ae-fadein">
                <PanelHeader label="Workflow" color="var(--text3)" />
                <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${isMobile ? "160px" : "180px"}, 1fr))` }}>
                  {[
                    { num: "01", title: "Import Source", desc: "Paste any YouTube URL above.", icon: "⬇" },
                    { num: "02", title: "Trim Timeline", desc: "Drag handles, add multi-clips, use chapters.", icon: "✂" },
                    { num: "03", title: "Queue Format", desc: "Pick format or hit Editor HQ for best quality.", icon: "⚙" },
                    { num: "04", title: "Render & Export", desc: "H.264 + AAC MP4 drops in your downloads.", icon: "▶" },
                  ].map((step, i) => (
                    <div key={step.num} className="ae-track-row" style={{ flexDirection: "column", alignItems: "flex-start", padding: "20px 18px", gap: "8px", borderRight: i < 3 ? "1px solid var(--border)" : "none", borderBottom: "none", minHeight: "120px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)", letterSpacing: "1px" }}>{step.num}</span>
                        <span style={{ fontSize: "14px" }}>{step.icon}</span>
                      </div>
                      <p style={{ fontFamily: "var(--font-h)", fontWeight: 700, fontSize: "13px", color: "var(--text)" }}>{step.title}</p>
                      <p style={{ fontFamily: "var(--font-b)", fontSize: "12px", color: "var(--text3)", lineHeight: 1.55 }}>{step.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR */}
        <div className="ae-sidebar-right" style={{ width: "200px", flexShrink: 0, background: "var(--bg1)", borderLeft: "1px solid var(--border)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <PanelHeader label="Properties" color="var(--amber)" />
          <div style={{ flex: 1, overflowY: "auto" }}>{PropertiesContent}</div>
        </div>
      </div>

      {/* STATUS BAR */}
      <div style={{ height: "22px", background: "var(--bg2)", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", padding: "0 12px", gap: "16px", flexShrink: 0 }}>
        <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>fightbreaker · v2.0</span>
        <div className="ae-sep" style={{ height: "12px" }} />
        <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>For personal use only · Respect copyright laws</span>
        <div style={{ flex: 1 }} />
        <span style={{ fontFamily: "var(--font-m)", fontSize: "9px", color: "var(--text3)" }}>{info ? `${info.formats.length} formats loaded` : "Ready"}</span>
      </div>

      {/* ── MOBILE FABs ── */}
      <div className="ae-fab">
        <button className={`ae-fab-btn ${mobileDrawer === "project" ? "ae-fab-btn-active" : ""}`} onClick={() => setMobileDrawer(d => d === "project" ? null : "project")}>
          <span style={{ fontSize: "12px" }}>▶</span> Project
        </button>
        <button className={`ae-fab-btn ${mobileDrawer === "properties" ? "ae-fab-btn-active" : ""}`} onClick={() => setMobileDrawer(d => d === "properties" ? null : "properties")}>
          <span style={{ fontSize: "12px" }}>⚙</span> Props
        </button>
      </div>

      {/* ── MOBILE DRAWERS ── */}
      {mobileDrawer === "project" && (
        <MobileDrawer title="Project" color="var(--purple)" onClose={() => setMobileDrawer(null)}>
          {ProjectContent}
        </MobileDrawer>
      )}
      {mobileDrawer === "properties" && (
        <MobileDrawer title="Properties" color="var(--amber)" onClose={() => setMobileDrawer(null)}>
          {PropertiesContent}
        </MobileDrawer>
      )}

      {/* ── OVERLAYS ── */}
      {showHistory && <HistoryDrawer onClose={() => setShowHistory(false)} />}
      {showBatch && <BatchPanel onClose={() => setShowBatch(false)} />}
      {(showHistory || showBatch) && (
        <div onClick={() => { setShowHistory(false); setShowBatch(false); }} style={{ position: "fixed", inset: 0, zIndex: 998, background: "transparent" }} />
      )}

      <ActiveDownloads
        entries={Object.entries(activeEntries).map(([jobId, v]) => ({ jobId, ...v }))}
        onDismiss={(jobId) => setActiveEntries(prev => { const n = { ...prev }; delete n[jobId]; return n; })}
      />
    </div>
  );
}
