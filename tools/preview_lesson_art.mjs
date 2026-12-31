import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { tmpdir } from 'node:os';

const slug = process.argv[2];
if (!slug) throw new Error('Usage: node tools/preview_lesson_art.mjs <lesson-slug> [output.png|output.svg]');
const input = path.resolve(`assets/lessons/${slug}/final_preview.json`);
const output = path.resolve(process.argv[3] ?? path.join(tmpdir(), `drawapp-${slug}-preview.png`));
const art = JSON.parse(await readFile(input, 'utf8'));
const W = Math.round(art.viewBox.width), H = Math.round(art.viewBox.height);
const rgb = (hex, fallback = [0, 0, 0]) => {
  if (!hex || hex === 'none') return null;
  const h = hex.replace('#', '');
  return h.length === 6 ? [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] : fallback;
};
const px = Buffer.alloc(W * H * 3);
const bg = rgb(art.background, [255, 255, 255]) ?? [255, 255, 255];
for (let i = 0; i < px.length; i += 3) { px[i] = bg[0]; px[i + 1] = bg[1]; px[i + 2] = bg[2]; }
function set(x, y, color) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2];
}
function inside(x, y, p) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if (((a[1] > y) !== (b[1] > y)) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
function fillPoly(p, c) {
  if (!c || p.length < 3) return;
  const minX = Math.max(0, Math.floor(Math.min(...p.map(v => v[0]))));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(...p.map(v => v[0]))));
  const minY = Math.max(0, Math.floor(Math.min(...p.map(v => v[1]))));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(...p.map(v => v[1]))));
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) if (inside(x + .5, y + .5, p)) set(x, y, c);
}
function disk(x, y, r, c) {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= r * r) set(xx, yy, c);
}
function strokeLine(a, b, width, c) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.5));
  for (let i = 0; i <= n; i++) disk(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, Math.max(.7, width / 2), c);
}
function parsePath(data) {
  const ts = data.match(/[A-Za-z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  const out = []; let cmd = null, i = 0, cur = [0, 0], start = [0, 0], poly = null;
  const point = (x, y, rel) => rel ? [cur[0] + x, cur[1] + y] : [x, y];
  while (i < ts.length) {
    if (/^[A-Za-z]$/.test(ts[i])) cmd = ts[i++];
    if (!cmd) throw new Error(`Missing command in ${data}`);
    const rel = cmd === cmd.toLowerCase(), c = cmd.toUpperCase();
    if (c === 'Z') { if (poly) { poly.closed = true; out.push(poly); poly = null; } cur = [...start]; cmd = null; continue; }
    const take = n => ts.slice(i, i += n).map(Number);
    if (c === 'M') { const [x, y] = take(2); cur = point(x, y, rel); start = [...cur]; if (poly) out.push(poly); poly = { points: [cur], closed: false }; cmd = rel ? 'l' : 'L'; }
    else if (c === 'L') { const [x, y] = take(2); cur = point(x, y, rel); poly.points.push(cur); }
    else if (c === 'H') { const [x] = take(1); cur = [rel ? cur[0] + x : x, cur[1]]; poly.points.push(cur); }
    else if (c === 'V') { const [y] = take(1); cur = [cur[0], rel ? cur[1] + y : y]; poly.points.push(cur); }
    else if (c === 'C') {
      const [x1,y1,x2,y2,x,y] = take(6), p0 = cur, p1 = point(x1,y1,rel), p2 = point(x2,y2,rel), p3 = point(x,y,rel);
      for (let k=1;k<=14;k++){const t=k/14,u=1-t;poly.points.push([u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]]);} cur=p3;
    } else if (c === 'Q') {
      const [x1,y1,x,y] = take(4), p0=cur,p1=point(x1,y1,rel),p2=point(x,y,rel);
      for(let k=1;k<=14;k++){const t=k/14,u=1-t;poly.points.push([u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]]);} cur=p2;
    } else throw new Error(`Unsupported command ${c}`);
  }
  if (poly) out.push(poly);
  return out;
}
for (const shape of art.shapes) {
  const subpaths = parsePath(shape.path), fill = rgb(shape.fill), stroke = shape.strokeVisible ? rgb(shape.stroke) : null;
  if (fill) for (const p of subpaths) fillPoly(p.points, fill);
  if (stroke) for (const p of subpaths) {
    for (let i=1;i<p.points.length;i++) strokeLine(p.points[i-1],p.points[i],shape.strokeWidth ?? 1,stroke);
    if (p.closed && p.points.length>2) strokeLine(p.points.at(-1),p.points[0],shape.strokeWidth ?? 1,stroke);
  }
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) { c ^= b; for (let k=0;k<8;k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([name,data])));
  return Buffer.concat([len,name,data,crc]);
}
const rows=Buffer.alloc(H*(1+W*3)); for(let y=0;y<H;y++)px.copy(rows,y*(1+W*3)+1,y*W*3,(y+1)*W*3);
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',(()=>{const b=Buffer.alloc(13);b.writeUInt32BE(W,0);b.writeUInt32BE(H,4);b[8]=8;b[9]=2;return b;})()),chunk('IDAT',zlib.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
await writeFile(output,png);
console.log(output);
