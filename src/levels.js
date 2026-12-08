/**
 * Five-Level Architecture, Progression Unlocking & Level Manager for Conduit Spectroscope.
 */
(function (global) {
  'use strict';

  const Conduit = (global.Conduit = global.Conduit || {});

  const LEVEL_DEFINITIONS = [
    {
      number: 1,
      sectorCode: 'SEC-01',
      name: 'Prism Initiation',
      subtitle: 'Baseline Cyan 488nm conduit calibration chamber',
      bandIndex: 0,
      voltage: '138 kV',
      parTime: 25,
      spawn: { x: 140, y: 392 },
      barriers: [
        { x: 340, y: 180, width: 32, height: 220 },
        { x: 600, y: 360, width: 32, height: 240 },
        { x: 840, y: 160, width: 32, height: 230 }
      ],
      nodes: [
        { x: 240, y: 200 },
        { x: 480, y: 520 },
        { x: 720, y: 220 },
        { x: 1020, y: 392 }
      ]
    },
    {
      number: 2,
      sectorCode: 'SEC-02',
      name: 'Refraction Split',
      subtitle: 'Dual-baffle Emerald 532nm optical corridor',
      bandIndex: 1,
      voltage: '230 kV',
      parTime: 30,
      spawn: { x: 120, y: 170 },
      barriers: [
        { x: 260, y: 100, width: 28, height: 320 },
        { x: 260, y: 510, width: 28, height: 160 },
        { x: 520, y: 240, width: 200, height: 28 },
        { x: 520, y: 480, width: 200, height: 28 },
        { x: 880, y: 150, width: 28, height: 420 }
      ],
      nodes: [
        { x: 140, y: 590 },
        { x: 410, y: 375 },
        { x: 620, y: 160 },
        { x: 620, y: 600 },
        { x: 1050, y: 375 }
      ]
    },
    {
      number: 3,
      sectorCode: 'SEC-03',
      name: 'Amber Resonance',
      subtitle: 'Cross-lattice Amber 589nm dispersion array',
      bandIndex: 2,
      voltage: '345 kV',
      parTime: 35,
      spawn: { x: 600, y: 392 },
      barriers: [
        { x: 420, y: 240, width: 130, height: 24 },
        { x: 650, y: 240, width: 130, height: 24 },
        { x: 420, y: 520, width: 130, height: 24 },
        { x: 650, y: 520, width: 130, height: 24 },
        { x: 260, y: 300, width: 24, height: 184 },
        { x: 916, y: 300, width: 24, height: 184 }
      ],
      nodes: [
        { x: 140, y: 150 },
        { x: 1060, y: 150 },
        { x: 140, y: 620 },
        { x: 1060, y: 620 },
        { x: 600, y: 150 }
      ]
    },
    {
      number: 4,
      sectorCode: 'SEC-04',
      name: 'Crimson Harmonic',
      subtitle: 'Staggered Crimson 633nm wave-guide maze',
      bandIndex: 3,
      voltage: '500 kV',
      parTime: 40,
      spawn: { x: 110, y: 610 },
      barriers: [
        { x: 220, y: 200, width: 26, height: 480 },
        { x: 410, y: 100, width: 26, height: 450 },
        { x: 600, y: 230, width: 26, height: 450 },
        { x: 790, y: 100, width: 26, height: 450 },
        { x: 980, y: 230, width: 26, height: 450 }
      ],
      nodes: [
        { x: 110, y: 160 },
        { x: 315, y: 610 },
        { x: 505, y: 160 },
        { x: 695, y: 610 },
        { x: 885, y: 160 },
        { x: 1090, y: 610 }
      ]
    },
    {
      number: 5,
      sectorCode: 'SEC-05',
      name: 'Violet Convergence',
      subtitle: 'High-frequency Violet 405nm spectroscope core',
      bandIndex: 4,
      voltage: '765 kV',
      parTime: 45,
      spawn: { x: 120, y: 392 },
      barriers: [
        { x: 300, y: 160, width: 26, height: 180 },
        { x: 300, y: 444, width: 26, height: 180 },
        { x: 500, y: 270, width: 200, height: 24 },
        { x: 500, y: 490, width: 200, height: 24 },
        { x: 874, y: 160, width: 26, height: 180 },
        { x: 874, y: 444, width: 26, height: 180 }
      ],
      nodes: [
        { x: 180, y: 150 },
        { x: 180, y: 630 },
        { x: 600, y: 150 },
        { x: 600, y: 392 },
        { x: 600, y: 630 },
        { x: 1030, y: 150 },
        { x: 1030, y: 630 }
      ]
    }
  ];

  class LevelManager {
    constructor() {
      this.definitions = LEVEL_DEFINITIONS;
      this.currentLevelNumber = 1;
      this.highestUnlocked = 1;
      this.stats = new Map();

      this._initDefaultStats();
      this._loadProgress();
    }

    _initDefaultStats() {
      this.highestUnlocked = 1;
      this.stats.clear();
      for (const def of this.definitions) {
        this.stats.set(def.number, {
          completed: false,
          bestScore: 0,
          bestTime: null
        });
      }
    }

    _loadProgress() {
      try {
        const raw = global.localStorage.getItem(Conduit.Config.STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (typeof data.highestUnlocked === 'number') {
          this.highestUnlocked = Math.max(1, Math.min(this.definitions.length, data.highestUnlocked));
        }
        if (data.stats && typeof data.stats === 'object') {
          for (const def of this.definitions) {
            const saved = data.stats[def.number];
            if (saved) {
              this.stats.set(def.number, {
                completed: Boolean(saved.completed),
                bestScore: Number(saved.bestScore) || 0,
                bestTime: typeof saved.bestTime === 'number' ? saved.bestTime : null
              });
            }
          }
        }
      } catch (_err) {
        // Storage unavailable or blocked; keep in-memory progression
      }
    }

    _saveProgress() {
      try {
        const serializedStats = {};
        for (const [num, entry] of this.stats.entries()) {
          serializedStats[num] = entry;
        }
        global.localStorage.setItem(
          Conduit.Config.STORAGE_KEY,
          JSON.stringify({
            highestUnlocked: this.highestUnlocked,
            stats: serializedStats
          })
        );
      } catch (_err) {
        // Ignore storage write errors
      }
    }

    getLevelCount() {
      return this.definitions.length;
    }

    getAllLevels() {
      return this.definitions;
    }

    getHighestUnlocked() {
      return this.highestUnlocked;
    }

    /**
     * Returns true if the requested level (1..5) is currently unlocked.
     * @param {number} levelNumber
     */
    isLevelUnlocked(levelNumber) {
      return levelNumber >= 1 && levelNumber <= this.highestUnlocked;
    }

    getCompletedCount() {
      let count = 0;
      for (const entry of this.stats.values()) {
        if (entry.completed) count += 1;
      }
      return count;
    }

    getTotalBestScore() {
      let total = 0;
      for (const entry of this.stats.values()) {
        total += entry.bestScore || 0;
      }
      return total;
    }

    getLevelConfig(levelNumber) {
      return this.definitions.find((lvl) => lvl.number === levelNumber) || this.definitions[0];
    }

    getLevelStats(levelNumber) {
      return this.stats.get(levelNumber);
    }

    /**
     * Records level completion, updates best stats, and unlocks the next sector.
     * @param {number} levelNumber
     * @param {number} score
     * @param {number} elapsedTime
     */
    recordCompletion(levelNumber, score, elapsedTime) {
      const entry = this.stats.get(levelNumber);
      if (!entry) return;
      entry.completed = true;
      entry.bestScore = Math.max(entry.bestScore, score);
      if (entry.bestTime === null || elapsedTime < entry.bestTime) {
        entry.bestTime = elapsedTime;
      }
      if (levelNumber >= this.highestUnlocked && levelNumber < this.definitions.length) {
        this.highestUnlocked = levelNumber + 1;
      }
      this._saveProgress();
    }

    /**
     * Resets all campaign progression back to Sector 01 unlocked only.
     */
    resetProgress() {
      this._initDefaultStats();
      this.currentLevelNumber = 1;
      this._saveProgress();
    }

    /**
     * Builds runtime entities and arena bounds for the requested level (1..5).
     * @param {number} levelNumber
     */
    loadLevel(levelNumber) {
      const def = this.getLevelConfig(levelNumber);
      this.currentLevelNumber = def.number;

      const band = Conduit.Config.SPECTRUM_BANDS[def.bandIndex];
      const { WIDTH, HEIGHT, HUD_HEIGHT, ARENA_PADDING } = Conduit.Config.VIEWPORT;

      const arenaBounds = {
        x: ARENA_PADDING,
        y: HUD_HEIGHT + ARENA_PADDING,
        width: WIDTH - ARENA_PADDING * 2,
        height: HEIGHT - HUD_HEIGHT - ARENA_PADDING * 2
      };

      const player = new Conduit.PlayerProbe(def.spawn.x, def.spawn.y, band.color);

      const barriers = def.barriers.map(
        (b) => new Conduit.ConduitBarrier(b.x, b.y, b.width, b.height, band.color)
      );

      const nodes = def.nodes.map(
        (n, idx) => new Conduit.SpectrumNode(`node-${def.number}-${idx}`, n.x, n.y, band.color)
      );

      return {
        config: def,
        band,
        arenaBounds,
        player,
        barriers,
        nodes
      };
    }
  }

  Conduit.LevelManager = LevelManager;
})(window);
