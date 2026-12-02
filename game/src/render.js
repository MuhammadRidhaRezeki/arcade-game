// The renderer: one canvas, one painter. It fits the 960x720 field into
// whatever window it is given, draws the starfield, the ships, the shots
// and the HUD, and paints the title, pause and game-over screens.

import { FIELD, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const POWER_COLOURS = {
  spread: PALETTE.powerSpread,
  rapid: PALETTE.powerRapid,
  shield: PALETTE.powerShield,
  life: PALETTE.powerLife,
  bomb: PALETTE.powerBomb,
};

const POWER_LETTERS = { spread: 'S', rapid: 'R', shield: 'H', life: '1', bomb: 'B' };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function nebula(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#0a0d24');
    grad.addColorStop(0.55, '#05060f');
    grad.addColorStop(1, '#12081f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two slow nebula blobs, drawn as soft radial glows.
    for (const [x, y, r, colour] of [
      [FIELD.width * 0.22, 150 + Math.sin(time * 0.11) * 20, 260, 'rgba(56, 89, 255, 0.10)'],
      [FIELD.width * 0.8, 480 + Math.cos(time * 0.09) * 24, 300, 'rgba(255, 46, 99, 0.08)'],
    ]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  function drawStars(state) {
    for (const star of state.stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.4 + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(star.x, star.y, star.size, star.size * 2.4);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayerShip(state) {
    const player = state.player;
    if (state.over) return;
    if (player.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) return; // blink while invulnerable
    const { x, y } = player;
    ctx.save();
    ctx.translate(x, y);
    // Engine flame.
    const flame = 10 + Math.sin(state.time * 30) * 4;
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept dart in cyan with a white core.
    ctx.shadowColor = PALETTE.player;
    ctx.shadowBlur = 14;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 7);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.closePath();
    ctx.fill();
    // Shield ring while shielded.
    if (player.shieldHits > 0) {
      ctx.strokeStyle = 'rgba(125, 255, 158, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemy(enemy, time) {
    const colour = {
      drone: PALETTE.drone, weaver: PALETTE.weaver, charger: PALETTE.charger,
      gunship: PALETTE.gunship, boss: PALETTE.boss,
    }[enemy.kind];
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.shadowColor = colour;
    ctx.shadowBlur = 12;
    ctx.fillStyle = colour;
    if (enemy.kind === 'drone') {
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(14, -8);
      ctx.lineTo(0, -14);
      ctx.lineTo(-14, -8);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'weaver') {
      const w = Math.sin(time * 6 + enemy.phase) * 4;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(15 + w, -10);
      ctx.lineTo(0, -4);
      ctx.lineTo(-15 - w, -10);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.fillRect(-2, -8, 4, 10);
    } else if (enemy.kind === 'charger') {
      ctx.rotate(Math.PI);
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(11, 12);
      ctx.lineTo(-11, 12);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'gunship') {
      ctx.fillRect(-26, -12, 52, 24);
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-34, 4);
      ctx.lineTo(-26, 12);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(26, -12);
      ctx.lineTo(34, 4);
      ctx.lineTo(26, 12);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a0b12';
      ctx.fillRect(-18, -5, 36, 10);
      ctx.fillStyle = '#fff';
      ctx.fillRect(-3, -3, 6, 6);
      // Hull pips show remaining armour.
      ctx.fillStyle = PALETTE.gold;
      for (let i = 0; i < enemy.hp; i += 1) ctx.fillRect(-20 + i * 6, 16, 4, 3);
    } else {
      // The Dreadnought: a wide hull, twin prongs and a glowing core.
      ctx.beginPath();
      ctx.moveTo(-52, -20);
      ctx.lineTo(52, -20);
      ctx.lineTo(40, 26);
      ctx.lineTo(18, 18);
      ctx.lineTo(0, 34);
      ctx.lineTo(-18, 18);
      ctx.lineTo(-40, 26);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1a0b12';
      ctx.fillRect(-44, -12, 88, 10);
      const pulse = 0.6 + 0.4 * Math.sin(time * 5);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      ctx.save();
      ctx.shadowColor = PALETTE.bullet;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = PALETTE.bullet;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
    for (const b of state.enemyBullets) {
      ctx.save();
      ctx.shadowColor = PALETTE.enemyBullet;
      ctx.shadowBlur = 10;
      ctx.fillStyle = PALETTE.enemyBullet;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPowerups(state) {
    for (const p of state.powerups) {
      const colour = POWER_COLOURS[p.kind];
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(state.time * 3 + p.x) * 2);
      ctx.shadowColor = colour;
      ctx.shadowBlur = 12;
      ctx.fillStyle = 'rgba(5, 6, 15, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = colour;
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(POWER_LETTERS[p.kind], 0, 1);
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of state.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = p.colour;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  /** The HUD: score across the top, lives top-left, wave top-right. */
  function drawHud(state, best) {
    const player = state.player;
    ctx.textBaseline = 'top';
    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('SCORE', FIELD.width / 2, 10);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 26px monospace';
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 24);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 54);
    // Lives, top-left, as little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('LIVES', 16, 10);
    for (let i = 0; i < state.lives; i += 1) {
      const x = 26 + i * 26;
      const y = 34;
      ctx.fillStyle = PALETTE.player;
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 8, y + 7);
      ctx.lineTo(x - 8, y + 7);
      ctx.closePath();
      ctx.fill();
    }
    if (player.shieldHits > 0) {
      ctx.fillStyle = PALETTE.powerShield;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`SHIELD x${player.shieldHits}`, 16, 52);
    }
    // Wave, top-right, with bombs and combo beneath.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('WAVE', FIELD.width - 16, 10);
    ctx.fillStyle = PALETTE.hud;
    ctx.font = 'bold 26px monospace';
    ctx.fillText(String(state.wave), FIELD.width - 16, 24);
    ctx.fillStyle = PALETTE.powerBomb;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`BOMBS ${state.bombs}  [X]`, FIELD.width - 16, 54);
    if (state.multiplier > 1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 15px monospace';
      ctx.fillText(`COMBO x${state.multiplier}`, FIELD.width - 16, 74);
    }
    // Boss health bar, under the score.
    if (state.boss) {
      const boss = state.boss;
      const w = 420;
      const x = (FIELD.width - w) / 2;
      const y = 76;
      ctx.fillStyle = 'rgba(255, 46, 99, 0.25)';
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = PALETTE.boss;
      ctx.fillRect(x, y, (w * Math.max(0, boss.hp)) / boss.maxHp, 10);
      ctx.fillStyle = PALETTE.hud;
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('DREADNOUGHT', FIELD.width / 2, y + 14);
    }
  }

  function centreText(lines, y) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const line of lines) {
      ctx.fillStyle = line.colour;
      ctx.font = line.font;
      ctx.fillText(line.text, FIELD.width / 2, y);
      y += line.gap;
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5, 6, 15, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centreText([
      { text: 'NEON STORM', colour: PALETTE.player, font: 'bold 72px monospace', gap: 84 },
      { text: 'A R C A D E   S P A C E   S H O O T E R', colour: PALETTE.gold, font: 'bold 17px monospace', gap: 44 },
      { text: 'Blast the swarm. Chain kills for combos. Survive the waves.', colour: PALETTE.hud, font: '16px monospace', gap: 34 },
      { text: 'ARROWS / WASD — fly      SPACE — fire      X — bomb', colour: PALETTE.hudDim, font: '15px monospace', gap: 26 },
      { text: 'P — pause      M — mute      Mouse also flies and fires', colour: PALETTE.hudDim, font: '15px monospace', gap: 52 },
      { text: 'PRESS ENTER OR CLICK TO LAUNCH', colour: '#ffffff', font: 'bold 20px monospace', gap: 40 },
      { text: best > 0 ? `BEST SCORE  ${best}` : 'NO PILOT HAS FLOWN YET — SET THE FIRST SCORE', colour: PALETTE.gold, font: 'bold 16px monospace', gap: 0 },
    ], 190);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(5, 6, 15, 0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    centreText([
      { text: 'PAUSED', colour: PALETTE.hud, font: 'bold 48px monospace', gap: 52 },
      { text: 'Press P or Enter to keep flying', colour: PALETTE.hudDim, font: '16px monospace', gap: 0 },
    ], 320);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const isBest = state.score >= best && state.score > 0;
    centreText([
      { text: 'GAME OVER', colour: PALETTE.boss, font: 'bold 64px monospace', gap: 78 },
      { text: isBest ? '★ NEW BEST SCORE ★' : `BEST  ${best}`, colour: PALETTE.gold, font: 'bold 18px monospace', gap: 46 },
      { text: `FINAL SCORE  ${state.score}`, colour: '#ffffff', font: 'bold 30px monospace', gap: 42 },
      { text: `WAVES CLEARED  ${Math.max(0, state.wave - 1)}`, colour: PALETTE.hud, font: '16px monospace', gap: 40 },
      { text: 'PRESS ENTER TO FLY AGAIN', colour: PALETTE.hudDim, font: 'bold 18px monospace', gap: 0 },
    ], 220);
  }

  return {
    draw(state, screen, best) {
      const scale = fit();
      ctx.save();
      if (state.shake > 0) {
        const s = state.shake * scale * 0.4;
        ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      }
      // Keep every glow inside the field: without this the nebula blobs
      // bleed into the letterbox bars around the play area.
      ctx.beginPath();
      ctx.rect(0, 0, FIELD.width, FIELD.height);
      ctx.clip();
      nebula(state.time);
      drawStars(state);
      for (const enemy of state.enemies) drawEnemy(enemy, state.time);
      drawPowerups(state);
      drawBullets(state);
      drawParticles(state);
      drawPopups(state);
      if (screen !== SCREEN_TITLE) drawPlayerShip(state);
      drawHud(state, best);
      if (state.flash > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${state.flash * 0.5})`;
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      ctx.restore();
    },
  };
}
