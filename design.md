# Fight Breaker — Design System

## Concept
Sharp, editorial tool aesthetic. Alternating dark/light sections like the reference image. Red accent cuts through minimal layouts. No decorative fluff — every element has a job.

## Colors
- **Background dark**: `#111110` (near-black, warm undertone)
- **Background light**: `#F5F5F0` (warm off-white)
- **Background mid**: `#EBEBEB`
- **Red accent**: `#E8372C`
- **Text dark**: `#111110`
- **Text light**: `#F5F5F0`
- **Text muted**: `#888882`
- **Border**: `#D8D8D2`

## Typography
- **Display / Headings**: `Space Mono` — bold, monospaced, technical
- **Body / UI**: `DM Sans` — clean, readable
- Loaded via Google Fonts

## Layout
- Max content width: `1100px`
- Full-bleed alternating sections (dark hero → light results)
- Generous vertical padding: `py-20` to `py-28`
- Asymmetric, left-heavy compositions

## Components
- **Input**: large, full-width, dark background in hero; sharp corners; border `#333`
- **Buttons**: solid red `#E8372C` with white text; no border radius or minimal (2px)
- **Format cards**: grid layout; hover lifts with subtle shadow; selected state has red left border
- **Tags**: small uppercase mono text, colored by category (video=dark, audio=red, visual indicator)

## Motion
- Staggered fade-in on results section appearing
- Subtle scale on button hover
- Smooth section transitions

## Anti-patterns to avoid
- No gradients on the main background
- No rounded pill buttons
- No card shadows everywhere — only on hover
