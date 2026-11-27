# Brick Game — Classic 9999 in 1 (Tetris)

Authentic 1990s handheld LCD **Brick Game** Tetris replica built with zero dependencies, zero build steps, and full offline PWA support. Runs directly over `file://` or any static HTTP server.

## Features

- **Authentic Handheld Hardware & LCD:**
  - Classic golden-yellow casing with 3D tactile buttons and sage-green pixelated LCD screen.
  - Offscreen static background caching + smart idle redraw (minimal battery & CPU usage).
  - 7-segment digital displays for `SCORE`, `HI-SCORE`, `LEVEL`, `LINES`, `NEXT`, `HOLD`, sound/pause indicators, and a blinking `HH:MM` clock.
- **Modern Guideline Tetris Engine:**
  - Deterministic 7-bag randomizer (with seedable Mulberry32 PRNG).
  - Super Rotation System (SRS) with full wall/floor kicks.
  - Progressive infinite rounds (1G at Round 100, 20G beyond, decreasing lock delay from Round 120).
  - Optional **Ghost Piece** and **Hold** piece toggles in Options.
- **Mobile-First Native App Experience:**
  - Responsive `100dvh` + `container-type: size` portrait layout and GBA-style horizontal landscape layout so controls never clip on any phone size.
  - Multi-touch D-Pad with **Slide-to-Switch** and expanded touch slop, plus independent Rotate button and configurable `CONTROL SPEED` (`SLOW` / `NORMAL` / `FAST`).
  - **Auto-Save & Resume** (reopens paused right where you left off), **Screen Wake Lock**, **Haptics**, and **Accidental Reset Guard**.
  - Full offline **PWA** (`manifest.webmanifest` + network-first Service Worker, versioned alongside `package.json` `1.2.0`).
- **Pure WebAudio 8-Bit Sound Chip:**
  - Synthesized 8-bit sound effects + Korobeiniki melody (active during gameplay when set to `SFX+MUS`).

## Controls

| Action | Mobile / Touch | Keyboard |
|---|---|---|
| Move Left / Right (or Level -/+) | D-Pad Left / Right (slide supported) | `←` / `→` or `A` / `D` |
| Soft Drop (or Lines -) | D-Pad Down | `↓` or `S` |
| Hard Drop (or Lines +) | D-Pad Up | `↑`, `W`, or `Space` |
| Rotate CW / Start / Resume | Large Blue `ROTATE` button | `X` or `K` |
| Rotate CCW | — | `Z` or `J` |
| Hold Piece (when enabled) | Tap `NEXT` / `HOLD` box on LCD | `C` or `Shift` |
| Start / Pause / Exit Options | `PAUSE / START` | `Enter`, `P`, or `Esc` |
| Options Menu | `OPTIONS` (D-Pad to navigate & change) | `O` |
| Sound Mode (`MUTE` / `SFX` / `SFX+MUS`) | `SOUND` | `M` |
| Reset (double-tap guard in active game) | `RESET` | `R` |

## Project Structure

- `index.html` — Handheld console markup & defer-ordered script loading
- `css/` — Design tokens (`base.css`), handheld casing & responsive controls (`device.css`), LCD bezel (`lcd.css`)
- `js/` — Namespace (`bg-namespace.js`), constants (`constants.js`), 7-segment renderer (`segments.js`), cached storage (`storage.js`), WebAudio synth (`audio.js`), game engine (`engine.js`), Canvas LCD renderer (`renderer.js`), options controller (`options.js`), multi-touch & keyboard input (`input.js`), lifecycle bootstrap (`main.js`)
- `icons/` — App icons and headless Chrome generator (`generate-icons.js`)
- `tests/` — Zero-dependency `node:test` unit, fuzz, bot, and E2E suites + in-browser test page (`tests/browser.html`)

## Running Tests

```bash
npm test
# or directly:
node --test tests/*.test.js
```
