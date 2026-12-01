// The rules and state of Nova Drift: no drawing and no browser here, only numbers.
// The kite-ship flies a neon arena in waves. WASD/arrows move, the mouse aims, click
// or Space fires, Shift dashes through danger. Four hulls hunt it: Drifters chase,
// Spinners orbit and fire plasma orbs, Splitters break into two Drifters when killed,
// and the Warden (wave 5+) telegraphs a charge and rams. Kills chain a combo
// multiplier (up to x8) while they land within the combo window; an orb that passes
// close without hitting pays a graze bonus; a kill scored mid-dash pays extra.
// Three ships; a hit costs one, resets the combo, and the cause of the final hit is
// named on the game-over screen.

import {
  COMBO,
  DASH_KILL_BONUS,
  ENEMY,
  FIELD,
  GRAZE,
  LIVES,
  ORB,
  PLAYER,
  POWERUP,
  WAVE,
} from './config.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE = 2;
export const EVENT_HIT = 4;

export const KIND_DRIFTER = 'drifter';
export const KIND_SPINNER = 'spinner';
export const KIND_SPLITTER = 'splitter';
export const KIND_WARDEN = 'warden';

export const POWER_SHIELD = 'shield';
export const POWER_RAPID = 'rapid';
export const POWER_SPREAD = 'spread';

const POWER_KINDS = [POWER_SHIELD, POWER_RAPID, POWER_SPREAD];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Pick a spawn point just outside one of the arena's edges. */
function edgeSpawn(random) {
  const side = Math.floor(random() * 4);
  const m = 30;
  if (side === 0) return { x: -m, y: random() * FIELD.height };
  if (side === 1) return { x: FIELD.width + m, y: random() * FIELD.height };
  if (side === 2) return { x: random() * FIELD.width, y: -m };
  return { x: random() * FIELD.width, y: FIELD.height + m };
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    const stars = [];
    for (let i = 0; i < 90; i += 1) {
      stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        r: 0.6 + random() * 1.4,
        phase: random() * Math.PI * 2,
      });
    }
    return {
      time: 0,
      score: 0,
      combo: 0,
      comboTimer: 0,
      lives: LIVES,
      wave: 1,
      phase: 'play',
      waveActive: false,
      waveBreakT: 0,
      waveBannerT: 0,
      spawnQueue: [],
      spawnT: 0,
      kills: 0,
      shotsFired: 0,
      deathCause: '',
      player: {
        x: FIELD.width / 2,
        y: FIELD.height / 2,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        radius: PLAYER.radius,
        invuln: 0,
        dashT: 0,
        dashCd: 0,
        fireCd: 0,
        shield: 0,
        rapidT: 0,
        spreadT: 0,
      },
      bullets: [],
      orbs: [],
      enemies: [],
      particles: [],
      floaters: [],
      powerups: [],
      stars,
    };
  }

  function spawnEnemy(kind, x, y) {
    const cfg = ENEMY[kind];
    const at = x === undefined ? edgeSpawn(random) : { x, y };
    const enemy = {
      kind,
      x: at.x,
      y: at.y,
      vx: 0,
      vy: 0,
      hp: cfg.hp,
      radius: cfg.radius,
      t: random() * Math.PI * 2,
      fireT: 1 + random() * cfg.fireInterval,
      mode: 'approach',
      modeT: 0,
      chargeX: 0,
      chargeY: 0,
      flash: 0,
    };
    state.enemies.push(enemy);
    return enemy;
  }

  /** Build the wave's queue: drifters first, then the heavier hulls, shuffled. */
  function buildQueue(n) {
    const queue = [];
    const drifters = WAVE.driftersBase + WAVE.driftersPerWave * n;
    for (let i = 0; i < drifters; i += 1) queue.push(KIND_DRIFTER);
    if (n >= WAVE.spinnersFromWave) {
      const spinners = 1 + Math.floor((n - WAVE.spinnersFromWave) / 2);
      for (let i = 0; i < spinners; i += 1) queue.push(KIND_SPINNER);
    }
    if (n >= WAVE.splittersFromWave) {
      const splitters = Math.floor((n - 1) / 2);
      for (let i = 0; i < splitters; i += 1) queue.push(KIND_SPLITTER);
    }
    if (n >= WAVE.wardenFromWave) queue.push(KIND_WARDEN);
    // Shuffle so the wave never arrives in one predictable order.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildQueue(n);
    state.spawnT = 0.4;
    state.waveActive = true;
    state.waveBannerT = 2.0;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: 0.4 + random() * 0.4,
        max: 0.8,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, life: 1.1, color });
  }

  function addScore(base, x, y, label) {
    const mult = Math.max(1, Math.min(COMBO.max, state.combo));
    const points = base * mult;
    state.score += points;
    if (x !== undefined) floater(x, y, `+${points}${label ? ` ${label}` : ''}`, '#ffd94d');
    return points;
  }

  function maybeDrop(x, y) {
    if (random() >= POWERUP.dropChance) return;
    const kind = POWER_KINDS[Math.floor(random() * POWER_KINDS.length)];
    state.powerups.push({ kind, x, y, t: POWERUP.life });
  }

  function killEnemy(enemy, index, byDash) {
    const cfg = ENEMY[enemy.kind];
    state.enemies.splice(index, 1);
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    addScore(cfg.score, enemy.x, enemy.y, byDash ? 'DASH' : '');
    if (byDash) state.score += DASH_KILL_BONUS;
    burst(enemy.x, enemy.y, cfgColor(enemy.kind), enemy.kind === KIND_WARDEN ? 26 : 12, 260);
    maybeDrop(enemy.x, enemy.y);
    if (enemy.kind === KIND_SPLITTER) {
      for (let i = 0; i < 2; i += 1) {
        const child = spawnEnemy(KIND_DRIFTER, enemy.x, enemy.y);
        const a = random() * Math.PI * 2;
        child.vx = Math.cos(a) * 140;
        child.vy = Math.sin(a) * 140;
      }
    }
  }

  function cfgColor(kind) {
    if (kind === KIND_DRIFTER) return '#ff5a4e';
    if (kind === KIND_SPINNER) return '#ff9f2e';
    if (kind === KIND_SPLITTER) return '#ffb02e';
    return '#b678ff';
  }

  function causeName(cause) {
    if (cause === 'orb') return 'a Spinner orb';
    if (cause === KIND_WARDEN) return 'the Warden';
    if (cause === KIND_SPINNER) return 'a Spinner';
    if (cause === KIND_SPLITTER) return 'a Splitter';
    return 'a Drifter';
  }

  /** A hit lands on the kite. Returns EVENT_HIT, and EVENT_OVER too on the last ship. */
  function hitPlayer(cause) {
    const p = state.player;
    if (p.invuln > 0 || p.dashT > 0 || state.phase !== 'play') return 0;
    if (p.shield > 0) {
      p.shield = 0;
      burst(p.x, p.y, '#6ea8ff', 14, 240);
      floater(p.x, p.y - 30, 'SHIELD DOWN', '#6ea8ff');
      return 0;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.deathCause = causeName(cause);
    p.invuln = PLAYER.invulnerable;
    burst(p.x, p.y, '#5ef2e2', 24, 320);
    if (state.lives <= 0) {
      state.phase = 'over';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function fireBullet() {
    const p = state.player;
    const spread = p.spreadT > 0;
    const angles = spread ? [-0.16, 0, 0.16] : [0];
    for (const off of angles) {
      const a = p.angle + off;
      const nx = p.x + Math.cos(a) * (p.radius + 6);
      const ny = p.y + Math.sin(a) * (p.radius + 6);
      state.bullets.push({
        x: nx, y: ny,
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        life: PLAYER.bulletLife,
      });
    }
    state.shotsFired += angles.length;
  }

  function stepEnemy(e, dt) {
    const p = state.player;
    const cfg = ENEMY[e.kind];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = cfg.speed + cfg.speedPerWave * state.wave;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);

    if (e.kind === KIND_DRIFTER || e.kind === KIND_SPLITTER) {
      e.vx += (dx / d) * cfg.accel * dt;
      e.vy += (dy / d) * cfg.accel * dt;
      const v = Math.hypot(e.vx, e.vy);
      if (v > speed) {
        e.vx = (e.vx / v) * speed;
        e.vy = (e.vy / v) * speed;
      }
    } else if (e.kind === KIND_SPINNER) {
      // Hold an orbit around the kite and fire plasma orbs at it.
      const want = cfg.orbit;
      const radial = (d - want) / want;
      const tx = (-dy / d) * 0.9 + (dx / d) * radial;
      const ty = (dx / d) * 0.9 + (dy / d) * radial;
      e.vx += tx * 500 * dt;
      e.vy += ty * 500 * dt;
      const v = Math.hypot(e.vx, e.vy);
      if (v > speed) {
        e.vx = (e.vx / v) * speed;
        e.vy = (e.vy / v) * speed;
      }
      e.fireT -= dt;
      if (e.fireT <= 0 && d < 620) {
        e.fireT = cfg.fireInterval * (0.85 + random() * 0.3);
        const orbSpeed = cfg.orbSpeed + state.wave * 4;
        state.orbs.push({
          x: e.x, y: e.y,
          vx: (dx / d) * orbSpeed,
          vy: (dy / d) * orbSpeed,
          life: ORB.life,
          grazed: false,
        });
      }
    } else if (e.kind === KIND_WARDEN) {
      if (e.mode === 'approach') {
        e.vx += (dx / d) * 260 * dt;
        e.vy += (dy / d) * 260 * dt;
        const v = Math.hypot(e.vx, e.vy);
        if (v > speed) {
          e.vx = (e.vx / v) * speed;
          e.vy = (e.vy / v) * speed;
        }
        if (d < 330) {
          e.mode = 'telegraph';
          e.modeT = cfg.telegraph;
          e.chargeX = dx / d;
          e.chargeY = dy / d;
        }
      } else if (e.mode === 'telegraph') {
        e.vx *= 0.9;
        e.vy *= 0.9;
        e.flash = 0.1;
        e.modeT -= dt;
        if (e.modeT <= 0) {
          e.mode = 'charge';
          e.modeT = cfg.chargeTime;
          e.vx = e.chargeX * cfg.chargeSpeed;
          e.vy = e.chargeY * cfg.chargeSpeed;
        }
      } else if (e.mode === 'charge') {
        e.modeT -= dt;
        if (e.modeT <= 0) {
          e.mode = 'recover';
          e.modeT = cfg.recover;
        }
      } else {
        e.vx *= 0.92;
        e.vy *= 0.92;
        e.modeT -= dt;
        if (e.modeT <= 0) e.mode = 'approach';
      }
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // Drifters that wander off the arena slide back in; nothing leaves the field.
    if (e.x < -60) e.x = -60;
    if (e.x > FIELD.width + 60) e.x = FIELD.width + 60;
    if (e.y < -60) e.y = -60;
    if (e.y > FIELD.height + 60) e.y = FIELD.height + 60;
  }

  function separateEnemies() {
    const list = state.enemies;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d = Math.hypot(dx, dy);
        if (d < min) {
          const push = (min - d) / 2;
          // Exactly on top of each other has no direction: push along x.
          const nx = d > 0.01 ? dx / d : 1;
          const ny = d > 0.01 ? dy / d : 0;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function step(dt, input, attract) {
    state.time += dt;
    const p = state.player;

    // Combo fades if no kill lands inside its window.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    p.invuln = Math.max(0, p.invuln - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.rapidT = Math.max(0, p.rapidT - dt);
    p.spreadT = Math.max(0, p.spreadT - dt);
    p.fireCd -= dt;
    if (state.waveBannerT > 0) state.waveBannerT -= dt;

    // Particles and floaters always age, even on the title screen.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }

    if (attract) {
      // Title-screen drift: the hulls wander and nothing can die.
      for (const e of state.enemies) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 40 || e.x > FIELD.width - 40) e.vx *= -1;
        if (e.y < 40 || e.y > FIELD.height - 40) e.vy *= -1;
      }
      return 0;
    }
    if (state.phase !== 'play') return 0;

    // --- the kite ---
    const mx = input.moveX || 0;
    const my = input.moveY || 0;
    const mag = Math.hypot(mx, my);
    if (p.dashT > 0) {
      p.dashT -= dt;
    } else {
      if (mag > 0.01) {
        p.vx += (mx / Math.max(1, mag)) * PLAYER.accel * dt;
        p.vy += (my / Math.max(1, mag)) * PLAYER.accel * dt;
        const v = Math.hypot(p.vx, p.vy);
        if (v > PLAYER.speed) {
          p.vx = (p.vx / v) * PLAYER.speed;
          p.vy = (p.vy / v) * PLAYER.speed;
        }
      } else {
        p.vx *= 0.88;
        p.vy *= 0.88;
        if (Math.hypot(p.vx, p.vy) < 4) {
          p.vx = 0;
          p.vy = 0;
        }
      }
    }
    if (input.dash && p.dashCd <= 0 && p.dashT <= 0) {
      let dx = mx;
      let dy = my;
      if (Math.hypot(dx, dy) < 0.01) {
        dx = (input.aimX || p.x + 1) - p.x;
        dy = (input.aimY || p.y) - p.y;
      }
      const d = Math.hypot(dx, dy) || 1;
      p.vx = (dx / d) * PLAYER.dashSpeed;
      p.vy = (dy / d) * PLAYER.dashSpeed;
      p.dashT = PLAYER.dashTime;
      p.dashCd = PLAYER.dashCooldown;
      p.invuln = Math.max(p.invuln, 0.3);
      burst(p.x, p.y, '#5ef2e2', 8, 160);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(p.radius, Math.min(FIELD.width - p.radius, p.x));
    p.y = Math.max(p.radius, Math.min(FIELD.height - p.radius, p.y));
    const aimDx = (input.aimX ?? p.x) - p.x;
    const aimDy = (input.aimY ?? p.y) - p.y;
    if (Math.hypot(aimDx, aimDy) > 4) p.angle = Math.atan2(aimDy, aimDx);

    if (input.firing && p.fireCd <= 0) {
      p.fireCd = p.rapidT > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      fireBullet();
    }

    // --- waves ---
    if (state.waveActive) {
      state.spawnT -= dt;
      if (state.spawnQueue.length > 0 && state.spawnT <= 0 && state.enemies.length < WAVE.maxActive) {
        spawnEnemy(state.spawnQueue.shift());
        state.spawnT = WAVE.spawnInterval;
      }
    } else if (state.waveBreakT > 0) {
      state.waveBreakT -= dt;
      if (state.waveBreakT <= 0) startWave(state.wave + 1);
    }

    // --- enemies ---
    for (const e of state.enemies) stepEnemy(e, dt);
    separateEnemies();

    // --- player bullets ---
    let events = 0;
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20;
      if (!dead) {
        for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
          const e = state.enemies[j];
          if (dist(b.x, b.y, e.x, e.y) < e.radius + PLAYER.bulletRadius) {
            dead = true;
            e.hp -= 1;
            e.flash = 0.12;
            burst(b.x, b.y, '#8ef6ff', 4, 140);
            if (e.hp <= 0) killEnemy(e, j, p.dashT > 0);
            break;
          }
        }
      }
      if (dead) state.bullets.splice(i, 1);
    }

    // --- enemy orbs ---
    for (let i = state.orbs.length - 1; i >= 0; i -= 1) {
      const o = state.orbs[i];
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;
      let dead = o.life <= 0 || o.x < -20 || o.x > FIELD.width + 20 || o.y < -20 || o.y > FIELD.height + 20;
      if (!dead) {
        const d = dist(o.x, o.y, p.x, p.y);
        if (!o.grazed && d < GRAZE.distance + ORB.radius && d > p.radius + ORB.radius) {
          o.grazed = true;
          state.score += GRAZE.points;
          floater(p.x, p.y - 26, `GRAZE +${GRAZE.points}`, '#ff5fd0');
        }
        if (d < p.radius + ORB.radius) {
          dead = true;
          events |= hitPlayer('orb');
          burst(o.x, o.y, '#ff5fd0', 10, 200);
          if (state.phase !== 'play') return events;
        }
      }
      if (dead) state.orbs.splice(i, 1);
    }

    // --- rams: an enemy that touches the kite hurts it and takes a wound ---
    for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
      const e = state.enemies[j];
      if (dist(e.x, e.y, p.x, p.y) < e.radius + p.radius - 2) {
        const before = state.lives;
        events |= hitPlayer(e.kind);
        e.hp -= 2;
        e.flash = 0.12;
        const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
        e.vx = ((e.x - p.x) / d) * 260;
        e.vy = ((e.y - p.y) / d) * 260;
        if (e.hp <= 0) killEnemy(e, j, p.dashT > 0);
        if (state.phase !== 'play') return events;
        if (state.lives !== before) break;
      }
    }

    // --- power-ups ---
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.t -= dt;
      if (u.t <= 0) {
        state.powerups.splice(i, 1);
        continue;
      }
      if (dist(u.x, u.y, p.x, p.y) < p.radius + POWERUP.radius) {
        if (u.kind === POWER_SHIELD) {
          p.shield = 1;
          floater(p.x, p.y - 30, 'SHIELD UP', '#6ea8ff');
        } else if (u.kind === POWER_RAPID) {
          p.rapidT = POWERUP.rapidSeconds;
          floater(p.x, p.y - 30, 'RAPID FIRE', '#7dff6a');
        } else {
          p.spreadT = POWERUP.spreadSeconds;
          floater(p.x, p.y - 30, 'SPREAD SHOT', '#ffd94d');
        }
        burst(u.x, u.y, '#eef1f5', 8, 160);
        state.powerups.splice(i, 1);
      }
    }

    // --- wave cleared: every hull down and the queue empty ---
    if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      state.waveActive = false;
      state.waveBreakT = WAVE.breakSeconds;
      state.score += WAVE.clearBonus * state.wave;
      floater(p.x, p.y - 40, `WAVE CLEAR +${WAVE.clearBonus * state.wave}`, '#ffd94d');
      events |= EVENT_WAVE;
    }

    return events;
  }

  function reset() {
    const keep = state.stars;
    const next = freshState();
    next.stars = keep;
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, next);
    startWave(1);
  }

  return { state, step, reset, startWave, spawnEnemy };
}
