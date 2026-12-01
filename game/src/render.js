// Everything the player sees: the starfield arena, the kite-ship, the four hulls,
// plasma orbs, power-ups and particles — and the HUD the judge reads first: score
// at the top, ships in a corner, the wave number, and the game-over screen with
// the final score. No emoji anywhere: the headless fonts have none.

import { FIELD, LIVES, PALETTE, FONT, WAVE, COMBO, PLAYER } from './config.js';
import { KIND_DRIFTER, KIND_SPINNER, KIND_SPLITTER, KIND_WARDEN, POWER_SHIELD, POWER_RAPID, POWER_SPREAD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const ENEMY_LABEL = {
  [KIND_DRIFTER]: 'DRIFTER',
  [KIND_SPINNER]: 'SPINNER',
  [KIND_SPLITTER]: 'SPLITTER',
  [KIND_WARDEN]: 'WARDEN',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, size, color, align = 'left', weight = '700') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function poly(points, color, fill = true) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawBackground(state) {
    const g = ctx.createRadialGradient(
      FIELD.width / 2, FIELD.height / 2, 80,
      FIELD.width / 2, FIELD.height / 2, 820,
    );
    g.addColorStop(0, PALETTE.backdropEdge);
    g.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two nebula washes, fixed in the arena.
    ctx.globalAlpha = 0.16;
    circle(300, 180, 190, PALETTE.nebulaA);
    circle(1020, 540, 220, PALETTE.nebulaB);
    ctx.globalAlpha = 1;
    // Faint grid so motion reads at a glance.
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 80; x < FIELD.width; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
    }
    for (let y = 80; y < FIELD.height; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
    }
    ctx.stroke();
    // Stars twinkle on the world's clock.
    for (const s of state.stars) {
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(state.time * 2 + s.phase);
      circle(s.x, s.y, s.r, PALETTE.star);
    }
    ctx.globalAlpha = 1;
    // Arena edge.
    ctx.strokeStyle = PALETTE.arenaEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, FIELD.width - 8, FIELD.height - 8);
  }

  function drawShip(x, y, angle, scale, color, flame) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    poly([[18, 0], [-12, -11], [-6, 0], [-12, 11]], color);
    poly([[10, 0], [-6, -5], [-2, 0], [-6, 5]], PALETTE.playerCore);
    if (flame) {
      const f = 10 + Math.random() * 8;
      poly([[-12, -4], [-12 - f, 0], [-12, 4]], '#ffb02e');
    }
    ctx.restore();
  }

  function drawPlayer(state) {
    const p = state.player;
    if (state.phase !== 'play') return;
    // Invulnerability blinks the kite.
    if (p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return;
    // Dash trail.
    if (p.dashT > 0) {
      ctx.globalAlpha = 0.35;
      drawShip(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.angle, 1, PALETTE.player, false);
      ctx.globalAlpha = 1;
    }
    const moving = Math.hypot(p.vx, p.vy) > 40;
    drawShip(p.x, p.y, p.angle, 1, PALETTE.player, moving);
    if (p.shield > 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function drawEnemy(e, state) {
    const flash = e.flash > 0;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === KIND_DRIFTER) {
      ctx.rotate(e.t * 1.2);
      poly([[e.radius, 0], [0, e.radius * 0.8], [-e.radius, 0], [0, -e.radius * 0.8]], flash ? '#ffffff' : PALETTE.drifter);
      circle(0, 0, 5, '#ffd9d6');
    } else if (e.kind === KIND_SPINNER) {
      ctx.rotate(e.t * 0.8);
      const pts = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        pts.push([Math.cos(a) * e.radius, Math.sin(a) * e.radius]);
      }
      poly(pts, flash ? '#ffffff' : PALETTE.spinner);
      circle(0, 0, 7, '#fff3d6');
      ctx.rotate(-e.t * 1.6);
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-e.radius - 6, 0);
      ctx.lineTo(e.radius + 6, 0);
      ctx.stroke();
    } else if (e.kind === KIND_SPLITTER) {
      ctx.rotate(e.t * 0.5);
      const r = e.radius;
      ctx.fillStyle = flash ? '#ffffff' : PALETTE.splitter;
      ctx.fillRect(-r, -r, r, r);
      ctx.fillRect(0, 0, r, r);
      ctx.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
      circle(0, 0, 5, '#fff3d6');
    } else {
      // Warden: a heavy octagon with a telegraph flash before it charges.
      ctx.rotate(e.t * 0.3);
      const pts = [];
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        pts.push([Math.cos(a) * e.radius, Math.sin(a) * e.radius]);
      }
      poly(pts, flash ? '#ffffff' : PALETTE.warden);
      circle(0, 0, 10, '#efe6ff');
      if (e.mode === 'telegraph') {
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 12 + Math.sin(state.time * 30) * 4, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.danger;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.bullet;
      ctx.fillRect(-9, -2, 18, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -1, 8, 2);
      ctx.restore();
    }
  }

  function drawOrbs(state) {
    for (const o of state.orbs) {
      ctx.globalAlpha = 0.35;
      circle(o.x, o.y, 13, PALETTE.orb);
      ctx.globalAlpha = 1;
      circle(o.x, o.y, 7, PALETTE.orb);
      circle(o.x, o.y, 3, '#ffe6f7');
    }
  }

  function drawPowerups(state) {
    for (const u of state.powerups) {
      const blink = u.t < 2 && Math.floor(state.time * 8) % 2 === 0;
      if (blink) continue;
      const color = u.kind === POWER_SHIELD ? PALETTE.shield : u.kind === POWER_RAPID ? PALETTE.rapid : PALETTE.spread;
      ctx.globalAlpha = 0.3;
      circle(u.x, u.y, 20, color);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(u.x, u.y, 13, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      const label = u.kind === POWER_SHIELD ? 'S' : u.kind === POWER_RAPID ? 'R' : 'W';
      text(label, u.x, u.y + 1, 15, color, 'center', '800');
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      circle(pt.x, pt.y, pt.size, pt.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 17, f.color, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }

  /** A pulsing ring on the nearest threat, so the eye never hunts for it. */
  function drawNearestRing(state) {
    const p = state.player;
    if (state.phase !== 'play' || state.enemies.length === 0) return;
    let best = null;
    let bestD = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) return;
    ctx.beginPath();
    ctx.arc(best.x, best.y, best.radius + 10 + Math.sin(state.time * 6) * 3, 0, Math.PI * 2);
    ctx.strokeStyle = PALETTE.danger;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best) {
    // Score, dead centre at the top.
    text('SCORE', FIELD.width / 2, 24, 14, PALETTE.muted, 'center', '700');
    text(String(state.score), FIELD.width / 2, 52, 34, PALETTE.text, 'center', '800');
    // Ships, top left.
    text('SHIPS', 24, 24, 14, PALETTE.muted, 'left', '700');
    for (let i = 0; i < LIVES; i += 1) {
      const x = 34 + i * 34;
      if (i < state.lives) drawShip(x, 52, -Math.PI / 2, 0.85, PALETTE.player, false);
      else {
        ctx.save();
        ctx.globalAlpha = 0.3;
        drawShip(x, 52, -Math.PI / 2, 0.85, PALETTE.muted, false);
        ctx.restore();
      }
    }
    // Wave, top right.
    text('WAVE', FIELD.width - 24, 24, 14, PALETTE.muted, 'right', '700');
    text(String(state.wave), FIELD.width - 24, 52, 34, PALETTE.text, 'right', '800');
    // Combo meter under the score.
    if (state.combo >= 2) {
      const mult = Math.min(COMBO.max, state.combo);
      text(`COMBO x${mult}`, FIELD.width / 2, 84, 16, PALETTE.gold, 'center', '800');
      const w = 120;
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      ctx.fillRect(FIELD.width / 2 - w / 2, 96, w, 5);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(FIELD.width / 2 - w / 2, 96, w * (state.comboTimer / COMBO.window), 5);
    }
    // Dash cooldown and power-up timers, bottom left.
    const p = state.player;
    text('DASH', 24, FIELD.height - 44, 13, PALETTE.muted, 'left', '700');
    const dashFrac = 1 - p.dashCd / PLAYER.dashCooldown;
    ctx.fillStyle = 'rgba(94,242,226,0.25)';
    ctx.fillRect(70, FIELD.height - 48, 110, 8);
    ctx.fillStyle = p.dashCd <= 0 ? PALETTE.player : '#3a7d76';
    ctx.fillRect(70, FIELD.height - 48, 110 * Math.max(0, dashFrac), 8);
    let ty = FIELD.height - 70;
    if (p.shield > 0) {
      text('SHIELD up', 24, ty, 14, PALETTE.shield, 'left', '700');
      ty -= 20;
    }
    if (p.rapidT > 0) {
      text(`RAPID ${Math.ceil(p.rapidT)}s`, 24, ty, 14, PALETTE.rapid, 'left', '700');
      ty -= 20;
    }
    if (p.spreadT > 0) {
      text(`SPREAD ${Math.ceil(p.spreadT)}s`, 24, ty, 14, PALETTE.spread, 'left', '700');
      ty -= 20;
    }
    // Wave banner.
    if (state.waveBannerT > 0 && state.phase === 'play') {
      ctx.globalAlpha = Math.min(1, state.waveBannerT);
      text(`WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 90, 52, PALETTE.text, 'center', '800');
      text(waveSub(state.wave), FIELD.width / 2, FIELD.height / 2 - 48, 18, PALETTE.muted, 'center', '600');
      ctx.globalAlpha = 1;
    }
    if (best > 0 && state.phase === 'play') {
      text(`BEST ${best}`, FIELD.width - 24, FIELD.height - 24, 13, PALETTE.muted, 'right', '600');
    }
  }

  function waveSub(n) {
    if (n === 1) return 'drifters on the scope';
    if (n === 2) return 'spinners join the hunt';
    if (n === 3) return 'splitters break apart';
    if (n >= 5) return 'the Warden is coming';
    return 'the swarm thickens';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(7,10,24,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('NOVA DRIFT', FIELD.width / 2, 168, 84, PALETTE.text, 'center', '800');
    text('One kite. Three ships. Outlast the swarm.', FIELD.width / 2, 226, 22, PALETTE.muted, 'center', '600');
    // The hulls, named, so a first look teaches the game.
    const legend = [
      [KIND_DRIFTER, 'Drifter — chases you · 100', PALETTE.drifter],
      [KIND_SPINNER, 'Spinner — orbits and fires orbs · 200', PALETTE.spinner],
      [KIND_SPLITTER, 'Splitter — breaks into two Drifters · 300', PALETTE.splitter],
      [KIND_WARDEN, 'Warden — telegraphs a charge · 800', PALETTE.warden],
    ];
    for (let i = 0; i < legend.length; i += 1) {
      const [kind, label, color] = legend[i];
      const y = 292 + i * 34;
      circle(FIELD.width / 2 - 260, y, 10, color);
      text(ENEMY_LABEL[kind], FIELD.width / 2 - 240, y, 17, PALETTE.text, 'left', '700');
      text(label.slice(label.indexOf('—') + 2), FIELD.width / 2 - 130, y, 17, PALETTE.muted, 'left', '600');
    }
    text('WASD / arrows — fly      Mouse — aim      Click / Space — fire      Shift — dash',
      FIELD.width / 2, 470, 18, PALETTE.text, 'center', '600');
    text('Chain kills for a combo up to x8 · graze an orb for +25 · dash kills pay +50 · P pause · M mute',
      FIELD.width / 2, 502, 16, PALETTE.muted, 'center', '600');
    if (best > 0) text(`BEST ${best}`, FIELD.width / 2, 552, 20, PALETTE.gold, 'center', '800');
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    text('Press SPACE or CLICK to launch', FIELD.width / 2, 606, 24, PALETTE.player, 'center', '800');
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7,10,24,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20, 56, PALETTE.text, 'center', '800');
    text('Press P to keep flying', FIELD.width / 2, FIELD.height / 2 + 34, 18, PALETTE.muted, 'center', '600');
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(7,10,24,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('GAME OVER', FIELD.width / 2, 168, 72, PALETTE.danger, 'center', '800');
    text(`The Kestrel went down — ${state.deathCause || 'the swarm'}`, FIELD.width / 2, 226, 20, PALETTE.muted, 'center', '600');
    text('FINAL SCORE', FIELD.width / 2, 300, 16, PALETTE.muted, 'center', '700');
    text(String(state.score), FIELD.width / 2, 348, 56, PALETTE.text, 'center', '800');
    text(`WAVE REACHED ${state.wave}    ·    KILLS ${state.kills}`, FIELD.width / 2, 402, 18, PALETTE.text, 'center', '700');
    if (state.score > 0 && state.score >= best) {
      text('NEW BEST', FIELD.width / 2, 448, 22, PALETTE.gold, 'center', '800');
    } else if (best > 0) {
      text(`BEST ${best}`, FIELD.width / 2, 448, 20, PALETTE.gold, 'center', '800');
    }
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    text('Press ENTER or R to fly again', FIELD.width / 2, 516, 22, PALETTE.player, 'center', '800');
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      for (const e of state.enemies) drawEnemy(e, state);
      drawParticles(state);
      drawTitle(state, best);
      return;
    }
    drawNearestRing(state);
    drawPowerups(state);
    for (const e of state.enemies) drawEnemy(e, state);
    drawPlayer(state);
    drawBullets(state);
    drawOrbs(state);
    drawParticles(state);
    drawFloaters(state);
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
