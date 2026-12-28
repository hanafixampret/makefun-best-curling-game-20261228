// Lantern Ice Curling Club — match flow: six ends, eight stones a side,
// hammer to the team that did not score, Frost skipped by the AI.
// You aim with the mouse (or arrows), throw on release, then sweep.
import { SHEET, TEAMS, ENDS, STONES_PER_END, clamp, speedForDistance } from "./config.js";
import { makeStone, stepStones, anyMoving, scoreEnd, speedOf } from "./physics.js";
import { chooseShot } from "./ai.js";
import { drawScene } from "./render.js";
import * as sfx from "./audio.js";

const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");

const g = {
  phase: "title", // title | aim | sliding | endDone | matchEnd
  stones: [], delivered: null, counting: [],
  end: 1, hammer: 0, turn: 0,
  score: [0, 0], endScores: [],
  stonesLeft: [STONES_PER_END, STONES_PER_END],
  aim: { angle: 0, speed: speedForDistance(SHEET.hackY - SHEET.teeY), spin: 0.85 },
  dragging: false, sweeping: false, paused: false,
  call: "", message: "Welcome to the club. Ember has the hammer first.",
  banner: "", bannerSub: "", bannerUntil: 0,
  aiTimer: 0, settleTimer: 0, time: 0,
};

function banner(text, sub, seconds = 2.4) {
  g.banner = text; g.bannerSub = sub || "";
  g.bannerUntil = g.time + seconds;
}

function newMatch() {
  g.score = [0, 0]; g.endScores = []; g.end = 1; g.hammer = 0;
  startEnd();
  banner("End 1", "Ember has the hammer — last stone");
}

function startEnd() {
  g.stones = []; g.delivered = null; g.counting = [];
  g.stonesLeft = [STONES_PER_END, STONES_PER_END];
  g.turn = 1 - g.hammer; // hammer team throws last
  g.phase = "aim";
  g.aiTimer = 0.9;
  g.call = g.turn === 0 ? "Your stone, skip." : "Frost to throw…";
  g.message = `End ${g.end}. ${TEAMS[g.hammer].name} holds the hammer. ` +
    (g.turn === 0 ? "Drag on the ice to aim, release to throw." : "Watch Frost's line.");
  resetAim();
}

function resetAim() {
  g.aim.angle = -g.aim.spin * 0.115;
  g.aim.speed = speedForDistance(SHEET.hackY - SHEET.teeY);
}

function throwStone(team, angle, speed, spin, call) {
  const s = makeStone(team, SHEET.centerX, SHEET.hackY);
  s.vx = Math.sin(angle) * speed;
  s.vy = -Math.cos(angle) * speed;
  s.spin = spin; s.moving = true; s.thrown = true;
  g.stones.push(s);
  g.delivered = s;
  g.stonesLeft[team]--;
  g.phase = "sliding";
  g.settleTimer = 0;
  g.call = call || (team === 0 ? "Away it goes — sweep!" : "Frost delivers…");
  g.message = team === 0
    ? "Hold mouse or SPACE to sweep: straighter and farther."
    : "Frost's sweepers are ready on the brush.";
  sfx.release();
  sfx.startRumble();
}

function finishStone() {
  sfx.stopRumble();
  const res = scoreEnd(g.stones);
  g.counting = res.counting;
  const thrown = g.stonesLeft[0] + g.stonesLeft[1];
  if (g.delivered && g.delivered.removed) {
    g.message = "That one is gone — hogged or through the house.";
  } else if (res.team === -1) {
    g.message = "Nothing counting yet. The house is open.";
  } else {
    g.message = `${TEAMS[res.team].name} sits ${res.points} ` +
      (res.points === 1 ? "point" : "points") + " with the shot stone.";
  }
  if (thrown === 0) return finishEnd(res);
  g.turn = 1 - g.turn;
  g.phase = "aim";
  g.aiTimer = 1.0;
  g.call = g.turn === 0 ? "Your stone, skip." : "Frost to throw…";
  if (g.turn === 0) resetAim();
}

function finishEnd(res) {
  const row = [0, 0];
  if (res.team !== -1) row[res.team] = res.points;
  g.endScores[g.end - 1] = row;
  g.score[0] += row[0]; g.score[1] += row[1];
  const blank = res.team === -1;
  if (!blank) g.hammer = 1 - res.team; // blank end: hammer stays
  sfx.scoreChime(res.team === 0);
  banner(
    blank ? `End ${g.end} blanked` :
      `${TEAMS[res.team].name} scores ${res.points}`,
    `Ember ${g.score[0]} — ${g.score[1]} Frost` +
      (blank ? " · hammer retained" : ` · hammer to ${TEAMS[g.hammer].name}`),
    3.2);
  g.phase = "endDone";
  g.settleTimer = 3.2;
}

function nextAfterEnd() {
  if (g.end >= ENDS) {
    g.phase = "matchEnd";
    g.call = "Match complete.";
    g.message = `Final: Ember ${g.score[0]} — ${g.score[1]} Frost.`;
    return;
  }
  g.end++;
  startEnd();
  banner(`End ${g.end}`, `${TEAMS[g.hammer].name} has the hammer`);
}

// ---- input -------------------------------------------------------------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * canvas.width / r.width,
    y: (e.clientY - r.top) * canvas.height / r.height,
  };
}

canvas.addEventListener("pointerdown", e => {
  const p = toGame(e);
  if (g.phase === "title") { newMatch(); return; }
  if (g.phase === "matchEnd") { newMatch(); return; }
  if (g.phase === "aim" && g.turn === 0 && !g.paused) {
    g.dragging = true;
    aimAt(p);
    canvas.setPointerCapture(e.pointerId);
  } else if (g.phase === "sliding") {
    g.sweeping = true;
  }
});
canvas.addEventListener("pointermove", e => {
  if (g.dragging) aimAt(toGame(e));
});
canvas.addEventListener("pointerup", () => {
  if (g.dragging && g.phase === "aim" && g.turn === 0) {
    g.dragging = false;
    throwStone(0, g.aim.angle, g.aim.speed, g.aim.spin,
      g.aim.speed > 380 ? "Take-out weight!" : "Draw weight — sweep it home.");
  }
  g.sweeping = false;
});

// Dragging sets both line and weight: pull toward where the stone
// should stop; farther up the sheet means more weight.
function aimAt(p) {
  const dx = p.x - SHEET.centerX;
  const dy = SHEET.hackY - clamp(p.y, SHEET.top, SHEET.hackY - 40);
  g.aim.angle = clamp(Math.atan2(dx, dy) - g.aim.spin * 0.115, -0.32, 0.32);
  g.aim.speed = clamp(speedForDistance(Math.hypot(dx, dy)) * 1.02, 150, 470);
}

const keys = new Set();
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === " ") e.preventDefault();
  if (g.phase === "title" && (k === " " || k === "enter")) { newMatch(); return; }
  if (k === "p") g.paused = !g.paused;
  if (k === "m") sfx.setMuted(!sfx.isMuted());
  if (k === "r") { newMatch(); return; }
  if (g.phase === "aim" && g.turn === 0 && !g.paused) {
    if (k === "a") { g.aim.spin = -0.85; resetAimLine(); }
    if (k === "d") { g.aim.spin = 0.85; resetAimLine(); }
    if (k === "arrowleft") g.aim.angle = clamp(g.aim.angle - 0.006, -0.32, 0.32);
    if (k === "arrowright") g.aim.angle = clamp(g.aim.angle + 0.006, -0.32, 0.32);
    if (k === "arrowup") g.aim.speed = clamp(g.aim.speed + 6, 150, 470);
    if (k === "arrowdown") g.aim.speed = clamp(g.aim.speed - 6, 150, 470);
    if (k === "enter") throwStone(0, g.aim.angle, g.aim.speed, g.aim.spin);
  }
});
addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
function resetAimLine() { g.aim.angle = -g.aim.spin * 0.115; }

// ---- loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (g.paused) { drawScene(ctx, g, g.time); return; }
  g.time += dt;

  if (g.phase === "aim" && g.turn === 1) {
    g.aiTimer -= dt;
    if (g.aiTimer <= 0) {
      const shot = chooseShot(g.stones, 1, g.stonesLeft[1], g.hammer === 1, Math.random);
      throwStone(1, shot.angle, shot.speed, shot.spin, `Frost calls: ${shot.call}`);
    }
  }

  if (g.phase === "sliding") {
    const sweeping = g.sweeping || keys.has(" ");
    g.sweeping = sweeping;
    // Frost sweeps its own stone when it looks light.
    const aiSweep = g.delivered && g.delivered.team === 1 &&
      speedOf(g.delivered) < 150 && g.delivered.y > SHEET.teeY;
    const events = [];
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      stepStones(g.stones, g.delivered, sweeping || aiSweep, dt / steps, events);
    }
    for (const ev of events) if (ev.type === "hit") sfx.clack(ev.power);
    if (g.delivered) sfx.rumbleLevel(speedOf(g.delivered), sweeping || aiSweep);
    if (!anyMoving(g.stones)) {
      g.settleTimer += dt;
      if (g.settleTimer > 0.55) finishStone();
    }
  }

  if (g.phase === "endDone") {
    g.settleTimer -= dt;
    if (g.settleTimer <= 0) nextAfterEnd();
  }

  drawScene(ctx, g, g.time);
}
requestAnimationFrame(frame);

// ---- screenshot staging (?shot=1..4) -----------------------------------
// Real game states, posed so the cover shows a complete curling game:
// house, both teams' stones, a brush trail, end, hammer and score.
function pose(shot) {
  newMatch();
  g.banner = ""; g.bannerUntil = 0;
  g.end = 4; g.hammer = 0; g.score = [3, 2];
  g.endScores = [[0, 1], [2, 0], [1, 1]];
  const put = (team, x, y) => {
    const s = makeStone(team, x, y);
    s.thrown = true; g.stones.push(s); return s;
  };
  put(1, SHEET.centerX - 8, SHEET.teeY + 16);          // Frost shot stone
  put(0, SHEET.centerX + 44, SHEET.teeY - 30);
  put(0, SHEET.centerX - 72, SHEET.teeY + 52);
  put(1, SHEET.centerX + 88, SHEET.teeY + 66);
  put(0, SHEET.centerX - 14, SHEET.teeY + 196);        // centre guard
  put(1, SHEET.centerX + 58, SHEET.teeY + 238);
  g.stonesLeft = [3, 3];
  g.counting = scoreEnd(g.stones).counting;
  g.turn = 0; g.phase = "aim";
  g.call = "Your stone, skip.";
  g.message = "Frost sits one. Draw behind the guard or take it out — hammer is yours.";

  if (shot === 1 || shot === 3) {
    // Mid-delivery: Ember stone sliding with a swept brush trail.
    const s = put(0, SHEET.centerX - 30, 392);
    s.vx = 12; s.vy = -196; s.spin = 0.85; s.moving = true;
    for (let i = 0; i < 90; i++) {
      s.trail.push({
        x: SHEET.centerX - 46 + i * 0.19 + Math.sin(i / 9) * 4,
        y: SHEET.hackY - i * 2.85,
        swept: i > 34,
      });
    }
    g.delivered = s;
    g.stonesLeft = [2, 3];
    g.phase = "sliding"; g.sweeping = true;
    g.call = "Sweep! Sweep!";
    g.message = "Brush working — the line straightens and the stone carries.";
    if (shot === 3) { g.end = 5; g.score = [4, 3]; }
  }
  if (shot === 2) {
    g.aim.angle = -0.085; g.aim.speed = 432; g.aim.spin = 0.85;
    g.call = "Take-out weight called.";
    g.message = "Weight meter in the red: hit Frost's shot stone and roll.";
  }
  if (shot === 4) {
    put(0, SHEET.centerX + 6, SHEET.teeY - 4);
    g.counting = scoreEnd(g.stones).counting;
    g.phase = "endDone";
    g.score = [5, 2];
    g.endScores = [[0, 1], [2, 0], [1, 1], [2, 0]];
    banner("Ember scores 2", "Ember 5 — 2 Frost · hammer to Frost", 999);
    g.call = "End 4 to Ember.";
    g.message = "Two counting, hammer passes to Frost for end 5.";
  }
}
const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) pose(Number(shotParam));
