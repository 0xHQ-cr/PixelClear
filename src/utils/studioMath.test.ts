import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanvasFilterString,
  clampZoom,
  computeAspectDimensions,
  computeContainRect,
  computeCoverRect,
  createHistory,
  formatFileSize,
  pushHistory,
  redoHistory,
  undoHistory,
} from './studioMath';

test('computeAspectDimensions preserves original or maps presets', () => {
  assert.deepEqual(computeAspectDimensions(2400, 1600, 'original'), { width: 2400, height: 1600 });
  assert.deepEqual(computeAspectDimensions(2400, 1600, 'square'), { width: 1080, height: 1080 });
  assert.deepEqual(computeAspectDimensions(800, 800, 'youtube'), { width: 1920, height: 1080 });
  assert.deepEqual(computeAspectDimensions(800, 800, 'reels'), { width: 1080, height: 1920 });
  assert.deepEqual(computeAspectDimensions(800, 800, 'id'), { width: 1050, height: 1350 });
});

test('computeContainRect centers subject proportionally', () => {
  const rect = computeContainRect(1000, 500, 1000, 1000, 0);
  assert.equal(rect.width, 1000);
  assert.equal(rect.height, 500);
  assert.equal(rect.x, 0);
  assert.equal(rect.y, 250);
});

test('computeCoverRect fills target frame completely', () => {
  const rect = computeCoverRect(1000, 500, 1000, 1000);
  assert.equal(rect.width, 2000);
  assert.equal(rect.height, 1000);
  assert.equal(rect.x, -500);
  assert.equal(rect.y, 0);
});

test('clampZoom bounds zoom between 0.5 and 4.0', () => {
  assert.equal(clampZoom(0.1), 0.5);
  assert.equal(clampZoom(6.2), 4.0);
  assert.equal(clampZoom(1.25), 1.25);
  assert.equal(clampZoom(Number.NaN), 1);
});

test('formatFileSize formats KB and MB accurately', () => {
  assert.equal(formatFileSize(0), '0 KB');
  assert.equal(formatFileSize(45_000), '44 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});

test('buildCanvasFilterString handles warmth positive and negative', () => {
  assert.equal(
    buildCanvasFilterString({ brightness: 110, contrast: 105, saturation: 95, warmth: 0 }),
    'brightness(110%) contrast(105%) saturate(95%)'
  );
  assert.ok(
    buildCanvasFilterString({ brightness: 100, contrast: 100, saturation: 100, warmth: 20 }).includes('sepia(20%)')
  );
  assert.ok(
    buildCanvasFilterString({ brightness: 100, contrast: 100, saturation: 100, warmth: -20 }).includes('hue-rotate(')
  );
});

test('history stack push, undo, and redo operate immutably', () => {
  let stack = createHistory(1);
  stack = pushHistory(stack, 2);
  stack = pushHistory(stack, 3);
  assert.equal(stack.present, 3);
  stack = undoHistory(stack);
  assert.equal(stack.present, 2);
  stack = redoHistory(stack);
  assert.equal(stack.present, 3);
  stack = undoHistory(stack);
  stack = pushHistory(stack, 99);
  assert.equal(stack.future.length, 0);
  assert.equal(stack.present, 99);
});
