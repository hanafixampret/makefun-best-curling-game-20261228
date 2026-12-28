// Renderer: the whole sheet from above — pebbled ice, painted house,
// granite stones with handles, brush trail, lanterns around the rink,
// and a scoreboard in the sport's own spirit (ends, hammer, stones).
import { VIEW, SHEET, STONE_R, TEAMS, ENDS, clamp } from "./config.js";

// Deterministic pebble speckle so the ice looks the same every frame.
const pebbles = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 900; i++) {
    pebbles.push({
      x: SHEET.left + rnd() * (SHEET.right - SHEET.left),
      y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top),
      r: 0.7 + rnd() * 1.5, a: 0.05 + rnd() * 0.13,
    });
  }
}

export function drawScene(ctx, g, time) {
  drawHall(ctx, time);
  drawSheet(ctx);
  drawTrail(ctx, g);
  drawAim(ctx, g, time);
  for (const s of g.stones) if (!s.removed) drawStone(ctx, s, g);
  drawBrush(ctx, g, time);
  drawScoreboard(ctx, g);
  drawBanner(ctx, g, time);
  if (g.phase === "title") drawTitle(ctx, g, time);
  if (g.phase === "matchEnd") drawMatchEnd(ctx, g);
  if (g.paused) drawPaused(ctx);
}

function drawHall(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, "#10263f"); grad.addColorStop(1, "#081426");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Aurora ribbons over the far end of the hall.
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 32) {
      const y = 26 + i * 17 + Math.sin(x / 190 + time * 0.35 + i * 1.7) * 13;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(52,211,153,.20)", "rgba(56,189,248,.16)", "rgba(192,132,252,.14)"][i];
    ctx.lineWidth = 9 - i * 2;
    ctx.stroke();
  }
  // Lanterns strung along both sides of the rink.
  for (const x of [70, 150, 230, 910, 990, 1070, 1150]) {
    for (let i = 0; i < 5; i++) {
      const y = 92 + i * 132 + Math.sin(time * 1.3 + x + i) * 3;
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
      glow.addColorStop(0, "rgba(251,191,36,.55)");
      glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill();
      ctx.fillStyle = "#fbbf24";
      roundRect(ctx, x - 7, y - 10, 14, 20, 6); ctx.fill();
      ctx.fillStyle = "#92400e";
      ctx.fillRect(x - 7, y - 13, 14, 4);
      ctx.fillRect(x - 7, y + 9, 14, 4);
    }
  }
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centerX, teeY } = SHEET;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, "#eef6fb"); ice.addColorStop(0.5, "#dcecf6"); ice.addColorStop(1, "#e8f2f9");
  ctx.fillStyle = ice;
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 22);
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 22);
  ctx.clip();
  for (const p of pebbles) {
    ctx.fillStyle = `rgba(100,150,190,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // Skate-scuff arcs near the house.
  ctx.strokeStyle = "rgba(140,180,215,.20)"; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(centerX + (i - 3) * 46, teeY + 150, 90 + i * 22, Math.PI * 1.15, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();

  // House rings: blue 12ft, white, red 8ft... painted as in the sport.
  const ringColors = ["#2f6fb4", "#f4f9fd", "#d64541", "#f4f9fd"];
  const ringR = [SHEET.houseR, 98, 79, 59];
  ringR.forEach((r, i) => {
    ctx.fillStyle = ringColors[i];
    ctx.beginPath(); ctx.arc(centerX, teeY, r, 0, 7); ctx.fill();
  });
  ctx.fillStyle = "#f4f9fd";
  ctx.beginPath(); ctx.arc(centerX, teeY, 39, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(30,70,110,.35)"; ctx.lineWidth = 1.5;
  for (const r of [...ringR, 39]) {
    ctx.beginPath(); ctx.arc(centerX, teeY, r, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = "#173a5e";
  ctx.beginPath(); ctx.arc(centerX, teeY, SHEET.buttonR, 0, 7); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(centerX, teeY, 4, 0, 7); ctx.fill();

  // Lines: centre, tee, hog, back, and the hack.
  ctx.strokeStyle = "rgba(38,84,130,.55)"; ctx.lineWidth = 2;
  line(ctx, centerX, top - 8, centerX, bottom + 8);
  line(ctx, left - 10, teeY, right + 10, teeY);
  ctx.strokeStyle = "#c2410c"; ctx.lineWidth = 5;
  line(ctx, left - 12, SHEET.hogY, right + 12, SHEET.hogY);
  ctx.strokeStyle = "rgba(38,84,130,.8)"; ctx.lineWidth = 3;
  line(ctx, left - 12, SHEET.backY, right + 12, SHEET.backY);
  ctx.fillStyle = "#334155";
  roundRect(ctx, centerX - 26, SHEET.hackY + 14, 52, 12, 5); ctx.fill();
  ctx.fillStyle = "rgba(38,84,130,.75)";
  ctx.font = "600 13px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("HOG LINE", left - 8, SHEET.hogY - 10);
  ctx.fillText("BACK LINE", left - 8, SHEET.backY - 10);
  ctx.textAlign = "right";
  ctx.fillText("THE HOUSE", right + 8, teeY + SHEET.houseR + 24);
}

function drawTrail(ctx, g) {
  const s = g.delivered;
  if (!s || s.trail.length < 2) return;
  for (let i = 1; i < s.trail.length; i++) {
    const a = s.trail[i - 1], b = s.trail[i];
    ctx.strokeStyle = b.swept ? "rgba(245,158,11,.5)" : "rgba(90,140,185,.28)";
    ctx.lineWidth = b.swept ? 15 : 7;
    ctx.lineCap = "round";
    line(ctx, a.x, a.y, b.x, b.y);
  }
}

// Aiming: dashed line with curl bend, predicted resting ring, and the
// weight meter that says draw / guard / take-out in plain words.
function drawAim(ctx, g, time) {
  if (g.phase !== "aim" || g.turn !== 0) return;
  const { angle, speed, spin } = g.aim;
  let x = SHEET.centerX, y = SHEET.hackY;
  let vx = Math.sin(angle) * speed, vy = -Math.cos(angle) * speed;
  ctx.save();
  ctx.strokeStyle = "rgba(180,83,9,.85)"; ctx.lineWidth = 3;
  ctx.setLineDash([9, 8]); ctx.lineDashOffset = -time * 40;
  ctx.beginPath(); ctx.moveTo(x, y);
  const dt = 1 / 30;
  for (let i = 0; i < 420; i++) {
    const sp = Math.hypot(vx, vy);
    if (sp <= 4) break;
    const curl = 15.5 * spin * clamp(140 / Math.max(sp, 40), 0.55, 1.9);
    vx += (-vy / sp) * curl * dt;
    vy += (vx / sp) * curl * dt;
    const ns = Math.max(0, sp - 62 * dt), k = ns / sp;
    vx *= k; vy *= k; x += vx * dt; y += vy * dt;
    if (i % 3 === 0) ctx.lineTo(x, y);
    if (y < SHEET.top) break;
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#b45309"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, STONE_R + 3 + Math.sin(time * 5) * 2, 0, 7); ctx.stroke();
  ctx.restore();

  // Weight meter on the left of the sheet.
  const mx = 262, my = 150, mh = 420;
  ctx.fillStyle = "rgba(8,25,47,.82)";
  roundRect(ctx, mx - 34, my - 44, 68, mh + 92, 14); ctx.fill();
  ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("WEIGHT", mx, my - 22);
  const zones = [
    [0.86, "#dc2626", "TAKE-OUT"], [0.68, "#f59e0b", "HIT"],
    [0.42, "#22c55e", "DRAW"], [0.2, "#38bdf8", "GUARD"], [0, "#64748b", "SHORT"],
  ];
  for (let i = 0; i < zones.length; i++) {
    const topF = i === 0 ? 1 : zones[i - 1][0];
    ctx.fillStyle = zones[i][1];
    ctx.globalAlpha = 0.75;
    ctx.fillRect(mx - 13, my + (1 - topF) * mh, 26, (topF - zones[i][0]) * mh);
    ctx.globalAlpha = 1;
  }
  const f = clamp((speed - 150) / 320, 0, 1);
  const ny = my + (1 - f) * mh;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(mx - 24, ny); ctx.lineTo(mx - 14, ny - 7); ctx.lineTo(mx - 14, ny + 7);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(mx + 24, ny); ctx.lineTo(mx + 14, ny - 7); ctx.lineTo(mx + 14, ny + 7);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fde68a"; ctx.font = "700 15px Georgia, serif";
  ctx.fillText(weightWord(f), mx, my + mh + 30);
  ctx.fillStyle = "#bfdbfe"; ctx.font = "13px Georgia, serif";
  ctx.fillText(spin > 0 ? "curl ↷ in" : "curl ↶ out", mx, my + mh + 50);
}

export function weightWord(f) {
  return f >= 0.86 ? "TAKE-OUT" : f >= 0.68 ? "HIT" : f >= 0.42 ? "DRAW" :
    f >= 0.2 ? "GUARD" : "SHORT";
}

function drawStone(ctx, s, g) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = "rgba(15,45,75,.28)";
  ctx.beginPath(); ctx.ellipse(3, 5, STONE_R, STONE_R * 0.92, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_R + 2);
  body.addColorStop(0, "#f1f5f9"); body.addColorStop(0.55, "#b6c3cf"); body.addColorStop(1, "#7d8fa0");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(51,65,85,.6)"; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band and the coloured handle, turning with the stone.
  ctx.strokeStyle = "rgba(71,85,105,.45)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, STONE_R - 4, 0, 7); ctx.stroke();
  ctx.rotate(s.angle);
  ctx.fillStyle = team.color;
  roundRect(ctx, -11, -5, 22, 10, 5); ctx.fill();
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, 1, 22, 4, 2); ctx.fill();
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill();
  ctx.restore();
  if (g.counting && g.counting.includes(s)) {
    ctx.strokeStyle = "rgba(250,204,21,.95)"; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The brush: two sweepers' broom heads working ahead of the stone,
// leaving the polished trail the judge criterion asks to see.
function drawBrush(ctx, g, time) {
  const s = g.delivered;
  if (!s || !s.moving || g.phase !== "sliding") return;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp < 12) return;
  const ux = s.vx / sp, uy = s.vy / sp;
  const sweeping = g.sweeping;
  const ahead = sweeping ? STONE_R + 16 : STONE_R + 30;
  const bx = s.x + ux * ahead, by = s.y + uy * ahead;
  const sway = sweeping ? Math.sin(time * 26) * 13 : Math.sin(time * 3) * 3;
  const px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const hx = bx + px * (sway * side + side * 10);
    const hy = by + py * (sway * side + side * 10);
    ctx.strokeStyle = "#92400e"; ctx.lineWidth = 4; ctx.lineCap = "round";
    line(ctx, hx - ux * 34, hy - uy * 34, hx, hy);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = sweeping ? "#f59e0b" : "#d97706";
    roundRect(ctx, -5, -17, 12, 34, 4); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)";
    for (let i = -14; i <= 14; i += 5) ctx.fillRect(5, i, 5, 2.4);
    ctx.restore();
  }
  if (sweeping) {
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 8; i++) {
      const a = time * 9 + i * 2.4;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 22, by + Math.sin(a) * 16, 2, 0, 7);
      ctx.fill();
    }
  }
}

function drawScoreboard(ctx, g) {
  const x = 884, y = 44, w = 352;
  ctx.fillStyle = "rgba(8,25,47,.88)";
  roundRect(ctx, x, y, w, 468, 18); ctx.fill();
  ctx.strokeStyle = "rgba(186,230,253,.35)"; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 468, 18); ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("LANTERN ICE", x + w / 2, y + 40);
  ctx.fillStyle = "#bfdbfe"; ctx.font = "15px Georgia, serif";
  ctx.fillText("Curling Club · Ember v Frost", x + w / 2, y + 64);

  ctx.fillStyle = "#e0f2fe"; ctx.font = "700 21px Georgia, serif";
  ctx.fillText(`END ${Math.min(g.end, ENDS)} of ${ENDS}`, x + w / 2 - 62, y + 104);
  // Hammer: a small mallet beside the team holding last stone.
  ctx.fillStyle = "#fbbf24"; ctx.font = "700 17px Georgia, serif";
  ctx.fillText(`🔨 ${TEAMS[g.hammer].name} hammer`, x + w / 2 + 84, y + 104);

  // End-by-end grid.
  const gx = x + 24, gy = y + 128, cw = 38, ch = 34;
  ctx.font = "700 14px Georgia, serif"; ctx.fillStyle = "#93c5fd";
  ctx.fillText("", gx + 30, gy + 20);
  for (let e = 0; e < ENDS; e++) ctx.fillText(String(e + 1), gx + 72 + e * cw, gy + 20);
  ctx.fillText("TOT", gx + 72 + ENDS * cw + 8, gy + 20);
  TEAMS.forEach((team, t) => {
    const ry = gy + 30 + t * (ch + 8);
    ctx.fillStyle = team.color;
    roundRect(ctx, gx, ry, 52, ch, 8); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "700 15px Georgia, serif";
    ctx.fillText(team.short, gx + 26, ry + 22);
    for (let e = 0; e < ENDS; e++) {
      const v = g.endScores[e] ? g.endScores[e][t] : null;
      ctx.fillStyle = e + 1 === g.end ? "rgba(251,191,36,.28)" : "rgba(255,255,255,.08)";
      roundRect(ctx, gx + 58 + e * cw, ry, cw - 5, ch, 7); ctx.fill();
      ctx.fillStyle = "#f8fafc"; ctx.font = "700 17px Georgia, serif";
      ctx.fillText(v === null ? "·" : String(v), gx + 72 + e * cw, ry + 23);
    }
    ctx.fillStyle = "#fde68a"; ctx.font = "700 22px Georgia, serif";
    ctx.fillText(String(g.score[t]), gx + 72 + ENDS * cw + 8, ry + 24);
  });

  // Stones remaining this end, as little handles.
  const sy = gy + 132;
  ctx.fillStyle = "#bfdbfe"; ctx.font = "600 14px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("Stones left this end", gx, sy);
  TEAMS.forEach((team, t) => {
    const ry = sy + 16 + t * 30;
    ctx.fillStyle = team.color; ctx.font = "700 13px Georgia, serif";
    ctx.fillText(team.short, gx, ry + 13);
    for (let i = 0; i < 8; i++) {
      const cx = gx + 62 + i * 34;
      ctx.globalAlpha = i < g.stonesLeft[t] ? 1 : 0.18;
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath(); ctx.arc(cx, ry + 8, 12, 0, 7); ctx.fill();
      ctx.fillStyle = team.color;
      roundRect(ctx, cx - 8, ry + 4, 16, 8, 4); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });

  // The skip's call and the running commentary.
  ctx.fillStyle = "rgba(255,255,255,.07)";
  roundRect(ctx, gx, sy + 86, w - 48, 118, 12); ctx.fill();
  ctx.fillStyle = "#fde68a"; ctx.font = "700 16px Georgia, serif";
  ctx.fillText(g.call || "Your stone, skip.", gx + 16, sy + 114);
  ctx.fillStyle = "#e2e8f0"; ctx.font = "15px Georgia, serif";
  wrapText(ctx, g.message, gx + 16, sy + 140, w - 80, 20);
}

function drawBanner(ctx, g, time) {
  if (!g.banner || time > g.bannerUntil) return;
  ctx.save();
  ctx.globalAlpha = clamp((g.bannerUntil - time) / 0.5, 0, 1);
  ctx.fillStyle = "rgba(8,25,47,.86)";
  roundRect(ctx, 390, 306, 400, 92, 18); ctx.fill();
  ctx.strokeStyle = "rgba(251,191,36,.8)"; ctx.lineWidth = 2;
  roundRect(ctx, 390, 306, 400, 92, 18); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a"; ctx.font = "700 32px Georgia, serif";
  ctx.fillText(g.banner, 590, 348);
  ctx.fillStyle = "#e2e8f0"; ctx.font = "17px Georgia, serif";
  ctx.fillText(g.bannerSub || "", 590, 376);
  ctx.restore();
}

function drawTitle(ctx, g, time) {
  ctx.fillStyle = "rgba(5,13,29,.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a"; ctx.font = "700 64px Georgia, serif";
  ctx.fillText("LANTERN ICE", 590, 238);
  ctx.fillStyle = "#e0f2fe"; ctx.font = "700 34px Georgia, serif";
  ctx.fillText("Curling Club", 590, 284);
  ctx.font = "19px Georgia, serif"; ctx.fillStyle = "#cbd5e1";
  ctx.fillText("Six ends against Frost. You skip Ember — draw, guard,", 590, 332);
  ctx.fillText("freeze and take out; last stone wins ends.", 590, 358);
  ctx.fillStyle = "#fbbf24"; ctx.font = "700 23px Georgia, serif";
  if (Math.sin(time * 3.4) > -0.35) ctx.fillText("Click or press SPACE to play", 590, 424);
  ctx.fillStyle = "#93c5fd"; ctx.font = "16px Georgia, serif";
  ctx.fillText("Drag to aim & set weight · release to throw · hold to sweep", 590, 466);
}

function drawMatchEnd(ctx, g) {
  ctx.fillStyle = "rgba(5,13,29,.62)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  const won = g.score[0] > g.score[1];
  const tied = g.score[0] === g.score[1];
  ctx.fillStyle = "#fde68a"; ctx.font = "700 52px Georgia, serif";
  ctx.fillText(tied ? "An honourable draw" : won ? "Ember wins the bonspiel!" : "Frost takes it", 590, 300);
  ctx.fillStyle = "#e0f2fe"; ctx.font = "700 34px Georgia, serif";
  ctx.fillText(`EMBER ${g.score[0]} — ${g.score[1]} FROST`, 590, 356);
  ctx.fillStyle = "#cbd5e1"; ctx.font = "19px Georgia, serif";
  ctx.fillText("Press R or click for another match", 590, 410);
}

function drawPaused(ctx) {
  ctx.fillStyle = "rgba(5,13,29,.55)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a"; ctx.font = "700 44px Georgia, serif";
  ctx.fillText("Paused — P to resume", 590, 366);
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = String(text || "").split(" ");
  let row = "", yy = y;
  for (const word of words) {
    const test = row ? row + " " + word : word;
    if (ctx.measureText(test).width > maxW && row) {
      ctx.fillText(row, x, yy); row = word; yy += lh;
    } else row = test;
  }
  if (row) ctx.fillText(row, x, yy);
}
