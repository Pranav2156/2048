# 2048 • Vite + React

An ultra-smooth, 3D-styled, responsive, and themeable implementation of **2048** built with **React**, **TypeScript**, and **Vite** — featuring tactile 3D tiles & sculpted icons, hardware-accelerated GPU animations, earned tactical power-ups, synthetic sound effects, and 16 handcrafted color themes.

---

## ✨ Features

- **🚀 Single-Commit GPU Animations & Tactile Impact Physics**
  - Each move commits in a single React pass so the browser's GPU compositor executes every slide (`translate3d`), water-droplet merge fusion, edge/collision recoil, and spawn bloom at 60/120+ FPS without mid-animation main-thread stalls.
  - Strictly persistent tile IDs and monotonic DOM ordering guarantee smooth continuous sliding without transition cancellation.
  - Water-droplet combining animation (`dropletMerge`) triggers seamlessly right on contact (`58–78ms`), paired with subtle wall/tile collision recoil and blocked-move edge nudges.
  - Non-blocking passive **Pointer Events** (`touch-action: none`) make phone swipes as crisp and responsive as keyboard inputs.

- **🧱 3D Sculpted Tiles & Custom 3D UI Icons**
  - Beveled 3D tile blocks with directional top-left surface lighting, extruded bottom depth, grounded shadows, and recessed 3D board wells.
  - Custom sculpted 3D SVG icons (`Icons3D.tsx`) across all header controls, power-ups, D-pad keys, and milestone modals.

- **⚡ Milestone Power-Ups (Start at 0, Max 2 Each)**
  - Start every round with zero charges and earn tactical power-ups dynamically by merging milestone tiles (strictly capped at **2** per power-up; spend one and merge another milestone tile to replenish):
    - **Undo (`128` tile)** – Reverse your previous move(s) smoothly (`Z` / `Ctrl+Z` or toolbar button).
    - **Swap (`256` tile)** – Select any two tiles on the grid to smoothly exchange their positions.
    - **Remove # (`512` tile)** – Target any number to eliminate **all** tiles on the board sharing that value (hover highlights every matching tile before confirming).
  - Includes **Game Over Rescue**, allowing stocked Undo / Swap / Remove # charges to save a deadlocked board.

- **🎨 16 Handcrafted Color Themes (Light & Dark)**
  - **Light Palettes (9)**: Classic Warm, Nordic Frost, Matcha Forest, Sunset Pastel, Coffee & Mocha, Sakura Blossom, Retro Pocket 89, Solar Citrus, and Swiss Noir.
  - **Dark Palettes (7)**: Cyberpunk Neon, Synthwave 80s, Midnight OLED, Abyssal Ocean, Obsidian Lava, Royal Emerald, and Cosmic Nebula.
  - Built-in **All / Light / Dark** filter tabs, live 3D color swatch previews, and persistent theme saving in `localStorage`.

- **🏆 2048 Milestone Greeting & Celebration**
  - Celebratory confetti burst (`canvas-confetti`) and arpeggio fanfare when forming **2048**, plus an interactive prompt to **Keep Playing** or start a **New Game**.

- **📱 Responsive Controls & Scaling**
  - Fluid board math (`clamp()` & `calc()`) scaling from `320px` mobile screens to desktop displays.
  - **Phone & Touch**: Instant pointer swipes (`touch-action: none`) plus optional on-screen **3D Touch D-Pad** toggle.
  - **Keyboard**: Arrow keys (`↑ ↓ ← →`), `WASD`, Vim (`H J K L`), `Z` / `Ctrl+Z` (Undo), `R` (Restart), and `Esc` (Cancel power-up targeting or close dialogs).

- **🔊 Web Audio API Sound Effects & Idle Persistence**
  - Synthesized move swoosh, pitch-scaled merge chimes, win fanfare, and game-over tones with mute persistence.
  - Idle-debounced `localStorage` saving (plus `beforeunload` flush) preserves board state, power-up charges, score, and best score with zero mid-move frame hitching.

---

## 🛠️ Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Development Server
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Build for Production (GitHub Pages `docs/`)
```bash
npm run build
```
Vite builds static assets with relative `./` paths directly into [docs/](file:///home/pranav/Documents/2048/docs), ready for **GitHub Pages → Deploy from a branch (`main` / `/docs`)**.

### 4. Preview Production Build
```bash
npm run preview
```

---

## 📁 Project Structure

```
├── docs/                         # Production build output for GitHub Pages (main /docs)
├── public/
│   └── 2048-icon.svg             # Favicon
├── src/
│   ├── components/
│   │   ├── Board.tsx             # 4x4 recessed grid & tile interaction layer
│   │   ├── GameOverModal.tsx     # Game Over summary with Undo / Power-Up rescue
│   │   ├── Header.tsx            # Scores, theme badge, global actions
│   │   ├── HowToPlayModal.tsx    # Guide, power-up rules & keyboard shortcuts
│   │   ├── Icons3D.tsx           # Custom sculptural 3D SVG icon library
│   │   ├── MobileControls.tsx    # Optional 3D touch D-pad
│   │   ├── PowerupBar.tsx        # Undo (128), Swap (256), Remove # (512) toolbar
│   │   ├── ScoreBubble.tsx       # Floating +points popup
│   │   ├── ThemeSelector.tsx     # 16-theme picker with Light/Dark filters & swatches
│   │   ├── TileView.tsx          # Animated 3D tile component
│   │   └── WinModal.tsx          # 2048 Milestone greeting modal
│   ├── game/
│   │   └── board.ts              # Core 2048 logic, contact timings & milestone rewards
│   ├── hooks/
│   │   ├── useGame.ts            # State machine (moves, power-ups, undo, storage)
│   │   ├── useKeyboard.ts        # Desktop keyboard listener
│   │   └── useTouchGesture.ts    # Passive Pointer swipe gesture handler
│   ├── themes/
│   │   └── themes.ts             # 16 Light & Dark theme color definitions
│   ├── utils/
│   │   ├── confetti.ts           # Win confetti explosion
│   │   └── sound.ts              # Web Audio API sound generator
│   ├── App.tsx                   # Main layout & theme synchronization
│   ├── index.css                 # CSS variables, 3D styles & compositor keyframes
│   ├── main.tsx                  # React DOM mount point
│   └── types.ts                  # TypeScript types & interfaces
├── .gitignore                    # Standard Git ignore rules
├── index.html                    # HTML template & viewport configuration
├── package.json
├── tsconfig.json
└── vite.config.ts
```
