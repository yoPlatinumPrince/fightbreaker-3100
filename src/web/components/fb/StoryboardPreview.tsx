import type { Storyboard } from "../../lib/types";

interface Props {
  storyboard: Storyboard;
  second: number;
  label?: string;
  size?: number; // display width in px
}

export function StoryboardPreview({ storyboard, second, label, size = 140 }: Props) {
  const { tile_w, tile_h, cols, rows, fps, fragments } = storyboard;
  const tilesPerSheet = cols * rows;

  // Which tile corresponds to this second?
  const tileIndex = Math.max(0, Math.floor(second * fps));

  // Which fragment sheet contains this tile?
  const fragIndex = Math.floor(tileIndex / tilesPerSheet);
  const tileInFrag = tileIndex % tilesPerSheet;

  const col = tileInFrag % cols;
  const row = Math.floor(tileInFrag / cols);

  const frag = fragments[Math.min(fragIndex, fragments.length - 1)];
  if (!frag) return null;

  // Scale factor for display
  const scale = size / tile_w;
  const displayH = Math.round(tile_h * scale);
  const sheetW = tile_w * cols;
  const sheetH = tile_h * rows;

  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", gap: "4px",
    }}>
      <div style={{
        width: size,
        height: displayH,
        overflow: "hidden",
        border: "2px solid #E8372C",
        flexShrink: 0,
        background: "#111110",
        position: "relative",
      }}>
        <div style={{
          width: sheetW * scale,
          height: sheetH * scale,
          backgroundImage: `url(${frag.url})`,
          backgroundSize: `${sheetW * scale}px ${sheetH * scale}px`,
          backgroundPosition: `-${col * tile_w * scale}px -${row * tile_h * scale}px`,
          backgroundRepeat: "no-repeat",
          position: "absolute",
          top: 0,
          left: 0,
        }} />
      </div>
      {label && (
        <span style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: "10px",
          color: "#E8372C",
          fontWeight: 700,
          letterSpacing: "1px",
        }}>
          {label}
        </span>
      )}
    </div>
  );
}
