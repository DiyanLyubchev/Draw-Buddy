import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const supported = new Map([['M', 2], ['L', 2], ['H', 1], ['V', 1], ['C', 6], ['Q', 4], ['S', 4], ['T', 2], ['Z', 0]]);
const tokenPattern = /[A-Za-z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g;
function assertPathIsRenderable(data, label) {
  const tokens = data.match(tokenPattern) ?? [];
  assert.ok(tokens.length, `${label} path is empty`);
  for (let i = 0; i < tokens.length;) {
    const command = tokens[i++].toUpperCase();
    assert.ok(supported.has(command), `${label} uses unsupported ${command}`);
    let values = 0;
    while (i < tokens.length && !/^[A-Za-z]$/.test(tokens[i])) { values++; i++; }
    const step = supported.get(command);
    assert.ok(step === 0 || values > 0 && values % step === 0, `${label}: ${command} has ${values} values`);
  }
  const nums = tokens.filter((token) => !/^[A-Za-z]$/.test(token)).map(Number);
  assert.ok(nums.every((n) => Number.isFinite(n) && n >= -2 && n <= 514), `${label} has points outside the 512 canvas`);
}

for (const slug of ['bunny', 'elephant']) {
  test(`${slug}: cumulative steps render and final preview is step five`, async () => {
    const dir = path.resolve(`assets/lessons/${slug}`);
    const steps = await Promise.all(Array.from({ length: 5 }, (_, i) => readFile(path.join(dir, `step_${String(i + 1).padStart(2, '0')}.json`), 'utf8').then(JSON.parse)));
    const final = JSON.parse(await readFile(path.join(dir, 'final_preview.json'), 'utf8'));
    assert.deepEqual(final, steps[4]);
    for (let i = 0; i < steps.length; i++) {
      assert.deepEqual(steps[i].shapes, final.shapes.slice(0, steps[i].shapes.length));
      assert.ok(steps[i].shapes.length > 0);
      for (const [j, shape] of steps[i].shapes.entries()) assertPathIsRenderable(shape.path, `${slug} step ${i + 1} shape ${j + 1}`);
    }
  });
}

test('bunny: face and legs occupy separate drawing areas', async () => {
  const art = JSON.parse(await readFile('assets/lessons/bunny/final_preview.json', 'utf8'));
  const parts = art.shapes.filter((shape) => shape.part === 'foreleg');
  const face = art.shapes.filter((shape) => shape.part === 'head');
  assert.equal(parts.length, 2);
  assert.equal(face.length, 1);
  const headNums = face[0].path.match(/[-+]?(?:\d*\.\d+|\d+)/g).map(Number);
  const headMaxY = Math.max(...headNums.filter((_, i) => i % 2 === 1));
  for (const leg of parts) {
    const nums = leg.path.match(/[-+]?(?:\d*\.\d+|\d+)/g).map(Number);
    const ys = nums.filter((_, i) => i % 2 === 1);
    assert.ok(Math.min(...ys) >= headMaxY + 25, 'foreleg overlaps the face area');
    assert.ok(Math.max(...ys) >= 390, 'foreleg does not reach the ground');
  }
});

test('elephant: lesson entry and all declared JSON assets exist', async () => {
  const dart = await readFile('lib/main.dart', 'utf8');
  const pubspec = await readFile('pubspec.yaml', 'utf8');
  assert.match(dart, /id: 7,[\s\S]{0,800}assets\/lessons\/elephant\/final_preview\.json/);
  assert.match(dart, /assets\/lessons\/elephant\/step_05\.json/);
  assert.match(pubspec, /- assets\/lessons\/elephant\//);
  for (const name of ['final_preview.json', ...Array.from({ length: 5 }, (_, i) => `step_${String(i + 1).padStart(2, '0')}.json`)]) {
    const data = JSON.parse(await readFile(path.resolve(`assets/lessons/elephant/${name}`), 'utf8'));
    assert.ok(data.shapes.length > 0, `${name} has no visible shapes`);
  }
});

test('visual preview renderer creates inspectable PNGs for both drawings', async () => {
  for (const slug of ['bunny', 'elephant']) {
    const output = path.join(os.tmpdir(), `drawapp-${slug}-test-preview.png`);
    execFileSync(process.execPath, ['tools/preview_lesson_art.mjs', slug, output]);
    const png = await readFile(output);
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.readUInt32BE(16), 512);
    assert.equal(png.readUInt32BE(20), 512);
  }
});
