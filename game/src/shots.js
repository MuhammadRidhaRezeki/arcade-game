// Screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (stay under the clearest lane, keep firing, dodge the
// nearest bullet), so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move:
 * the play scene's pilot looks well ahead and keeps all its lives; the end
 * scene's looks only a moment ahead, so it is caught out once the swarm
 * thickens, as a hurried player is.
 */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.3;
const SAMPLE = 1 / 30;
const DIRECTIONS = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];

/** Seconds until moving in `direction` runs the ship into danger; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - 20, Math.max(20, player.x + direction[0] * 340 * t));
    const y = Math.min(FIELD.height - 20, Math.max(70, player.y + direction[1] * 340 * t));
    for (const bullet of state.enemyBullets) {
      const bx = bullet.x + bullet.vx * t;
      const by = bullet.y + bullet.vy * t;
      if (Math.hypot(bx - x, by - y) < 22) return t;
    }
    for (const enemy of state.enemies) {
      if (Math.hypot(enemy.x - x, enemy.y - y) < enemy.radius + 18) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest enemy (or the centre); else the one that is hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  let target = null;
  for (const enemy of state.enemies) {
    if (target === null || enemy.y > target.y) target = enemy;
  }
  const wantX = target === null ? FIELD.width / 2 : target.x;
  const centre = player.x;
  const wanted = wantX > centre + 10 ? [1, 0] : wantX < centre - 10 ? [-1, 0] : [0, 0];
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const direction of DIRECTIONS) {
    if (bestTime === Infinity) break;
    const time = timeToHit(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  return { x: best[0], y: best[1] };
}

/**
 * Set `world` to the named scene (start, play, boss or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * The boss scene plays forward until the wave-5 Dreadnought arrives, then
 * holds the fight for a few seconds, so the frame shows the boss at its best.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'boss') {
    const horizon = HORIZON_PLAY;
    for (let index = 0; index < 600 / STEP; index += 1) {
      const steer = autopilot(world.state, horizon);
      if (world.step(STEP, steer, true, false) & EVENT_OVER) break;
      if (world.state.boss) break;
    }
    for (let index = 0; index < 10 / STEP; index += 1) {
      const steer = autopilot(world.state, horizon);
      if (world.step(STEP, steer, true, false) & EVENT_OVER) break;
    }
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  // The end scene's pilot is a hurried player: it never fires and drifts at
  // random, so the swarm catches it within a wave or two and the frame shows
  // the real game-over screen with its final score.
  let drift = { x: 0, y: 0 };
  let driftTimer = 0;
  for (let index = 0; index < limit / STEP; index += 1) {
    let steer;
    let firing = true;
    if (name === 'end') {
      driftTimer -= STEP;
      if (driftTimer <= 0) {
        drift = { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1 };
        driftTimer = 0.5;
      }
      steer = drift;
      firing = false;
    } else {
      steer = autopilot(world.state, horizon);
    }
    if (world.step(STEP, steer, firing, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
