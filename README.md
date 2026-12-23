# Conduit Spectroscope

A 2D high-voltage optical puzzle game built with pure HTML5 Canvas, vanilla JavaScript, and procedural Web Audio. Pilot the spectroscope probe through five escalating substation bays, align multi-band plasma dispersion beams onto elemental absorption locks, pair opposite-polarity blocks (`+` / `−`) to stabilize power bridges, and withstand periodic voltage surges.

## Quick Start

No build step or external dependencies are required.

- Open `index.html` directly in any modern browser, **or** serve the directory with any static HTTP server (e.g., `npx serve .` or `python -m http.server`).
- Run the automated headless verification suite with Node.js:
  ```bash
  node tests/verify.js
  ```

## Substation Sectors

| Sector | Name | Band | Voltage | Par Time | Elemental Locks | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `SEC-01` | Prism Initiation | Cyan `488nm` | `138 kV` | `35s` | Argon (`Ar`) | Guided tutorial; voltage surges disabled |
| `SEC-02` | Dual-Lane Challenge | Emerald `532nm` | `230 kV` | `40s` | Thallium (`Tl`), Copper (`Cu`) | Split upper & lower lanes with separate locks |
| `SEC-03` | Amber Resonance | Amber `589nm` | `345 kV` | `35s` | Sodium (`Na`), Neon (`Ne`) | Cross-lattice dispersion array |
| `SEC-04` | Crimson Harmonic | Crimson `633nm` | `500 kV` | `40s` | Strontium (`Sr`) | Staggered wave-guide maze |
| `SEC-05` | Violet Convergence | Violet `405nm` | `765 kV` | `45s` | Mercury (`Hg`), Potassium (`K`) | Dual-lock finale chamber |

## Controls

| Action | Keys / Input |
| --- | --- |
| Move probe | `W A S D`, Arrow keys, or click inside arena for waypoint |
| Drag polarity blocks | Mouse drag onto open `+` / `−` Conduit Slots |
| Keyboard grab / snap block | `Tab` to select, `Space` to grab/place, `WASD` to move |
| Select / cycle spectroscope | Click housing or press `V` |
| Tune selected spectroscope | `←/→` axis angle, `↑/↓` rail/offset, `-/=` spread, `1–4/0` band focus |
| Pause / Resume | `P` or `Esc` |
| Restart sector | `R` |
| Audio mute toggle | `M` or HUD speaker button |
| Reduced motion toggle | `F4` (respects OS `prefers-reduced-motion`) |
| Debug telemetry HUD | `F3` |

## Core Mechanics

- **Multi-Band Dispersion & Absorption Locks:** Each spectroscope casts real-time raycast beams across five optical bands (`488nm`, `532nm`, `589nm`, `633nm`, `405nm`). Every lock displays numeric wavelength badges alongside color-coded notches for color-blind accessibility.
- **Polarity Bridges:** Pair opposite `POS (+)` and `NEG (−)` blocks inside linked slots. Same-polarity conflicts (`+/+` or `−/−`) are blocked with visual and audio warnings; magnetic snap preview rings show slot compatibility while dragging.
- **Voltage Surges & Capacitor Energy:** Moving blocks and tuning prisms draw capacitor energy. Active surges drain capacitor charge and probe integrity unless empty energy is avoided or surges are mitigated by stabilized bridges.
- **Mastery Grades & Persistence:** Sectors award `S`, `A`, `B`, or `C` ranks and `1–3` stars based on completion time relative to par and baffle collisions. Progression, grades, mute state, and reduced-motion preferences persist in `localStorage`.

## Architecture

```text
index.html               Canvas shell and ordered module loading
style.css                Responsive viewport frame and substation backdrop
script.js                Application bootstrap
src/
  config.js              Global constants, states, colors, and spectrum bands
  input.js               Unified keyboard and logical-coordinate mouse manager
  collision.js           2D geometry, circle/rect resolution, and raycasting
  entities.js            PlayerProbe, barriers, nodes, slots, blocks, bridges
  environment.js         RelayTrenchEnvironment, channels, conduits, locks
  spectroscope.js        Multi-band SpectroscopeAssembly and receptor logic
  voltage.js             VoltageSurgeSystem and capacitor resource management
  interaction.js         Drag/drop, keyboard grab, tuning UI, snap previews
  levels.js              5-sector definitions, mastery grading, persistence
  substationTheme.js     Industrial backdrop, plasma arcs, chamfered UI widgets
  hud.js                 Top telemetry gauges, par-time indicator, mute button
  audio.js               Procedural Web Audio synthesizer with mute persistence
  particles.js           Pooled particle bursts, thruster trail, floating popups
  state.js               GameStateManager, menus, overlays, screen shake, fade
  game.js                Fixed-timestep loop and DPR-aware canvas scaling
tests/
  verify.js              Zero-dependency Node.js verification & solvability suite
```

## Verification

`tests/verify.js` validates collision math, voltage surge cycles and bridge mitigation, progression/grade persistence, audio/particle lifecycle, and unobstructed raycast sightlines for every elemental lock across all five levels.
