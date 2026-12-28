// Sheet geometry and match constants for Lantern Ice Curling Club.
// The sheet is drawn from above: stones are delivered from the hack at the
// bottom and come to rest around the house near the top of the canvas.
export const VIEW = { w: 1280, h: 720 };

// Playable ice. x runs across the sheet, y runs hack (bottom) to house.
export const SHEET = {
  left: 330, right: 850, top: 34, bottom: 692,
  centerX: 590,
  hackY: 648,          // delivery point
  hogY: 470,           // stones stopping short of here are removed
  teeY: 196,           // centre of the house (the button)
  backY: 62,           // stones fully past here are removed
  houseR: 118,         // 12-foot ring
  rings: [118, 79, 39],// 12ft, 8ft, 4ft
  buttonR: 13,
};

export const STONE_R = 17;
export const ENDS = 6;
export const STONES_PER_END = 8; // per team, alternating

export const TEAMS = [
  { id: 0, name: "EMBER", short: "EMB", color: "#e2483d", dark: "#8f211a", light: "#ffb4a2", handle: "#f59e0b" },
  { id: 1, name: "FROST", short: "FRO", color: "#2f7fd0", dark: "#174a7d", light: "#a8d4f5", handle: "#e0f2fe" },
];

// Physics tuning, in pixels and seconds. A draw to the button needs a
// release speed near sqrt(2 * FRICTION * distance) before sweeping.
export const PHYS = {
  friction: 62,        // px/s^2 of ice drag on a sliding stone
  sweepFriction: 34,   // drag while the brush is working ahead of it
  curl: 15.5,          // lateral accel at full rotation, px/s^2
  sweepCurl: 6.5,      // sweeping straightens the line
  restitution: 0.92,   // stone-on-stone bounciness
  stopSpeed: 4,        // below this a stone is at rest
  minThrow: 150, maxThrow: 470,
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Release speed that stops a stone after travelling `d` px unswept.
export function speedForDistance(d) {
  return Math.sqrt(2 * PHYS.friction * Math.max(0, d));
}
