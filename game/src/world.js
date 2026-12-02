// The world: the interceptor, the swarm, the waves, the boss, the drops
// and every collision. It knows nothing about the canvas: it advances in
// fixed steps and reports events, and the renderer paints its state.

import { COMBO, ENEMY, FIELD, PLAYER, POWERUP, STEP, WAVE } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE_CLEAR = 4;
export const EVENT_BOSS = 8;
export const EVENT_POWERUP = 16;

const KIND_BULLET = 'bullet';
const KIND_ENEMY_BULLET = 'enemyBullet';

/** Enemy kinds in rough order of menace, for building wave rosters. */
const ROSTER = ['drone', 'drone', 'weaver', 'drone', 'charger', 'weaver', 'gunship'];

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      score: 0,
      wave: 1,
      lives: PLAYER.startLives,
      bombs: POWERUP.bombStart,
      combo: 0,
      multiplier: 1,
      comboTimer: 0,
      player: {
        x: FIELD.width / 2, y: FIELD.height - 90,
        radius: PLAYER.radius,
        fireTimer: 0, invulnerable: 0,
        spreadUntil: 0, rapidUntil: 0, shieldHits: 0,
      },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      powerups: [],
      particles: [],
      popups: [],
      stars: makeStars(),
      spawnQueue: [],
      spawnTimer: 0,
      waveActive: false,
      boss: null,
      shake: 0,
      flash: 0,
      over: false,
    };
  }

  function makeStars() {
    const stars = [];
    for (let i = 0; i < 110; i += 1) {
      stars.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        speed: random.range(18, 90),
        size: random.range(0.6, 2.2),
        twinkle: random.range(0, Math.PI * 2),
      });
    }
    return stars;
  }

  function addPopup(x, y, text, colour) {
    state.popups.push({ x, y, text, colour, life: 0.9, max: 0.9 });
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: random.range(0.3, 0.8), max: 0.8, size: random.range(1.5, 3.5), colour,
      });
    }
  }

  /** The roster for wave `n`: more ships, faster spawns, a boss each fifth. */
  function buildWave(n) {
    const count = WAVE.baseCount + (n - 1) * WAVE.perWave;
    const queue = [];
    for (let i = 0; i < count; i += 1) queue.push(ROSTER[random.int(0, ROSTER.length - 1)]);
    if (n % WAVE.bossEvery === 0) queue.push('boss');
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildWave(n);
    state.spawnTimer = 0.6;
    state.waveActive = true;
  }

  function spawnEnemy(kind) {
    const def = ENEMY[kind];
    const x = kind === 'boss'
      ? FIELD.width / 2
      : random.range(40, FIELD.width - 40);
    const enemy = {
      kind, hp: def.hp, maxHp: def.hp, score: def.score,
      x, y: kind === 'boss' ? -70 : -30,
      radius: def.radius, speed: def.speed,
      fireTimer: random.range(1, def.fireInterval || 1),
      phase: random.range(0, Math.PI * 2),
      baseX: x, entered: false, diveVx: 0,
    };
    if (kind === 'boss') state.boss = enemy;
    state.enemies.push(enemy);
    return enemy;
  }

  function dropPowerup(x, y, forceKind) {
    const kinds = ['spread', 'rapid', 'shield', 'bomb', 'life'];
    const kind = forceKind ?? random.pick(kinds);
    state.powerups.push({ kind, x, y, radius: POWERUP.radius, vy: POWERUP.fallSpeed });
  }

  function awardScore(base, x, y) {
    const gained = base * state.multiplier;
    state.score += gained;
    addPopup(x, y, `+${gained}`, '#ffe14d');
  }

  function raiseCombo() {
    state.combo += 1;
    state.comboTimer = COMBO.windowSeconds;
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / 5));
  }

  function killEnemy(enemy, index) {
    const def = ENEMY[enemy.kind];
    burst(enemy.x, enemy.y, defColour(enemy.kind), enemy.kind === 'boss' ? 90 : 22, enemy.kind === 'boss' ? 320 : 220);
    awardScore(enemy.score, enemy.x, enemy.y);
    raiseCombo();
    if (random.chance(def.dropChance)) dropPowerup(enemy.x, enemy.y);
    if (enemy.kind === 'boss') {
      state.boss = null;
      state.shake = 14;
      state.flash = 0.5;
      dropPowerup(enemy.x - 40, enemy.y, 'life');
      dropPowerup(enemy.x + 40, enemy.y, 'bomb');
    }
    state.enemies.splice(index, 1);
  }

  function defColour(kind) {
    return { drone: '#ff5d7a', weaver: '#ffb02e', charger: '#c86bff', gunship: '#ff3d81', boss: '#ff2e63' }[kind];
  }

  function damagePlayer() {
    const player = state.player;
    if (player.invulnerable > 0 || state.over) return 0;
    if (player.shieldHits > 0) {
      player.shieldHits -= 1;
      player.invulnerable = 1.0;
      burst(player.x, player.y, '#7dff9e', 18, 180);
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    player.spreadUntil = 0;
    player.rapidUntil = 0;
    burst(player.x, player.y, '#37f6ff', 40, 300);
    state.shake = 12;
    state.flash = 0.35;
    player.invulnerable = PLAYER.invulnerableSeconds;
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function playerShoot() {
    const player = state.player;
    const spread = state.time < player.spreadUntil;
    const interval = (state.time < player.rapidUntil ? PLAYER.fireInterval * 0.55 : PLAYER.fireInterval);
    player.fireTimer -= STEP;
    if (player.fireTimer > 0) return;
    player.fireTimer = interval;
    const shots = spread ? [-0.22, 0, 0.22] : [0];
    for (const angle of shots) {
      state.bullets.push({
        kind: KIND_BULLET, x: player.x, y: player.y - 18,
        vx: Math.sin(angle) * PLAYER.bulletSpeed, vy: -Math.cos(angle) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
      });
    }
  }

  function enemyShoot(enemy) {
    const def = ENEMY[enemy.kind];
    if (def.fireInterval <= 0) return;
    enemy.fireTimer -= STEP;
    if (enemy.fireTimer > 0) return;
    enemy.fireTimer = def.fireInterval * random.range(0.85, 1.2);
    const dx = state.player.x - enemy.x;
    const dy = state.player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = 230;
    const shots = enemy.kind === 'gunship' ? [-0.25, 0, 0.25] : enemy.kind === 'boss' ? [-0.35, -0.12, 0, 0.12, 0.35] : [0];
    for (const angle of shots) {
      const base = Math.atan2(dy, dx) + angle;
      state.enemyBullets.push({
        kind: KIND_ENEMY_BULLET, x: enemy.x, y: enemy.y + enemy.radius * 0.6,
        vx: Math.cos(base) * speed, vy: Math.sin(base) * speed,
        radius: 5,
      });
    }
  }

  function updateEnemy(enemy, dt) {
    const player = state.player;
    if (enemy.kind === 'drone') {
      enemy.y += enemy.speed * dt;
      enemy.x += Math.sin(state.time * 1.5 + enemy.phase) * 22 * dt;
    } else if (enemy.kind === 'weaver') {
      enemy.y += enemy.speed * dt;
      enemy.x = enemy.baseX + Math.sin(state.time * 2.4 + enemy.phase) * 110;
    } else if (enemy.kind === 'charger') {
      if (!enemy.entered && enemy.y > 120) {
        enemy.entered = true;
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const dist = Math.hypot(dx, dy) || 1;
        enemy.diveVx = (dx / dist) * enemy.speed;
        enemy.diveVy = (dy / dist) * enemy.speed;
      }
      if (enemy.entered) {
        enemy.x += enemy.diveVx * dt;
        enemy.y += (enemy.diveVy || enemy.speed) * dt;
      } else {
        enemy.y += enemy.speed * dt;
      }
    } else if (enemy.kind === 'gunship') {
      enemy.y += enemy.speed * dt;
      if (enemy.y > 130) enemy.y = 130;
      enemy.x += Math.sin(state.time * 0.9 + enemy.phase) * 40 * dt;
    } else if (enemy.kind === 'boss') {
      if (enemy.y < 110) enemy.y += enemy.speed * dt;
      else {
        enemy.x = FIELD.width / 2 + Math.sin(state.time * 0.7) * 280;
        enemy.y = 110 + Math.sin(state.time * 1.3) * 18;
      }
    }
    if (enemy.kind !== 'boss') enemyShoot(enemy);
    else enemyShoot(enemy);
  }

  function applyPowerup(kind) {
    const player = state.player;
    if (kind === 'spread') { player.spreadUntil = state.time + POWERUP.spreadSeconds; addPopup(player.x, player.y - 30, 'SPREAD SHOT!', '#37f6ff'); }
    else if (kind === 'rapid') { player.rapidUntil = state.time + POWERUP.rapidSeconds; addPopup(player.x, player.y - 30, 'RAPID FIRE!', '#ffe14d'); }
    else if (kind === 'shield') { player.shieldHits = POWERUP.shieldHits; addPopup(player.x, player.y - 30, 'SHIELD UP!', '#7dff9e'); }
    else if (kind === 'bomb') { state.bombs = Math.min(POWERUP.bombMax, state.bombs + 1); addPopup(player.x, player.y - 30, '+1 BOMB', '#ff9f43'); }
    else if (kind === 'life') { state.lives = Math.min(PLAYER.maxLives, state.lives + 1); addPopup(player.x, player.y - 30, '+1 LIFE!', '#ff7ad9'); }
  }

  /** Detonate a bomb: clears enemy fire and wounds everything on screen. */
  function useBomb() {
    const player = state.player;
    if (state.bombs <= 0 || state.over) return false;
    state.bombs -= 1;
    state.enemyBullets.length = 0;
    state.flash = 0.7;
    state.shake = 16;
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.hp -= 12;
      if (enemy.hp <= 0) killEnemy(enemy, i);
      else burst(enemy.x, enemy.y, '#ffffff', 8, 160);
    }
    return true;
  }

  function collideCircles(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const r = a.radius + b.radius;
    return dx * dx + dy * dy < r * r;
  }

  function step(dt, steer, firing, demo) {
    let events = 0;
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 30);
    state.flash = Math.max(0, state.flash - dt * 1.8);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.multiplier = 1; }
    }

    for (const star of state.stars) {
      star.y += star.speed * dt;
      if (star.y > FIELD.height) { star.y = -2; star.x = random.range(0, FIELD.width); }
    }

    if (demo) {
      // Title screen: the swarm drifts by behind the menu, nobody shoots.
      if (state.enemies.length < 6 && random.chance(dt * 0.8)) spawnEnemy(random.pick(['drone', 'weaver']));
      for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = state.enemies[i];
        enemy.y += enemy.speed * 0.5 * dt;
        if (enemy.y > FIELD.height + 40) state.enemies.splice(i, 1);
      }
      return events;
    }

    const player = state.player;
    if (!state.over) {
      player.x = Math.min(FIELD.width - 20, Math.max(20, player.x + steer.x * PLAYER.speed * dt));
      player.y = Math.min(FIELD.height - 20, Math.max(70, player.y + steer.y * PLAYER.speed * dt));
      player.invulnerable = Math.max(0, player.invulnerable - dt);
      if (firing) playerShoot();
    }

    if (state.waveActive) {
      if (state.spawnQueue.length > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          const kind = state.spawnQueue.shift();
          spawnEnemy(kind);
          if (kind === 'boss') events |= EVENT_BOSS;
          const interval = Math.max(WAVE.intervalFloor, WAVE.spawnInterval - state.wave * 0.05);
          state.spawnTimer = interval * random.range(0.7, 1.3);
        }
      } else if (state.enemies.length === 0) {
        state.waveActive = false;
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        addPopup(FIELD.width / 2, FIELD.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${bonus}`, '#ffe14d');
        events |= EVENT_WAVE_CLEAR;
        startWave(state.wave + 1);
      }
    }

    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      updateEnemy(enemy, dt);
      if (enemy.y > FIELD.height + 60 || enemy.x < -80 || enemy.x > FIELD.width + 80) {
        if (enemy.kind === 'boss') state.boss = null;
        state.enemies.splice(i, 1);
      }
    }

    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { state.bullets.splice(i, 1); continue; }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const enemy = state.enemies[j];
        if (collideCircles(b, enemy)) {
          state.bullets.splice(i, 1);
          enemy.hp -= 1;
          burst(b.x, b.y, '#8ef7ff', 4, 120);
          if (enemy.hp <= 0) killEnemy(enemy, j);
          break;
        }
      }
    }

    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > FIELD.height + 20 || b.x < -20 || b.x > FIELD.width + 20) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      if (!state.over && player.invulnerable <= 0 && collideCircles(b, player)) {
        state.enemyBullets.splice(i, 1);
        events |= damagePlayer();
      }
    }

    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      if (!state.over && player.invulnerable <= 0 && collideCircles(enemy, player)) {
        enemy.hp -= 2;
        if (enemy.hp <= 0) killEnemy(enemy, i);
        else burst(enemy.x, enemy.y, defColour(enemy.kind), 14, 180);
        events |= damagePlayer();
      }
    }

    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const p = state.powerups[i];
      p.y += p.vy * dt;
      if (p.y > FIELD.height + 20) { state.powerups.splice(i, 1); continue; }
      if (!state.over && collideCircles(p, player)) {
        state.powerups.splice(i, 1);
        applyPowerup(p.kind);
        events |= EVENT_POWERUP;
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const p = state.popups[i];
      p.y -= 34 * dt;
      p.life -= dt;
      if (p.life <= 0) state.popups.splice(i, 1);
    }

    return events;
  }

  return {
    state,
    /** Fresh run: score, lives, wave 1 and a clean sky. */
    reset() {
      const kept = state.stars;
      const fresh = freshState();
      fresh.stars = kept;
      Object.assign(state, fresh);
      startWave(1);
    },
    step,
    useBomb,
  };
}
