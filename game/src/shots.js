// The screenshot scenes behind ?shot=start|play|cover|end. Each one plays the real
// rules forward from a fresh world — an autopilot flies the kite through the world's
// own functions — then poses the frame, so what the screenshot shows is what a short
// game really looks like, and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { KIND_DRIFTER, KIND_SPINNER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// The autopilot's own seeded stream, so its aim error is the same every run.
const jitter = createRandom(7);

const START_SECONDS = 5;
const END_LIMIT_SECONDS = 600;
const NO_INPUT = { moveX: 0, moveY: 0, aimX: FIELD.width / 2, aimY: FIELD.height / 2, firing: false, dash: false };

/** The nearest thing that can hurt the kite, and how far away it is. */
function nearestThreat(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = { x: e.x, y: e.y, d, kind: 'enemy' };
    }
  }
  for (const o of state.orbs) {
    const d = Math.hypot(o.x - state.player.x, o.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = { x: o.x, y: o.y, d, kind: 'orb' };
    }
  }
  return best;
}

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/**
 * The autopilot: fly away from the nearest threat, keep the kite near the middle,
 * aim at the nearest hull and fire, dash when an orb closes in. Its aim carries a
 * fixed error, like a hurried player's — so the swarm is still on screen when the
 * scene is posed. `reckless` stands still and never dodges, so the swarm catches
 * it — that is how the end scene dies. `canFire` lets a scene assemble the wave
 * before the kite opens fire, so the swarm is still on screen when it is posed.
 */
function autopilot(state, reckless, canFire = true) {
  const p = state.player;
  if (reckless) {
    const target = nearestEnemy(state);
    return {
      moveX: 0, moveY: 0,
      aimX: target ? target.x : p.x,
      aimY: target ? target.y : p.y - 100,
      firing: target !== null,
      dash: false,
    };
  }
  const threat = nearestThreat(state);
  let mx = 0;
  let my = 0;
  if (threat && threat.d < 240) {
    const d = threat.d || 1;
    mx = (p.x - threat.x) / d;
    my = (p.y - threat.y) / d;
  }
  // Drift back toward the middle so the kite never camps a corner.
  mx += (FIELD.width / 2 - p.x) / FIELD.width * 0.5;
  my += (FIELD.height / 2 - p.y) / FIELD.height * 0.5;
  const mag = Math.hypot(mx, my) || 1;
  const target = nearestEnemy(state);
  return {
    moveX: mx / mag,
    moveY: my / mag,
    aimX: target ? target.x + (jitter() - 0.5) * 110 : p.x,
    aimY: target ? target.y + (jitter() - 0.5) * 110 : p.y - 100,
    firing: canFire && target !== null,
    dash: threat !== null && threat.kind === 'orb' && threat.d < 110 && p.dashCd <= 0,
  };
}

/**
 * Set `world` to the named scene (start, play, cover or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'cover' && name !== 'end') {
    // Title scene: a few hulls drifting behind the title, nothing fighting.
    const drifters = [
      [220, 180], [980, 150], [1080, 560], [180, 540],
    ];
    for (const [x, y] of drifters) {
      const e = world.spawnEnemy(KIND_DRIFTER, x, y);
      e.vx = 40;
      e.vy = 25;
    }
    const s1 = world.spawnEnemy(KIND_SPINNER, 640, 130);
    s1.vx = -30;
    s1.vy = 12;
    const s2 = world.spawnEnemy(KIND_SPINNER, 420, 600);
    s2.vx = 28;
    s2.vy = -14;
    // Attract drift only: the full step would let the swarm ram a kite that never
    // fights back, so the title backdrop never runs the combat rules.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, NO_INPUT, true);
    return { screen: SCREEN_TITLE, best: 2450 };
  }

  if (name === 'end') {
    // Reckless flight: the kite stands its ground and fires while the swarm closes in.
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state, true));
      if (state.phase === 'over') break;
      void events;
    }
    return { screen: SCREEN_OVER, best: state.score };
  }

  // Play and cover: careful flight through one wave, then pose mid-fight. The wave
  // assembles first (the kite flies and dodges but holds its fire), then it opens
  // fire, so the frame shows the swarm and a real score at once.
  const wave = name === 'cover' ? 3 : 2;
  world.startWave(wave);
  const assemble = name === 'cover' ? 4 : 3;
  const fight = name === 'cover' ? 2 : 1.5;
  for (let i = 0; i < assemble / STEP; i += 1) {
    world.step(STEP, autopilot(state, false, false));
    if (state.phase !== 'play') break;
  }
  for (let i = 0; i < fight / STEP; i += 1) {
    world.step(STEP, autopilot(state, false, true));
    if (state.phase !== 'play') break;
  }
  // Pose the kite near the middle so the fight reads at a glance.
  state.player.x = FIELD.width / 2;
  state.player.y = FIELD.height / 2 + 40;
  state.player.vx = 0;
  state.player.vy = 0;
  return { screen: SCREEN_PLAY, best: state.score };
}
