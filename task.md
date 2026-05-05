# Fight Breaker — Sprint 3

## Features to build

### 1. Custom Filename Prefix
- Always-visible small input next to URL bar
- Default value: "FC" (pre-filled, editable)
- Optional — if cleared, no prefix added
- Stored in localStorage so it persists
- Passed to server as `prefix` in start-download body
- Server uses it: `${prefix}_${safeTitle}.mp4`

### 2. Multi-Clip Trim
- "Add Clip" button in TrimBar — adds a new trim segment
- Each segment: start, end inputs + scrubber handles (different colors)
- Two delivery modes toggled by user:
  a) SEPARATE FILES — each clip = individual download job, named FC_Title_clip1.mp4 etc.
  b) MERGED FILE — server concatenates with ffmpeg concat, single output file
- Server: new `clips` array param `[{start, end}, ...]`
- For merged: ffmpeg concat demuxer after all clips downloaded

### 3. Queue Scheduler
- "Schedule" toggle on each download / on batch panel
- Time picker input (HH:MM, browser local time)
- Shows countdown: "Starts in 2h 34m"
- Client-side: setTimeout calculated from now → scheduled time
- If scheduled time has passed today → schedules for tomorrow
- Visual: clock icon, amber color, countdown ticking
- On trigger: fires startDownload as normal

## Files to touch
- server.mjs — prefix param, clips array, ffmpeg concat endpoint
- src/web/lib/types.ts — add prefix, clips types
- src/web/components/fb/TrimBar.tsx — multi-clip UI
- src/web/pages/index.tsx — prefix input in hero, scheduler UI
- NEW: src/web/components/fb/SchedulerBadge.tsx
