/**
 * Global configuration, constants, and state identifiers for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  Conduit.Config = Object.freeze({
    GAME_TITLE: 'CONDUIT SPECTROSCOPE',
    VERSION: 'Phase 24 — Reduced-Motion Accessibility & Preferences',
    TOTAL_LEVELS: 5,
    STORAGE_KEY: 'conduit_spectroscope_progress_v1',
    PREFS_STORAGE_KEY: 'conduit_spectroscope_prefs_v1',

    VIEWPORT: Object.freeze({
      WIDTH: 1200,
      HEIGHT: 720,
      HUD_HEIGHT: 64,
      ARENA_PADDING: 16
    }),

    LOOP: Object.freeze({
      FIXED_DT: 1 / 60,
      MAX_FRAME_DT: 0.1
    }),

    STATES: Object.freeze({
      MENU: 'MENU',
      LEVEL_SELECT: 'LEVEL_SELECT',
      INSTRUCTIONS: 'INSTRUCTIONS',
      PLAYING: 'PLAYING',
      PAUSED: 'PAUSED',
      LEVEL_COMPLETE: 'LEVEL_COMPLETE',
      GAME_OVER: 'GAME_OVER'
    }),

    PLAYER: Object.freeze({
      RADIUS: 16,
      SPEED: 300,
      MAX_INTEGRITY: 100
    }),

    POLARITY: Object.freeze({
      POSITIVE: Object.freeze({
        id: 'POSITIVE',
        symbol: '+',
        label: 'POS (+)',
        color: '#38bdf8'
      }),
      NEGATIVE: Object.freeze({
        id: 'NEGATIVE',
        symbol: '−',
        label: 'NEG (−)',
        color: '#fbbf24'
      })
    }),

    COLORS: Object.freeze({
      BG_DEEP: '#050811',
      BG_ARENA: '#0a101f',
      SUBSTATION_STEEL: '#111a2e',
      SUBSTATION_TRIM: '#1e2c48',
      GRID_LINE: 'rgba(148, 163, 184, 0.08)',
      GRID_MAJOR: 'rgba(56, 189, 248, 0.14)',
      HUD_BG: 'rgba(8, 13, 26, 0.95)',
      PANEL_BG: 'rgba(12, 19, 36, 0.92)',
      PANEL_BORDER: '#243454',
      TEXT_PRIMARY: '#f1f5f9',
      TEXT_SECONDARY: '#94a3b8',
      ACCENT_CYAN: '#38bdf8',
      ACCENT_EMERALD: '#34d399',
      ACCENT_AMBER: '#fbbf24',
      ACCENT_ROSE: '#fb7185',
      ACCENT_VIOLET: '#a78bfa'
    }),

    SPECTRUM_BANDS: Object.freeze([
      { name: 'Cyan 488nm', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.35)' },
      { name: 'Emerald 532nm', color: '#34d399', glow: 'rgba(52, 211, 153, 0.35)' },
      { name: 'Amber 589nm', color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.35)' },
      { name: 'Crimson 633nm', color: '#fb7185', glow: 'rgba(251, 113, 133, 0.35)' },
      { name: 'Violet 405nm', color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.35)' }
    ])
  });
})(window);
