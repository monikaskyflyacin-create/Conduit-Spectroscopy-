/**
 * Zero-dependency headless verification suite for Conduit Spectroscope.
 * Run with: node tests/verify.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');

function createStorage() {
  const store = new Map();
  return {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
    clear() { store.clear(); }
  };
}

function loadRuntime() {
  const localStorage = createStorage();
  const sandbox = {
    Math,
    console,
    Date,
    performance: { now: () => 0 },
    localStorage,
    setTimeout,
    clearTimeout,
    window: null
  };
  sandbox.window = sandbox;

  const files = [
    'config.js',
    'collision.js',
    'input.js',
    'entities.js',
    'environment.js',
    'spectroscope.js',
    'voltage.js',
    'interaction.js',
    'levels.js',
    'substationTheme.js',
    'hud.js',
    'audio.js',
    'particles.js',
    'state.js',
    'game.js'
  ];

  for (const file of files) {
    const code = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');
    vm.runInNewContext(code, sandbox, { filename: file });
  }

  return { Conduit: sandbox.Conduit, localStorage };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

const { Conduit, localStorage } = loadRuntime();

console.log('Running Conduit Spectroscope verification suite...');

test('Collision geometry primitives and raycasting', () => {
  const C = Conduit.Collision;
  assert.strictEqual(C.pointInRect(10, 10, { x: 0, y: 0, width: 20, height: 20 }), true);
  assert.strictEqual(C.pointInRect(25, 10, { x: 0, y: 0, width: 20, height: 20 }), false);
  assert.strictEqual(C.circleIntersects({ x: 0, y: 0, radius: 10 }, { x: 15, y: 0, radius: 10 }), true);
  assert.strictEqual(C.circleIntersects({ x: 0, y: 0, radius: 5 }, { x: 20, y: 0, radius: 5 }), false);

  const player = { x: 12, y: 10, radius: 10 };
  const wall = { x: 15, y: 0, width: 20, height: 40 };
  assert.strictEqual(C.resolveCircleRect(player, wall), true);
  assert.ok(player.x <= 5.01, `Expected player pushed left of wall, got x=${player.x}`);

  const ray = C.raycastArena(0, 10, 0, 500, { x: 0, y: 0, width: 400, height: 200 }, [wall]);
  assert.strictEqual(ray.hitWall, true);
  assert.ok(Math.abs(ray.endX - 15) < 0.1, `Expected ray hit at x=15, got ${ray.endX}`);
});

test('VoltageSurgeSystem safe tutorial mode and surge mitigation', () => {
  const safe = new Conduit.VoltageSurgeSystem({ surgesEnabled: false, baseVoltageKv: 138 }, { maxEnergy: 120, initialEnergy: 60, passiveRegen: 10 });
  const res = safe.update(1.0, 0);
  assert.strictEqual(safe.state, 'NORMAL');
  assert.strictEqual(res.integrityDrain, 0);
  assert.strictEqual(safe.energy, 70);

  const live = new Conduit.VoltageSurgeSystem(
    { surgesEnabled: true, baseVoltageKv: 200, surgeIntensity: 0.5, surgeInterval: 5, surgeDuration: 3, warningLeadTime: 2, integrityDrainPerSec: 10 },
    { maxEnergy: 100, initialEnergy: 0, passiveRegen: 0 }
  );
  const w = live.update(3.5, 0);
  assert.strictEqual(w.transition, 'WARNING');
  const s = live.update(2.0, 0);
  assert.strictEqual(s.transition, 'SURGE');
  assert.ok(s.integrityDrain > 0, 'Empty capacitor during surge should drain integrity');

  const unmitigatedVoltage = live.currentVoltageKv;
  const mitigated = new Conduit.VoltageSurgeSystem(
    { surgesEnabled: true, baseVoltageKv: 200, surgeIntensity: 0.5, surgeInterval: 5, surgeDuration: 3, warningLeadTime: 2, integrityDrainPerSec: 10 },
    { maxEnergy: 100, initialEnergy: 0, passiveRegen: 0 }
  );
  mitigated.update(5.5, 1.0);
  assert.ok(mitigated.currentVoltageKv < unmitigatedVoltage, 'Stable bridges should mitigate peak surge voltage');
});

test('LevelManager progression, mastery grades, and storage persistence', () => {
  localStorage.clear();
  const lm = new Conduit.LevelManager();
  assert.strictEqual(lm.getLevelCount(), 5);
  assert.strictEqual(lm.getHighestUnlocked(), 1);
  assert.strictEqual(lm.isLevelUnlocked(2), false);

  const mS = lm.recordCompletion(1, 1500, 20, 0);
  assert.strictEqual(mS.grade, 'S');
  assert.strictEqual(mS.stars, 3);
  assert.strictEqual(lm.isLevelUnlocked(2), true);
  assert.strictEqual(lm.getTotalStars(), 3);
  assert.ok(Math.abs(lm.getTotalBestTime() - 20) < 1e-6);

  const lmReloaded = new Conduit.LevelManager();
  assert.strictEqual(lmReloaded.getHighestUnlocked(), 2);
  assert.strictEqual(lmReloaded.getLevelStats(1).bestGrade, 'S');
  assert.strictEqual(lmReloaded.getLevelStats(1).bestStars, 3);

  lmReloaded.resetProgress();
  assert.strictEqual(lmReloaded.getHighestUnlocked(), 1);
  assert.strictEqual(lmReloaded.getCompletedCount(), 0);
  assert.strictEqual(lmReloaded.getTotalStars(), 0);
});

test('All 5 levels have valid metadata, opposite-polarity blocks, and lock sightlines', () => {
  localStorage.clear();
  const lm = new Conduit.LevelManager();

  const lvl1 = lm.loadLevel(1);
  assert.strictEqual(lvl1.voltageSystem.surgesEnabled, false, 'Level 1 tutorial should have surges disabled');

  for (let n = 1; n <= 5; n++) {
    const lvl = lm.loadLevel(n);
    assert.ok(lvl.nodes.length >= 3, `Level ${n} should have at least 3 nodes`);
    assert.ok(lvl.environment.locks.length >= 1, `Level ${n} should have at least 1 elemental lock`);

    const posBlocks = lvl.polarityBlocks.filter((b) => b.polarity === 'POSITIVE').length;
    const negBlocks = lvl.polarityBlocks.filter((b) => b.polarity === 'NEGATIVE').length;
    const posSlots = lvl.slots.filter((s) => s.requiredPolarity === 'POSITIVE').length;
    const negSlots = lvl.slots.filter((s) => s.requiredPolarity === 'NEGATIVE').length;
    assert.ok(posBlocks >= posSlots, `Level ${n} needs >= ${posSlots} POSITIVE blocks`);
    assert.ok(negBlocks >= negSlots, `Level ${n} needs >= ${negSlots} NEGATIVE blocks`);

    const obstacles = [...lvl.barriers, ...lvl.environment.locks];
    for (const lk of lvl.environment.locks) {
      assert.ok(lk.elementSymbol && lk.elementSymbol.length <= 2, `Level ${n} lock ${lk.element} missing symbol`);
      const expanded = { x: lk.x - 5, y: lk.y - 5, width: lk.width + 10, height: lk.height + 10 };
      for (const line of lk.absorptionLines) {
        const hitAny = lvl.environment.spectroscopes.some((s) => {
          if (!s.bands.some((b) => b.bandIndex === line.bandIndex)) return false;
          const angle = Math.atan2(line.y - s.y, line.x - s.x);
          const dist = Math.hypot(line.x - s.x, line.y - s.y);
          const hit = Conduit.Collision.raycastArena(s.x, s.y, angle, dist + 30, lvl.arenaBounds, obstacles);
          return Conduit.Collision.pointInRect(hit.endX, hit.endY, expanded);
        });
        assert.ok(hitAny, `Level ${n} lock ${lk.element} line ${line.index} (${line.wavelength}) has no unobstructed spectroscope sightline`);
      }
    }
  }
});

test('SoundEngine mute persistence and headless safety', () => {
  localStorage.clear();
  const audio = new Conduit.SoundEngine();
  assert.strictEqual(audio.isMuted(), false);
  audio.playNodeCollect(0);
  assert.strictEqual(audio.toggleMute(), true);
  const reloaded = new Conduit.SoundEngine();
  assert.strictEqual(reloaded.isMuted(), true);
  reloaded.playLevelComplete();
});

test('ParticleSystem respects max capacity and decays particles/popups', () => {
  const ps = new Conduit.ParticleSystem(30);
  ps.emitBurst(100, 100, '#38bdf8', 50);
  assert.strictEqual(ps.particles.length, 30);
  ps.addPopup(100, 100, '+250', '#34d399', 0.5);
  assert.strictEqual(ps.popups.length, 1);
  ps.update(0.6);
  assert.strictEqual(ps.popups.length, 0);
  ps.update(2.0);
  assert.strictEqual(ps.particles.length, 0);
});

console.log(`\nAll ${passed} verification checks passed.`);
