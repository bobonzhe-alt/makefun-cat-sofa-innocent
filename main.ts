// One Image: The Cat Who Definitely Didn't Touch the Sofa
//
// Visual joke, built for instant thumbnail reading:
//   LEFT  = the crime scene. A huge teal sofa fills most of the frame and
//           every cushion confesses: thick white claw slashes, a dark
//           cat-shaped dent pressed into the seat, one cushion toppled
//           onto the floor, stuffing bursting out, orange fur everywhere.
//   RIGHT = the suspect. The orange cat sits ON THE FLOOR beside the sofa
//           (not on it), halo overhead, huge round eyes looking away,
//           one paw raised as if swearing an oath: "wasn't me."
//   A trail of furry paw prints leads from the sofa straight to the cat.
// No text, no panels: innocence vs. evidence is the whole contrast.
// Thumbnail check: white claw slashes + gold halo must read first, even tiny.
// Everything is drawn from scratch in pure JS (2x supersampled, then
// box-downsampled) and encoded as a 1024x1024 PNG with node:zlib only.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const OUT = 1024;
const SS = 2; // supersample factor for smooth edges
const W = OUT * SS;
const px = new Uint8Array(W * W * 3);

type C = [number, number, number];
const hex = (s: string): C => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];

// Palette: warm cream room, bold teal sofa, orange cat = max contrast.
const WALL = hex("#ffe9b8");
const WALL_D = hex("#ffd98c");
const FLOOR = hex("#b06a3b");
const FLOOR_D = hex("#96552c");
const RUG = hex("#c73e54");
const RUG_D = hex("#a82f45");
const INK = hex("#1d2733"); // thick cartoon outline
const SOFA = hex("#0e7c86");
const SOFA_L = hex("#17a2b0");
const SOFA_D = hex("#0a5a63");
const DENT = hex("#0b5560");
const MUSTARD = hex("#f2b134");
const MUSTARD_D = hex("#d9941c");
const CORAL = hex("#ef6f6c");
const CREAM = hex("#fff6e3");
const WHITE = hex("#ffffff");
const CAT = hex("#f59a2e");
const CAT_L = hex("#ffb45e");
const CAT_D = hex("#d97a14");
const PINK = hex("#ff9fb2");
const GOLD = hex("#ffd23f");

function set(x: number, y: number, c: C) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fill(c: C) {
  for (let i = 0; i < W * W; i++) {
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
}
// All shape helpers take logical 1024-space coordinates.
function rect(x: number, y: number, w: number, h: number, c: C) {
  const x0 = Math.round(x * SS), y0 = Math.round(y * SS);
  const x1 = Math.round((x + w) * SS), y1 = Math.round((y + h) * SS);
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) set(i, j, c);
}
function rrect(x: number, y: number, w: number, h: number, r: number, c: C, rot = 0) {
  const cx = x + w / 2, cy = y + h / 2;
  const cos = Math.cos(-rot), sin = Math.sin(-rot);
  const R = Math.hypot(w, h) / 2 + 4;
  const x0 = Math.max(0, Math.floor((cx - R) * SS)), x1 = Math.min(W, Math.ceil((cx + R) * SS));
  const y0 = Math.max(0, Math.floor((cy - R) * SS)), y1 = Math.min(W, Math.ceil((cy + R) * SS));
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    let lx = i / SS - cx, ly = j / SS - cy;
    if (rot) { const t = lx * cos - ly * sin; ly = lx * sin + ly * cos; lx = t; }
    const qx = Math.abs(lx) - (w / 2 - r), qy = Math.abs(ly) - (h / 2 - r);
    const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    if (d <= 0) set(i, j, c);
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: C, rot = 0) {
  const cos = Math.cos(-rot), sin = Math.sin(-rot);
  const R = Math.max(rx, ry) + 4;
  const x0 = Math.max(0, Math.floor((cx - R) * SS)), x1 = Math.min(W, Math.ceil((cx + R) * SS));
  const y0 = Math.max(0, Math.floor((cy - R) * SS)), y1 = Math.min(W, Math.ceil((cy + R) * SS));
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    let lx = i / SS - cx, ly = j / SS - cy;
    if (rot) { const t = lx * cos - ly * sin; ly = lx * sin + ly * cos; lx = t; }
    if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) set(i, j, c);
  }
}
const circle = (cx: number, cy: number, r: number, c: C) => ellipse(cx, cy, r, r, c);
function poly(pts: [number, number][], c: C) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) * SS)), x1 = Math.min(W, Math.ceil(Math.max(...xs) * SS));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) * SS)), y1 = Math.min(W, Math.ceil(Math.max(...ys) * SS));
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
    const x = i / SS, y = j / SS;
    let inside = false;
    for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
      const [xa, ya] = pts[a], [xb, yb] = pts[b];
      if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
    }
    if (inside) set(i, j, c);
  }
}
function line(x1: number, y1: number, x2: number, y2: number, w: number, c: C) {
  const R = w / 2 + 4;
  const bx0 = Math.max(0, Math.floor((Math.min(x1, x2) - R) * SS)), bx1 = Math.min(W, Math.ceil((Math.max(x1, x2) + R) * SS));
  const by0 = Math.max(0, Math.floor((Math.min(y1, y2) - R) * SS)), by1 = Math.min(W, Math.ceil((Math.max(y1, y2) + R) * SS));
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
  for (let j = by0; j < by1; j++) for (let i = bx0; i < bx1; i++) {
    const x = i / SS, y = j / SS;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
    if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) <= w / 2) set(i, j, c);
  }
}
// Outlined rounded rect / ellipse: draw ink shell, then colour inset.
function orrect(x: number, y: number, w: number, h: number, r: number, c: C, o = 9, rot = 0) {
  rrect(x - o, y - o, w + 2 * o, h + 2 * o, r + o, INK, rot);
  rrect(x, y, w, h, r, c, rot);
}
function oellipse(cx: number, cy: number, rx: number, ry: number, c: C, o = 9, rot = 0) {
  ellipse(cx, cy, rx + o, ry + o, INK, rot);
  ellipse(cx, cy, rx, ry, c, rot);
}
// A fluffy puff (stuffing / fur clump): cluster of circles.
function puff(cx: number, cy: number, r: number, c: C, outline = false) {
  const blobs: [number, number, number][] = [
    [0, 0, 1], [-0.75, 0.25, 0.7], [0.75, 0.25, 0.7], [-0.4, -0.5, 0.65], [0.45, -0.45, 0.6], [0, 0.55, 0.7],
  ];
  if (outline) for (const [dx, dy, s] of blobs) circle(cx + dx * r, cy + dy * r, r * s + 6, INK);
  for (const [dx, dy, s] of blobs) circle(cx + dx * r, cy + dy * r, r * s, c);
}
// One claw slash: tapered white tear with a dark rim.
function slash(x: number, y: number, len: number, ang: number, wdt = 17) {
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
  const tip: [number, number] = [x + dx * len, y + dy * len];
  poly([[x + nx * (wdt / 2 + 5), y + ny * (wdt / 2 + 5)], [x - nx * (wdt / 2 + 5), y - ny * (wdt / 2 + 5)], tip], INK);
  poly([[x + nx * (wdt / 2), y + ny * (wdt / 2)], [x - nx * (wdt / 2), y - ny * (wdt / 2)], tip], CREAM);
}
// Deterministic scatter so the picture is identical every run.
let seed = 1234567;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------- room ----------
fill(WALL);
rect(0, 0, 1024, 150, WALL_D); // soft band at top
rect(0, 770, 1024, 254, FLOOR);
for (let i = 0; i < 5; i++) rect(0, 800 + i * 52, 1024, 7, FLOOR_D); // floorboards
rect(0, 758, 1024, 14, INK); // skirting line
// picture frame knocked crooked on the wall (more evidence, fills the top)
orrect(285, 48, 250, 155, 10, CREAM, 12, 0.11);
rrect(310, 72, 200, 108, 6, hex("#bfe3ea"), 0.11);
circle(362, 108, 26, GOLD);
poly([[318, 178], [392, 108], [452, 178]], SOFA);
poly([[402, 178], [462, 122], [508, 178]], SOFA_D);
// rug under sofa + cat
oellipse(500, 905, 470, 105, RUG, 8);
ellipse(500, 905, 400, 78, RUG_D);
ellipse(500, 905, 330, 55, RUG);

// ---------- the sofa (the crime scene) ----------
// legs
rect(120, 790, 34, 70, INK); rect(620, 790, 34, 70, INK);
// backrest
orrect(70, 235, 650, 330, 70, SOFA, 11);
rrect(95, 258, 600, 120, 55, SOFA_L);
// back cushions: left one straight, right one knocked crooked
orrect(105, 285, 265, 265, 48, SOFA_L, 9);
orrect(395, 300, 265, 265, 48, SOFA_L, 9, 0.13); // tilted = disturbed
// seat cushions
orrect(105, 545, 275, 130, 42, SOFA_L, 9);
orrect(395, 545, 275, 130, 42, SOFA_L, 9);
// base front
orrect(70, 665, 650, 140, 40, SOFA, 11);
rrect(95, 685, 600, 34, 17, SOFA_L);
// arms (drawn last so they frame the cushions)
orrect(38, 420, 115, 360, 52, SOFA, 11);
rrect(58, 440, 75, 300, 36, SOFA_L);
orrect(640, 420, 115, 360, 52, SOFA, 11);
rrect(660, 440, 75, 300, 36, SOFA_L);

// --- evidence 1: cat-shaped dent pressed into the right seat cushion ---
ellipse(532, 612, 105, 52, DENT); // body hollow
circle(455, 585, 40, DENT); // head hollow
poly([[428, 562], [436, 520], [458, 552]], DENT); // ear
poly([[462, 550], [486, 522], [488, 562]], DENT); // ear
line(628, 625, 668, 585, 26, DENT); // tail hollow
line(668, 585, 655, 548, 24, DENT);
// crease highlights so it reads as a pressed-in hollow, not a second cat
line(470, 640, 600, 640, 8, SOFA_L);
line(490, 585, 585, 578, 7, SOFA_L);

// --- evidence 2: thick claw slashes ---
// across the left armrest
slash(70, 500, 150, 0.95, 20); slash(105, 485, 155, 0.95, 20); slash(140, 472, 150, 0.95, 20);
// across the left back cushion
slash(150, 340, 185, 0.8, 19); slash(195, 325, 190, 0.8, 19); slash(240, 312, 180, 0.8, 19);
// across the sofa base front
slash(250, 700, 130, 0.75, 16); slash(292, 692, 132, 0.75, 16); slash(334, 685, 126, 0.75, 16);

// --- evidence 3: stuffing bursting from a torn seam on the right arm ---
puff(668, 452, 40, WHITE, true);
puff(628, 508, 30, WHITE, true);
puff(700, 522, 26, CREAM, true);

// --- evidence 4: toppled mustard cushion on the floor, clawed open ---
orrect(150, 800, 250, 105, 40, MUSTARD, 10, -0.16);
rrect(175, 818, 200, 34, 17, MUSTARD_D, -0.16);
slash(215, 828, 105, 0.55, 15); slash(252, 820, 108, 0.55, 15); slash(289, 812, 100, 0.55, 15);
puff(405, 880, 30, WHITE, true); // stuffing spilled beside it
// coral cushion leaning crooked against the sofa front
orrect(470, 728, 150, 150, 38, CORAL, 10, 0.34);
circle(545, 803, 16, INK); // button

// --- evidence 5: orange fur absolutely everywhere ---
for (let i = 0; i < 40; i++) {
  const onSofa = i < 27;
  const x = onSofa ? 90 + rnd() * 620 : 60 + rnd() * 880;
  const y = onSofa ? 280 + rnd() * 470 : 800 + rnd() * 180;
  const a = rnd() * Math.PI;
  line(x, y, x + Math.cos(a) * 23, y + Math.sin(a) * 11, 8, i % 3 ? CAT : CAT_L);
}
puff(300, 470, 26, CAT_L); puff(590, 420, 22, CAT); puff(180, 640, 24, CAT_L);
puff(820, 300, 20, CAT_L); puff(120, 190, 18, CAT); // fur floating in the air!

// --- evidence 6: furry paw-print trail from sofa to suspect ---
const paw = (x: number, y: number, s: number) => {
  const c = hex("#7a3b12");
  ellipse(x, y, 24 * s, 18 * s, c);
  for (const dx of [-32, -11, 11, 32]) circle(x + dx * s, y - 30 * s, 8 * s, c);
};
paw(600, 898, 0.95); paw(668, 942, 1.05);

// ---------- the suspect: innocent cat, sitting on the floor ----------
const CX = 838; // kept clear of the right edge so paw + whiskers never clip
// tail curled around the front, striped
line(CX - 95, 905, CX + 105, 925, 52, INK);
line(CX - 95, 905, CX + 105, 925, 36, CAT);
line(CX - 30, 888, CX - 22, 928, 13, CAT_D);
line(CX + 35, 895, CX + 42, 935, 13, CAT_D);
// body
oellipse(CX, 780, 112, 140, CAT, 10);
ellipse(CX, 815, 62, 92, CREAM); // belly
// stripes on body sides
line(CX - 108, 730, CX - 62, 745, 15, CAT_D);
line(CX - 112, 785, CX - 66, 798, 15, CAT_D);
line(CX + 108, 730, CX + 64, 745, 15, CAT_D);
// front leg planted on the floor + paw
orrect(CX - 78, 800, 46, 115, 22, CAT, 8);
oellipse(CX - 55, 922, 42, 24, CAT_L, 7);
line(CX - 70, 908, CX - 70, 930, 6, INK); line(CX - 45, 908, CX - 45, 930, 6, INK);
// RAISED paw, swearing innocence (arm up beside the head, pads showing)
line(CX + 78, 720, CX + 122, 545, 62, INK);
line(CX + 78, 720, CX + 122, 545, 44, CAT);
oellipse(CX + 126, 518, 42, 52, CAT_L, 8);
ellipse(CX + 126, 532, 20, 16, PINK); // main pad
for (const [dx, dy] of [[-26, -28], [-9, -38], [9, -38], [26, -28]] as [number, number][])
  circle(CX + 126 + dx, 518 + dy, 10, PINK); // toe beans
// ears, upright and alert
poly([[CX - 108, 520], [CX - 118, 385], [CX - 28, 462]], INK);
poly([[CX - 96, 505], [CX - 102, 415], [CX - 42, 466]], CAT);
poly([[CX - 88, 488], [CX - 92, 440], [CX - 56, 470]], PINK);
poly([[CX + 108, 520], [CX + 118, 385], [CX + 28, 462]], INK);
poly([[CX + 96, 505], [CX + 102, 415], [CX + 42, 466]], CAT);
poly([[CX + 88, 488], [CX + 92, 440], [CX + 56, 470]], PINK);
// head
oellipse(CX, 560, 128, 112, CAT, 10);
ellipse(CX, 612, 74, 52, CREAM); // muzzle
// forehead stripes
line(CX - 42, 468, CX - 38, 505, 14, CAT_D);
line(CX, 460, CX, 500, 14, CAT_D);
line(CX + 42, 468, CX + 38, 505, 14, CAT_D);
// HUGE round innocent eyes, glancing up and away from the sofa
oellipse(CX - 52, 548, 34, 42, WHITE, 7);
oellipse(CX + 52, 548, 34, 42, WHITE, 7);
circle(CX - 40, 532, 17, INK); circle(CX + 64, 532, 17, INK); // pupils up-right
circle(CX - 46, 524, 6, WHITE); circle(CX + 58, 524, 6, WHITE); // sparkle
// raised brows = "who, me?"
line(CX - 82, 492, CX - 28, 480, 10, INK);
line(CX + 28, 480, CX + 82, 492, 10, INK);
// tiny nose + small "o" mouth of total innocence
poly([[CX - 14, 592], [CX + 14, 592], [CX, 610]], PINK);
oellipse(CX, 632, 13, 16, INK, 0);
ellipse(CX, 636, 7, 9, PINK);
// whiskers
for (const s of [-1, 1]) {
  line(CX + s * 62, 600, CX + s * 122, 585, 6, INK);
  line(CX + s * 62, 618, CX + s * 120, 622, 6, INK);
  line(CX + s * 60, 634, CX + s * 112, 655, 6, INK);
}
// blush
ellipse(CX - 92, 605, 24, 14, PINK);
ellipse(CX + 92, 605, 24, 14, PINK);
// the halo: case closed, clearly an angel
ellipse(CX, 398, 86, 26, INK);
ellipse(CX, 398, 86, 26, GOLD);
ellipse(CX, 398, 58, 14, WALL);

// ---------- downsample + PNG encode ----------
const raw = Buffer.alloc(OUT * (1 + OUT * 3));
for (let y = 0; y < OUT; y++) {
  const row = y * (1 + OUT * 3);
  raw[row] = 0; // filter: none
  for (let x = 0; x < OUT; x++) {
    for (let ch = 0; ch < 3; ch++) {
      let sum = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++)
          sum += px[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
      raw[row + 1 + x * 3 + ch] = Math.round(sum / (SS * SS));
    }
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OUT, 0); ihdr.writeUInt32BE(OUT, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolour RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png ${OUT}x${OUT} ${png.length} bytes`);
