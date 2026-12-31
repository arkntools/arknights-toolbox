// Run with node scripts/test-tag-ocr.mjs. The fixtures only contain rectangle coordinates.
import assert from 'node:assert/strict';
import { minTagWidth, selectTagRects } from '../src/workers/tagOCR/layout.mjs';

const rect = (x, y, w = 229, h = 74) => ({ x, y, w, h });

// #322 uses a 2510 × 1156 phone. The two arrow pairs have nearly the same dimensions as tags.
const controls = [
  rect(186, 21, 260, 84),
  rect(838, 202, 233, 75),
  rect(1103, 202, 232),
  rect(835, 439, 230),
  rect(1098, 439, 232),
];
const tags = [rect(830, 579), rect(1099, 579), rect(1367, 579), rect(830, 694), rect(1099, 694)];
const cancel = rect(1652, 998, 251, 81);

for (const [width, height] of [
  [2510, 1156],
  [1280, 720],
  [1920, 1080],
  [3200, 1440],
]) {
  const scale = height / 1156;
  const convert = ({ x, y, w, h }) =>
    rect(
      Math.round((x - 1255) * scale + width / 2),
      Math.round(y * scale),
      Math.round(w * scale),
      Math.round(h * scale),
    );
  const candidates = [...controls, ...tags, cancel]
    .map(convert)
    .filter(r => r.w >= minTagWidth(width, height));
  assert.deepEqual(selectTagRects(candidates.reverse()), tags.map(convert));
}

// #118 contains just the five tags in a 432 × 120 crop.
const crop = [
  rect(22, 9, 114, 37),
  rect(156, 9, 114, 37),
  rect(290, 9, 114, 37),
  rect(22, 67, 114, 37),
  rect(156, 67, 114, 37),
];
assert.deepEqual(selectTagRects(crop.filter(r => r.w >= minTagWidth(432, 120))), crop);
assert.equal(minTagWidth(1280, 720), 128);
assert.equal(minTagWidth(1024, 768), 102.4);
assert.deepEqual(selectTagRects([]), []);
assert.deepEqual(selectTagRects(tags.slice(0, 4)), tags.slice(0, 4));
assert.deepEqual(selectTagRects([rect(0, 0, 98), rect(0, 50, 99), rect(0, 110, 140)]), [
  rect(0, 0, 98),
  rect(0, 50, 99),
]);

// Two misaligned rows must use the partial-selection fallback.
const misaligned = [...tags.slice(0, 4), rect(1099, 715), rect(1367, 694)];
assert.deepEqual(selectTagRects(misaligned), misaligned);
