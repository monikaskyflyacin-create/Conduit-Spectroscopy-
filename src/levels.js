/**
 * Five-Level Architecture, Reusable Environment Configuration & Progression Manager.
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
      voltageConfig: {
        baseVoltageKv: 138,
        surgeIntensity: 0.22,
        surgeInterval: 12,
        surgeDuration: 2.5,
        warningLeadTime: 2.0,
        integrityDrainPerSec: 4.5
      },
      resourceLimits: {
        maxEnergy: 120,
        initialEnergy: 120,
        blockMoveCost: 3,
        spectroscopeTuneCost: 1,
        passiveRegen: 3.5
      },
      spawn: { x: 140, y: 392 },
      barriers: [
        { x: 340, y: 180, width: 32, height: 220 },
        { x: 600, y: 360, width: 32, height: 240 },
        { x: 930, y: 80, width: 26, height: 230 },
        { x: 930, y: 474, width: 26, height: 230 }
      ],
      nodes: [
        { x: 240, y: 200 },
        { x: 480, y: 520 },
        { x: 720, y: 220 },
        { x: 1060, y: 392 }
      ],
      slots: [
        { x: 200, y: 540, requiredPolarity: 'POSITIVE' },
        { x: 690, y: 392, requiredPolarity: 'NEGATIVE' }
      ],
      polarityBlocks: [
        { x: 140, y: 260, polarity: 'POSITIVE' },
        { x: 480, y: 392, polarity: 'NEGATIVE' },
        { x: 240, y: 392, polarity: 'POSITIVE' }
      ],
      bridges: [
        { slots: [0, 1], lockIndex: 0 }
      ],
      environment: {
        channels: [
          { points: [{ x: 60, y: 392 }, { x: 1140, y: 392 }], width: 22, flowSpeed: 65 },
          { points: [{ x: 240, y: 200 }, { x: 240, y: 392 }, { x: 480, y: 392 }, { x: 480, y: 520 }], width: 14, flowSpeed: 55 },
          { points: [{ x: 720, y: 220 }, { x: 720, y: 392 }], width: 14, flowSpeed: 55 }
        ],
        conduits: [
          { x1: 36, y1: 106, x2: 1164, y2: 106, thickness: 8, speed: 0.38 },
          { x1: 36, y1: 678, x2: 1164, y2: 678, thickness: 8, speed: 0.44 }
        ],
        spectroscopes: [
          {
            x: 475,
            y: 220,
            radius: 26,
            angle: 0.36,
            spread: 0.24,
            solid: true,
            label: 'SPEC-A1',
            rail: { axis: 'x', minX: 410, maxX: 550 },
            bands: [
              { bandIndex: 0, angleOffset: 0.08, lateralOffset: -8, target: { x: 780, y: 145 } },
              { bandIndex: 1, angleOffset: 0, lateralOffset: 0, target: { x: 820, y: 220 } },
              { bandIndex: 2, angleOffset: -0.08, lateralOffset: 8, target: { x: 780, y: 295 } }
            ]
          },
          {
            x: 745,
            y: 520,
            radius: 26,
            angle: Math.PI - 0.3,
            spread: 0.22,
            solid: true,
            label: 'SPEC-A2',
            rail: { axis: 'y', minY: 450, maxY: 590 },
            bands: [
              { bandIndex: 0, angleOffset: -0.06, lateralOffset: -6, target: { x: 420, y: 455 } },
              { bandIndex: 2, angleOffset: 0, lateralOffset: 0, target: { x: 390, y: 520 } },
              { bandIndex: 4, angleOffset: 0.06, lateralOffset: 6, target: { x: 420, y: 585 } }
            ]
          }
        ],
        locks: [
          {
            x: 930,
            y: 310,
            width: 26,
            height: 164,
            element: 'CYAN',
            absorptionPattern: [0, 1, 2]
          }
        ]
      }
    },
    {
      number: 2,
      sectorCode: 'SEC-02',
      name: 'Refraction Split',
      subtitle: 'Dual-baffle Emerald 532nm optical corridor',
      bandIndex: 1,
      voltage: '230 kV',
      parTime: 30,
      voltageConfig: {
        baseVoltageKv: 230,
        surgeIntensity: 0.28,
        surgeInterval: 10,
        surgeDuration: 2.8,
        warningLeadTime: 2.0,
        integrityDrainPerSec: 5.5
      },
      resourceLimits: {
        maxEnergy: 110,
        initialEnergy: 110,
        blockMoveCost: 4,
        spectroscopeTuneCost: 1,
        passiveRegen: 3.0
      },
      spawn: { x: 120, y: 170 },
      barriers: [
        { x: 260, y: 100, width: 28, height: 320 },
        { x: 260, y: 510, width: 28, height: 160 },
        { x: 520, y: 240, width: 200, height: 28 },
        { x: 520, y: 480, width: 200, height: 28 },
        { x: 880, y: 80, width: 28, height: 230 },
        { x: 880, y: 474, width: 28, height: 230 }
      ],
      nodes: [
        { x: 140, y: 590 },
        { x: 410, y: 375 },
        { x: 620, y: 160 },
        { x: 620, y: 600 },
        { x: 1050, y: 375 }
      ],
      slots: [
        { x: 410, y: 200, requiredPolarity: 'POSITIVE' },
        { x: 410, y: 560, requiredPolarity: 'NEGATIVE' }
      ],
      polarityBlocks: [
        { x: 140, y: 480, polarity: 'POSITIVE' },
        { x: 770, y: 375, polarity: 'NEGATIVE' },
        { x: 490, y: 375, polarity: 'NEGATIVE' }
      ],
      bridges: [
        { slots: [0, 1], lockIndex: 0 }
      ],
      environment: {
        channels: [
          { points: [{ x: 140, y: 170 }, { x: 140, y: 465 }, { x: 410, y: 465 }, { x: 410, y: 375 }, { x: 1050, y: 375 }], width: 18, flowSpeed: 72 },
          { points: [{ x: 620, y: 160 }, { x: 780, y: 160 }, { x: 780, y: 600 }, { x: 620, y: 600 }], width: 14, flowSpeed: 60 }
        ],
        conduits: [
          { x1: 36, y1: 104, x2: 1164, y2: 104, thickness: 8, speed: 0.5 },
          { x1: 36, y1: 680, x2: 1164, y2: 680, thickness: 8, speed: 0.42 },
          { x1: 420, y1: 104, x2: 420, y2: 680, thickness: 6, speed: 0.35 }
        ],
        spectroscopes: [
          {
            x: 620,
            y: 375,
            radius: 28,
            angle: 0.34,
            spread: 0.26,
            solid: true,
            label: 'SPEC-B1',
            rail: { axis: 'x', minX: 495, maxX: 745 },
            bands: [
              { bandIndex: 1, angleOffset: 0.06, lateralOffset: -8, target: { x: 830, y: 315 } },
              { bandIndex: 0, angleOffset: 0, lateralOffset: 0, target: { x: 845, y: 375 } },
              { bandIndex: 2, angleOffset: -0.06, lateralOffset: 8, target: { x: 830, y: 435 } }
            ]
          },
          {
            x: 150,
            y: 375,
            radius: 24,
            angle: -0.28,
            spread: 0.24,
            solid: true,
            label: 'SPEC-B2',
            rail: { axis: 'y', minY: 260, maxY: 490 },
            bands: [
              { bandIndex: 1, angleOffset: -0.05, lateralOffset: -6, target: { x: 225, y: 315 } },
              { bandIndex: 3, angleOffset: 0.05, lateralOffset: 6, target: { x: 225, y: 435 } }
            ]
          }
        ],
        locks: [
          {
            x: 880,
            y: 310,
            width: 28,
            height: 164,
            element: 'EMERALD',
            absorptionPattern: [1, 0, 2]
          }
        ]
      }
    },
    {
      number: 3,
      sectorCode: 'SEC-03',
      name: 'Amber Resonance',
      subtitle: 'Cross-lattice Amber 589nm dispersion array',
      bandIndex: 2,
      voltage: '345 kV',
      parTime: 35,
      voltageConfig: {
        baseVoltageKv: 345,
        surgeIntensity: 0.35,
        surgeInterval: 8.5,
        surgeDuration: 3.0,
        warningLeadTime: 2.0,
        integrityDrainPerSec: 6.5
      },
      resourceLimits: {
        maxEnergy: 100,
        initialEnergy: 100,
        blockMoveCost: 5,
        spectroscopeTuneCost: 1,
        passiveRegen: 2.5
      },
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
      ],
      slots: [
        { x: 360, y: 150, requiredPolarity: 'POSITIVE' },
        { x: 840, y: 620, requiredPolarity: 'NEGATIVE' },
        { x: 600, y: 620, requiredPolarity: 'POSITIVE' }
      ],
      polarityBlocks: [
        { x: 140, y: 392, polarity: 'POSITIVE' },
        { x: 1060, y: 392, polarity: 'NEGATIVE' },
        { x: 490, y: 392, polarity: 'POSITIVE' }
      ],
      bridges: [
        { slots: [0, 1], lockIndex: 0 },
        { slots: [1, 2], lockIndex: 1 }
      ],
      environment: {
        channels: [
          { points: [{ x: 140, y: 150 }, { x: 1060, y: 150 }, { x: 1060, y: 620 }, { x: 140, y: 620 }, { x: 140, y: 150 }], width: 16, flowSpeed: 76 },
          { points: [{ x: 600, y: 150 }, { x: 600, y: 620 }], width: 18, flowSpeed: 68 },
          { points: [{ x: 140, y: 392 }, { x: 1060, y: 392 }], width: 16, flowSpeed: 68 }
        ],
        conduits: [
          { x1: 36, y1: 106, x2: 1164, y2: 106, thickness: 9, speed: 0.52 },
          { x1: 36, y1: 678, x2: 1164, y2: 678, thickness: 9, speed: 0.52 }
        ],
        spectroscopes: [
          {
            x: 380,
            y: 392,
            radius: 25,
            angle: Math.PI + 0.25,
            spread: 0.25,
            solid: true,
            label: 'SPEC-C1',
            rail: { axis: 'y', minY: 310, maxY: 470 },
            bands: [
              { bandIndex: 2, angleOffset: 0, lateralOffset: -6, target: { x: 315, y: 340 } },
              { bandIndex: 0, angleOffset: 0.05, lateralOffset: 0, target: { x: 315, y: 392 } },
              { bandIndex: 1, angleOffset: -0.05, lateralOffset: 6, target: { x: 315, y: 444 } }
            ]
          },
          {
            x: 820,
            y: 392,
            radius: 25,
            angle: -0.25,
            spread: 0.25,
            solid: true,
            label: 'SPEC-C2',
            rail: { axis: 'y', minY: 310, maxY: 470 },
            bands: [
              { bandIndex: 2, angleOffset: 0, lateralOffset: -6, target: { x: 885, y: 340 } },
              { bandIndex: 3, angleOffset: -0.05, lateralOffset: 0, target: { x: 885, y: 392 } },
              { bandIndex: 4, angleOffset: 0.05, lateralOffset: 6, target: { x: 885, y: 444 } }
            ]
          }
        ],
        locks: [
          {
            x: 550,
            y: 240,
            width: 100,
            height: 24,
            element: 'AMBER',
            absorptionPattern: [2, 0]
          },
          {
            x: 550,
            y: 520,
            width: 100,
            height: 24,
            element: 'AMBER',
            absorptionPattern: [3, 2]
          }
        ]
      }
    },
    {
      number: 4,
      sectorCode: 'SEC-04',
      name: 'Crimson Harmonic',
      subtitle: 'Staggered Crimson 633nm wave-guide maze',
      bandIndex: 3,
      voltage: '500 kV',
      parTime: 40,
      voltageConfig: {
        baseVoltageKv: 500,
        surgeIntensity: 0.42,
        surgeInterval: 7.5,
        surgeDuration: 3.2,
        warningLeadTime: 2.0,
        integrityDrainPerSec: 7.5
      },
      resourceLimits: {
        maxEnergy: 95,
        initialEnergy: 95,
        blockMoveCost: 6,
        spectroscopeTuneCost: 1,
        passiveRegen: 2.2
      },
      spawn: { x: 110, y: 610 },
      barriers: [
        { x: 220, y: 200, width: 26, height: 504 },
        { x: 410, y: 80, width: 26, height: 470 },
        { x: 600, y: 230, width: 26, height: 474 },
        { x: 790, y: 80, width: 26, height: 470 },
        { x: 980, y: 230, width: 26, height: 474 }
      ],
      nodes: [
        { x: 110, y: 160 },
        { x: 315, y: 610 },
        { x: 505, y: 160 },
        { x: 695, y: 610 },
        { x: 885, y: 160 },
        { x: 1090, y: 610 }
      ],
      slots: [
        { x: 328, y: 240, requiredPolarity: 'POSITIVE' },
        { x: 708, y: 240, requiredPolarity: 'NEGATIVE' },
        { x: 898, y: 520, requiredPolarity: 'POSITIVE' }
      ],
      polarityBlocks: [
        { x: 118, y: 392, polarity: 'POSITIVE' },
        { x: 518, y: 420, polarity: 'NEGATIVE' },
        { x: 708, y: 520, polarity: 'POSITIVE' }
      ],
      bridges: [
        { slots: [0, 1], lockIndex: 0 },
        { slots: [1, 2], lockIndex: 0 }
      ],
      environment: {
        channels: [
          {
            points: [
              { x: 110, y: 610 },
              { x: 110, y: 140 },
              { x: 315, y: 140 },
              { x: 315, y: 610 },
              { x: 505, y: 610 },
              { x: 505, y: 140 },
              { x: 695, y: 140 },
              { x: 695, y: 610 },
              { x: 885, y: 610 },
              { x: 885, y: 140 },
              { x: 1090, y: 140 },
              { x: 1090, y: 610 }
            ],
            width: 16,
            flowSpeed: 88
          }
        ],
        conduits: [
          { x1: 36, y1: 102, x2: 1164, y2: 102, thickness: 9, speed: 0.62 },
          { x1: 36, y1: 682, x2: 1164, y2: 682, thickness: 9, speed: 0.62 }
        ],
        spectroscopes: [
          {
            x: 328,
            y: 392,
            radius: 22,
            angle: -Math.PI * 0.5 + 0.32,
            spread: 0.24,
            solid: false,
            label: 'SPEC-D1',
            rail: { axis: 'y', minY: 295, maxY: 505 },
            bands: [
              { bandIndex: 3, angleOffset: -0.05, lateralOffset: -6, target: { x: 278, y: 180 } },
              { bandIndex: 2, angleOffset: 0, lateralOffset: 0, target: { x: 328, y: 160 } },
              { bandIndex: 0, angleOffset: 0.05, lateralOffset: 6, target: { x: 378, y: 180 } }
            ]
          },
          {
            x: 708,
            y: 392,
            radius: 22,
            angle: Math.PI * 0.5 - 0.32,
            spread: 0.24,
            solid: false,
            label: 'SPEC-D2',
            rail: { axis: 'y', minY: 295, maxY: 505 },
            bands: [
              { bandIndex: 3, angleOffset: 0.05, lateralOffset: -6, target: { x: 658, y: 580 } },
              { bandIndex: 4, angleOffset: 0, lateralOffset: 0, target: { x: 708, y: 600 } },
              { bandIndex: 1, angleOffset: -0.05, lateralOffset: 6, target: { x: 758, y: 580 } }
            ]
          },
          {
            x: 898,
            y: 392,
            radius: 22,
            angle: -Math.PI * 0.5 + 0.38,
            spread: 0.22,
            solid: false,
            label: 'SPEC-D3',
            rail: { axis: 'y', minY: 295, maxY: 505 },
            bands: [
              { bandIndex: 3, angleOffset: -0.04, lateralOffset: -6 },
              { bandIndex: 2, angleOffset: 0, lateralOffset: 0 },
              { bandIndex: 0, angleOffset: 0.04, lateralOffset: 6 }
            ]
          }
        ],
        locks: [
          {
            x: 980,
            y: 80,
            width: 26,
            height: 150,
            element: 'CRIMSON',
            absorptionPattern: [3, 2, 0]
          }
        ]
      }
    },
    {
      number: 5,
      sectorCode: 'SEC-05',
      name: 'Violet Convergence',
      subtitle: 'High-frequency Violet 405nm spectroscope core',
      bandIndex: 4,
      voltage: '765 kV',
      parTime: 45,
      voltageConfig: {
        baseVoltageKv: 765,
        surgeIntensity: 0.5,
        surgeInterval: 6.5,
        surgeDuration: 3.5,
        warningLeadTime: 2.0,
        integrityDrainPerSec: 8.5
      },
      resourceLimits: {
        maxEnergy: 90,
        initialEnergy: 90,
        blockMoveCost: 6,
        spectroscopeTuneCost: 1,
        passiveRegen: 1.8
      },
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
        { x: 600, y: 630 },
        { x: 1030, y: 150 },
        { x: 1030, y: 630 },
        { x: 600, y: 392 }
      ],
      slots: [
        { x: 405, y: 392, requiredPolarity: 'POSITIVE' },
        { x: 795, y: 392, requiredPolarity: 'NEGATIVE' },
        { x: 1030, y: 300, requiredPolarity: 'POSITIVE' },
        { x: 1030, y: 484, requiredPolarity: 'NEGATIVE' }
      ],
      polarityBlocks: [
        { x: 180, y: 270, polarity: 'POSITIVE' },
        { x: 180, y: 514, polarity: 'NEGATIVE' },
        { x: 795, y: 150, polarity: 'POSITIVE' },
        { x: 405, y: 630, polarity: 'NEGATIVE' }
      ],
      bridges: [
        { slots: [0, 1], lockIndex: 0 },
        { slots: [2, 3], lockIndex: 1 }
      ],
      environment: {
        channels: [
          { points: [{ x: 180, y: 150 }, { x: 1030, y: 150 }, { x: 1030, y: 630 }, { x: 180, y: 630 }, { x: 180, y: 150 }], width: 18, flowSpeed: 94 },
          { points: [{ x: 120, y: 392 }, { x: 1080, y: 392 }], width: 20, flowSpeed: 84 },
          { points: [{ x: 600, y: 150 }, { x: 600, y: 630 }], width: 20, flowSpeed: 84 }
        ],
        conduits: [
          { x1: 36, y1: 104, x2: 1164, y2: 104, thickness: 10, speed: 0.72 },
          { x1: 36, y1: 680, x2: 1164, y2: 680, thickness: 10, speed: 0.72 },
          { x1: 36, y1: 104, x2: 36, y2: 680, thickness: 8, speed: 0.55 },
          { x1: 1164, y1: 104, x2: 1164, y2: 680, thickness: 8, speed: 0.55 }
        ],
        spectroscopes: [
          {
            x: 405,
            y: 220,
            radius: 24,
            angle: -0.32,
            spread: 0.22,
            solid: true,
            label: 'SPEC-E1',
            rail: { axis: 'x', minX: 350, maxX: 470 },
            bands: [
              { bandIndex: 4, angleOffset: 0.05, lateralOffset: -6, target: { x: 540, y: 130 } },
              { bandIndex: 0, angleOffset: 0, lateralOffset: 0, target: { x: 560, y: 185 } },
              { bandIndex: 1, angleOffset: -0.05, lateralOffset: 6, target: { x: 540, y: 240 } }
            ]
          },
          {
            x: 795,
            y: 220,
            radius: 24,
            angle: Math.PI + 0.32,
            spread: 0.22,
            solid: true,
            label: 'SPEC-E2',
            rail: { axis: 'x', minX: 730, maxX: 850 },
            bands: [
              { bandIndex: 4, angleOffset: -0.05, lateralOffset: -6, target: { x: 660, y: 130 } },
              { bandIndex: 2, angleOffset: 0, lateralOffset: 0, target: { x: 640, y: 185 } },
              { bandIndex: 3, angleOffset: 0.05, lateralOffset: 6, target: { x: 660, y: 240 } }
            ]
          },
          {
            x: 405,
            y: 564,
            radius: 24,
            angle: 0.32,
            spread: 0.22,
            solid: true,
            label: 'SPEC-E3',
            rail: { axis: 'x', minX: 350, maxX: 470 },
            bands: [
              { bandIndex: 4, angleOffset: 0.04, lateralOffset: -6, target: { x: 545, y: 540 } },
              { bandIndex: 0, angleOffset: -0.04, lateralOffset: 6, target: { x: 545, y: 600 } }
            ]
          },
          {
            x: 795,
            y: 564,
            radius: 24,
            angle: Math.PI - 0.32,
            spread: 0.22,
            solid: true,
            label: 'SPEC-E4',
            rail: { axis: 'x', minX: 730, maxX: 850 },
            bands: [
              { bandIndex: 4, angleOffset: -0.04, lateralOffset: -6, target: { x: 655, y: 540 } },
              { bandIndex: 3, angleOffset: 0.04, lateralOffset: 6, target: { x: 655, y: 600 } }
            ]
          }
        ],
        locks: [
          {
            x: 500,
            y: 294,
            width: 24,
            height: 196,
            element: 'VIOLET',
            absorptionPattern: [4, 0, 1]
          },
          {
            x: 676,
            y: 294,
            width: 24,
            height: 196,
            element: 'VIOLET',
            absorptionPattern: [4, 2, 3]
          }
        ]
      }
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
     * Builds runtime entities, arena bounds, and reusable relay trench environment for level (1..5).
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

      // Build reusable relay trench environment from level blueprint
      const envCfg = def.environment || {};
      const environment = new Conduit.RelayTrenchEnvironment(arenaBounds, band.color, envCfg);

      environment.channels = (envCfg.channels || []).map(
        (ch) => new Conduit.EnergyChannel({ ...ch, color: ch.color || band.color })
      );
      environment.conduits = (envCfg.conduits || []).map(
        (c) => new Conduit.PlasmaConduit({ ...c, color: c.color || band.color })
      );
      environment.spectroscopes = (envCfg.spectroscopes || []).map(
        (s) => new Conduit.SpectroscopeAssembly({ ...s, color: s.color || band.color })
      );
      environment.locks = (envCfg.locks || []).map(
        (lk) => new Conduit.ElementalLock({ ...lk, color: lk.color || band.color })
      );

      const slots = (def.slots || []).map(
        (s, idx) =>
          new Conduit.ConduitSlot({
            id: `slot-${def.number}-${idx}`,
            x: s.x,
            y: s.y,
            requiredPolarity: s.requiredPolarity
          })
      );

      const polarityBlocks = (def.polarityBlocks || []).map(
        (b, idx) =>
          new Conduit.PolarityBlock({
            id: `block-${def.number}-${idx}`,
            x: b.x,
            y: b.y,
            polarity: b.polarity
          })
      );

      const bridges = (def.bridges || [])
        .map((entry) => (Array.isArray(entry) ? { slots: entry, lockIndex: 0 } : entry))
        .filter((entry) => slots[entry.slots[0]] && slots[entry.slots[1]])
        .map(
          (entry, idx) =>
            new Conduit.PolarityBridge({
              id: `bridge-${def.number}-${idx}`,
              slotA: slots[entry.slots[0]],
              slotB: slots[entry.slots[1]],
              linkedLock:
                typeof entry.lockIndex === 'number' ? environment.locks[entry.lockIndex] || null : null
            })
        );

      const voltageSystem = new Conduit.VoltageSurgeSystem(
        def.voltageConfig,
        def.resourceLimits
      );

      return {
        config: def,
        band,
        arenaBounds,
        environment,
        player,
        barriers,
        nodes,
        slots,
        polarityBlocks,
        bridges,
        voltageSystem
      };
    }
  }

  Conduit.LevelManager = LevelManager;
})(window);
