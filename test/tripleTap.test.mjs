import test from 'node:test';
import assert from 'node:assert/strict';
import { createTripleTapDetector } from '../lib/tripleTap.js';

function tap(detector, { downAt, upAt = downAt + 60, x = 100, y = 100, moveX = x, moveY = y, type = 'touch', id = 1, button = 0, isPrimary = true, ignored = false }) {
  detector.onPointerDown({ pointerId: id, isPrimary, pointerType: type, button, x, y, time: downAt, ignored });
  if (moveX !== x || moveY !== y) {
    detector.onPointerMove({ pointerId: id, x: moveX, y: moveY });
  }
  return detector.onPointerUp({ pointerId: id, isPrimary, pointerType: type, x: moveX, y: moveY, time: upAt, ignored });
}

test('opens on a normal triple-tap within a single second at the same spot', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 60, x: 100, y: 100 }), false);
  assert.equal(tap(d, { downAt: 260, upAt: 320, x: 112, y: 108 }), false);
  assert.equal(tap(d, { downAt: 520, upAt: 580, x: 92, y: 115 }), true);

  // Resets after opening so a 4th tap does not re-trigger immediately.
  assert.equal(tap(d, { downAt: 760, upAt: 820, x: 100, y: 100 }), false);
});

test('allows a steady human triple-click near the end of a second', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 70, type: 'mouse' }), false);
  assert.equal(tap(d, { downAt: 390, upAt: 460, type: 'mouse' }), false);
  assert.equal(tap(d, { downAt: 780, upAt: 850, type: 'mouse' }), true);
});

test('rejects taps spread across different seconds even if each gap is under 600ms', () => {
  const d = createTripleTapDetector();
  // Previously opened because 590ms <= 600ms between consecutive taps (total 1180ms).
  assert.equal(tap(d, { downAt: 0, upAt: 50 }), false);
  assert.equal(tap(d, { downAt: 590, upAt: 640 }), false);
  assert.equal(tap(d, { downAt: 1180, upAt: 1230 }), false);
});

test('rejects pause followed by double-tap even within total window', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 50 }), false);
  assert.equal(tap(d, { downAt: 550, upAt: 600 }), false);
  assert.equal(tap(d, { downAt: 720, upAt: 770 }), false);
  // A 3rd tap starting from the 550ms reset completes a real triple-tap.
  assert.equal(tap(d, { downAt: 900, upAt: 950 }), true);
});

test('rejects taps exceeding the 900ms total window even if gaps are under 450ms', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 100 }), false);
  assert.equal(tap(d, { downAt: 400, upAt: 500 }), false);
  assert.equal(tap(d, { downAt: 820, upAt: 920 }), false);
});

test('rejects taps spread across different spots on the screen', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, x: 50, y: 50 }), false);
  assert.equal(tap(d, { downAt: 200, x: 200, y: 50 }), false);
  assert.equal(tap(d, { downAt: 400, x: 320, y: 400 }), false);
});

test('rejects gradual drift beyond anchor radius', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, x: 100, y: 100 }), false);
  assert.equal(tap(d, { downAt: 200, x: 130, y: 100 }), false); // 30px from anchor
  assert.equal(tap(d, { downAt: 400, x: 160, y: 100 }), false); // 60px from anchor
});

test('rejects scrolls, drags, pointercancel, and long presses', () => {
  const d = createTripleTapDetector();
  // Drag / scroll movement
  assert.equal(tap(d, { downAt: 0, upAt: 50 }), false);
  assert.equal(tap(d, { downAt: 200, upAt: 250, moveY: 130 }), false);
  assert.equal(tap(d, { downAt: 400, upAt: 450 }), false);

  // Browser pointercancel during scroll
  const d2 = createTripleTapDetector();
  assert.equal(tap(d2, { downAt: 0, upAt: 50 }), false);
  d2.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', button: 0, x: 100, y: 100, time: 200 });
  d2.onPointerCancel();
  assert.equal(tap(d2, { downAt: 400, upAt: 450 }), false);

  // Long press
  const d3 = createTripleTapDetector();
  assert.equal(tap(d3, { downAt: 0, upAt: 50 }), false);
  assert.equal(tap(d3, { downAt: 200, upAt: 560 }), false);
  assert.equal(tap(d3, { downAt: 650, upAt: 700 }), false);
});

test('rejects interactive targets, secondary buttons, multi-touch, and mixed pointer types', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, ignored: true }), false);
  assert.equal(tap(d, { downAt: 200, ignored: true }), false);
  assert.equal(tap(d, { downAt: 400, ignored: true }), false);

  const d2 = createTripleTapDetector();
  assert.equal(tap(d2, { downAt: 0, type: 'mouse' }), false);
  assert.equal(tap(d2, { downAt: 200, type: 'mouse', button: 2 }), false);
  assert.equal(tap(d2, { downAt: 400, type: 'mouse' }), false);

  const d3 = createTripleTapDetector();
  assert.equal(tap(d3, { downAt: 0, type: 'touch' }), false);
  assert.equal(tap(d3, { downAt: 200, type: 'mouse' }), false);
  assert.equal(tap(d3, { downAt: 400, type: 'touch' }), false);

  const d4 = createTripleTapDetector();
  assert.equal(tap(d4, { downAt: 0, isPrimary: true }), false);
  d4.onPointerDown({ pointerId: 2, isPrimary: false, pointerType: 'touch', button: 0, x: 100, y: 100, time: 180 });
  assert.equal(tap(d4, { downAt: 360, isPrimary: true }), false);
});

test('ignores bounce events faster than minGapMs without advancing count', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 50, type: 'mouse' }), false);
  assert.equal(tap(d, { downAt: 60, upAt: 75, type: 'mouse' }), false); // bounce (25ms gap)
  assert.equal(tap(d, { downAt: 220, upAt: 270, type: 'mouse' }), false); // real 2nd tap
  assert.equal(tap(d, { downAt: 420, upAt: 470, type: 'mouse' }), true); // real 3rd tap
});

test('reset clears in-progress sequence', () => {
  const d = createTripleTapDetector();
  assert.equal(tap(d, { downAt: 0, upAt: 50 }), false);
  assert.equal(tap(d, { downAt: 200, upAt: 250 }), false);
  d.reset();
  assert.equal(tap(d, { downAt: 400, upAt: 450 }), false);
});
