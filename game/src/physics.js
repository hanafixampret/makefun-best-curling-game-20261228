// Stone physics: ice drag, curl from rotation, sweeping, collisions,
// and the house rules that remove stones (hog line, back line, sides).
import { SHEET, STONE_R, PHYS, clamp } from "./config.js";

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, removed: false, thrown: false, trail: [],
  };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone one fixed step. `sweeping` is true while the brush
// works ahead of the delivered stone: less drag, straighter line, and a
// visible brush trail is recorded for the renderer.
export function stepStones(stones, delivered, sweeping, dt, events) {
  for (const s of stones) {
    if (s.removed || !s.moving) continue;
    const sp = speedOf(s);
    if (sp <= PHYS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s === delivered;
    const drag = swept ? PHYS.sweepFriction : PHYS.friction;
    // Curl: rotation bends the path sideways, more as the stone slows.
    const curlAccel = (swept ? PHYS.sweepCurl : PHYS.curl) * s.spin *
      clamp(140 / Math.max(sp, 40), 0.55, 1.9);
    const px = -s.vy / sp, py = s.vx / sp; // left-hand perpendicular
    s.vx += px * curlAccel * dt;
    s.vy += py * curlAccel * dt;
    const ns = Math.max(0, sp - drag * dt);
    const k = ns / sp;
    s.vx *= k; s.vy *= k;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (s === delivered && sp > 30) {
      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 260) s.trail.shift();
    }
    if (ns <= PHYS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  collide(stones, events);
  applyLineRules(stones, delivered, events);
}

// Equal-mass elastic collisions with a little energy loss: take-outs
// transfer almost all momentum, draws nudge stones aside.
function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn >= 0) continue;
      const impulse = -(1 + PHYS.restitution) * rvn / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > PHYS.stopSpeed;
      b.moving = speedOf(b) > PHYS.stopSpeed;
      // A struck stone picks up a whisper of the striker's rotation.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      events.push({ type: "hit", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(rvn) });
    }
  }
}

// Hog line: a delivered stone that stops short of it (touching nothing)
// is removed. Back line and side lines remove any stone fully out.
function applyLineRules(stones, delivered, events) {
  for (const s of stones) {
    if (s.removed) continue;
    const outSide = s.x < SHEET.left - STONE_R || s.x > SHEET.right + STONE_R;
    const outBack = s.y < SHEET.backY - STONE_R;
    if (outSide || outBack) {
      s.removed = true; s.moving = false;
      events.push({ type: "out", stone: s });
      continue;
    }
    if (s === delivered && !s.moving && s.thrown && s.y - STONE_R > SHEET.hogY) {
      const touched = stones.some(o => o !== s && !o.removed &&
        Math.hypot(o.x - s.x, o.y - s.y) < STONE_R * 2 + 2);
      if (!touched) {
        s.removed = true;
        events.push({ type: "hogged", stone: s });
      }
    }
  }
}

export function anyMoving(stones) {
  return stones.some(s => !s.removed && s.moving);
}

// Score an end: the team with the closest stone counts every stone of
// theirs nearer the button than the opponent's best. Only stones in or
// touching the house can count.
export function scoreEnd(stones) {
  const inHouse = stones.filter(s => !s.removed &&
    Math.hypot(s.x - SHEET.centerX, s.y - SHEET.teeY) <= SHEET.houseR + STONE_R);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const ranked = inHouse.map(s => ({
    s, d: Math.hypot(s.x - SHEET.centerX, s.y - SHEET.teeY),
  })).sort((a, b) => a.d - b.d);
  const winner = ranked[0].s.team;
  const bestOther = ranked.find(r => r.s.team !== winner);
  const limit = bestOther ? bestOther.d : Infinity;
  const counting = ranked.filter(r => r.s.team === winner && r.d < limit).map(r => r.s);
  return { team: winner, points: counting.length, counting };
}

// Simulate a throw on a copy of the sheet so aiming can show where the
// stone would come to rest, and the AI can judge a candidate shot.
export function simulate(stones, team, angle, speed, spin) {
  const ghost = stones.filter(s => !s.removed).map(s => ({ ...s, trail: [] }));
  const shot = makeStone(team, SHEET.centerX, SHEET.hackY);
  shot.vx = Math.sin(angle) * speed;
  shot.vy = -Math.cos(angle) * speed;
  shot.spin = spin; shot.moving = true; shot.thrown = true;
  ghost.push(shot);
  const events = [];
  for (let t = 0; t < 14 && anyMoving(ghost); t += 1 / 60) {
    stepStones(ghost, shot, false, 1 / 60, events);
  }
  return { stones: ghost, shot, events };
}
