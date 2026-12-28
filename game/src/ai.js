// Frost's skip: reads the house, picks a shot with a plan — draw behind
// cover, guard the counting stone, freeze, or take out — then judges
// candidates by simulating them on a copy of the sheet.
import { SHEET, STONE_R, speedForDistance, clamp } from "./config.js";
import { simulate, scoreEnd } from "./physics.js";

function houseStones(stones, team) {
  return stones.filter(s => !s.removed && (team === undefined || s.team === team) &&
    Math.hypot(s.x - SHEET.centerX, s.y - SHEET.teeY) <= SHEET.houseR + STONE_R);
}

// How good a resting position is for `team`: points now, shot stone
// quality, guards in front of counters, minus exposure to a take-out.
export function evaluate(stones, team) {
  const res = scoreEnd(stones);
  let v = 0;
  if (res.team === team) v += 100 + res.points * 55;
  else if (res.team !== -1) v -= 100 + res.points * 55;
  for (const s of houseStones(stones)) {
    const d = Math.hypot(s.x - SHEET.centerX, s.y - SHEET.teeY);
    const worth = Math.max(0, 46 - d * 0.32);
    v += s.team === team ? worth : -worth;
  }
  // Guards: own stones between hog line and house shielding the middle.
  for (const s of stones) {
    if (s.removed || s.team !== team) continue;
    if (s.y < SHEET.teeY + SHEET.houseR && s.y > SHEET.hogY - 190 &&
        Math.abs(s.x - SHEET.centerX) < 70) v += 9;
  }
  return v;
}

// Candidate targets the skip considers, named like a real call.
function candidates(stones, team, stonesLeft, hammer) {
  const foe = 1 - team;
  const list = [];
  const foeBest = houseStones(stones, foe)
    .sort((a, b) => Math.hypot(a.x - SHEET.centerX, a.y - SHEET.teeY) -
                    Math.hypot(b.x - SHEET.centerX, b.y - SHEET.teeY))[0];
  const ownBest = houseStones(stones, team)
    .sort((a, b) => Math.hypot(a.x - SHEET.centerX, a.y - SHEET.teeY) -
                    Math.hypot(b.x - SHEET.centerX, b.y - SHEET.teeY))[0];
  const counting = scoreEnd(stones).team === team;

  list.push({ call: "Draw to the button", tx: SHEET.centerX, ty: SHEET.teeY, weight: 1 });
  list.push({ call: "Draw top four-foot", tx: SHEET.centerX - 26, ty: SHEET.teeY - 34, weight: 1 });
  list.push({ call: "Corner draw", tx: SHEET.centerX + 64, ty: SHEET.teeY + 30, weight: 1 });
  list.push({ call: "Corner draw", tx: SHEET.centerX - 64, ty: SHEET.teeY + 30, weight: 1 });
  if (foeBest) {
    list.push({ call: "Take-out!", tx: foeBest.x, ty: foeBest.y, weight: 1.34 });
    list.push({ call: "Hit and roll", tx: foeBest.x + 14, ty: foeBest.y, weight: 1.22 });
    list.push({ call: "Freeze to it", tx: foeBest.x, ty: foeBest.y + STONE_R * 2 + 3, weight: 1 });
  }
  if (counting && ownBest) {
    list.push({ call: "Guard the counter", tx: ownBest.x, ty: SHEET.teeY + SHEET.houseR + 58, weight: 1 });
    list.push({ call: "Centre guard", tx: SHEET.centerX, ty: SHEET.teeY + SHEET.houseR + 74, weight: 1 });
  }
  if (!counting && stonesLeft <= 2 && hammer) {
    list.push({ call: "Draw for two", tx: SHEET.centerX + 30, ty: SHEET.teeY - 18, weight: 1 });
  }
  return list;
}

// Choose angle/speed/spin for Frost. Each candidate is simulated with a
// few lines and weights; the best resting position wins, then a human
// amount of error is added so Frost is beatable.
export function chooseShot(stones, team, stonesLeft, hammer, rng) {
  let best = null;
  for (const c of candidates(stones, team, stonesLeft, hammer)) {
    for (const spin of [-0.85, 0.85]) {
      for (const wobble of [-0.035, 0, 0.035]) {
        const dx = c.tx - SHEET.centerX, dy = SHEET.hackY - c.ty;
        const angle = Math.atan2(dx, dy) - spin * 0.115 + wobble;
        const speed = speedForDistance(Math.hypot(dx, dy)) * c.weight *
          (1 + Math.abs(wobble) * 0.4);
        const sim = simulate(stones, team, angle, speed, spin);
        let v = evaluate(sim.stones, team);
        if (sim.shot.removed) v -= 160;
        if (best === null || v > best.v) best = { v, angle, speed, spin, call: c.call };
      }
    }
  }
  // Execution error: tighter late in the end, looser early.
  const err = stonesLeft <= 2 ? 0.006 : 0.011;
  best.angle += (rng() * 2 - 1) * err;
  best.speed *= 1 + (rng() * 2 - 1) * (stonesLeft <= 2 ? 0.012 : 0.02);
  best.speed = clamp(best.speed, 150, 470);
  return best;
}
