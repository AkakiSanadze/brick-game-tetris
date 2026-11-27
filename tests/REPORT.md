# Brick Game Test Verification Report

**Date:** 2026-11-27  
**Version:** 1.2.0  
**Platform:** Linux  
**Node.js:** v26.12.1  
**Browser Engine:** Google Chrome (Headless)

---

## 1. Automated Unit & Logic Tests (`npm test` / `node --test tests/*.test.js`)

All 23 test cases across 15 suites executed and **passed with 0 failures**:

| Test Suite | Result | Details |
|---|---|---|
| `engine.pieces.test.js` | **PASS** | 7 tetrominoes (I, J, L, O, S, T, Z) with 4 rotation states each, 4 blocks per piece |
| `engine.srs.test.js` | **PASS** | Super Rotation System (SRS) kicks against walls, floor, corners, and O-piece invariant |
| `engine.bag.test.js` | **PASS** | 7-bag randomizer yields all 7 unique pieces every cycle; seed determinism verified |
| `engine.collision.test.js` | **PASS** | Boundary checks (left/right/floor/hidden), block overlaps, immediate spawn game over |
| `engine.lines.test.js` | **PASS** | Line clear detection, scoring multipliers, consecutive Tetris Back-to-Back 1.5x bonus |
| `engine.lock.test.js` | **PASS** | 500ms lock delay on ground, max 15 lock resets prevention against stalling |
| `rounds.test.js` | **PASS** | Round goals ($10 + \lfloor r/10 \rfloor \times 2$), garbage row injection ($min(\lfloor r/5 \rfloor, 10)$) |
| `speed.test.js` | **PASS** | Monotonically decreasing speed curve: 800ms down to $\le 16.6$ms at Round 100 (1G) and 20G beyond |
| `storage.test.js` | **PASS** | In-memory O(1) cache, `controlSpeed` presets, legacy key sanitization, `resetScores()` |
| `segments.test.js` | **PASS** | 7-segment bitmasks (0-9), background `8` rendering, overflow/negative clamping |
| `audio.test.js` | **PASS** | Korobeiniki music plays strictly when `soundMode === 2` and game is `PLAYING` |
| `input.test.js` | **PASS** | SOCD stack, Options navigation, `controlSpeed` live timing, effective `LINES`, Reset Guard |
| `fuzz.test.js` | **PASS** | 100 randomized games & 10,000 actions: score monotonicity, grid binary invariants |
| `bot.simulation.test.js` | **PASS** | AI bot simulation through high rounds (1, 10, 50, 100, 150) under 20G gravity |
| `e2e.test.js` | **PASS** | Full lifecycle: Welcome -> Options->PAUSED -> Auto-Save survives Engine boot -> Game Over |

---

## 2. In-Browser Test Suite (`tests/browser.html`)

Executed inside Google Chrome engine over `file://`:
- **Status:** 7 passed, 0 failed.

---

## 3. Visual & Responsive Layout Verification

Verified in headless Google Chrome across Desktop, Portrait, and Landscape viewports:
- `1280x800` (Desktop + Keyboard Shortcuts): [desktop-7seg.png](screenshots/desktop-7seg.png)
- `390x844` (Mobile Portrait): [mobile-fitted.png](screenshots/mobile-fitted.png)
- `844x390` (Mobile Landscape GBA Layout): [landscape-mobile.png](screenshots/landscape-mobile.png) (also verified at `667x375` and `568x320`)
