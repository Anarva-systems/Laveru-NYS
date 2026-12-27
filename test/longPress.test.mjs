import test from 'node:test';
import assert from 'node:assert/strict';
import { createLongPressDetector } from '../lib/longPress.js';

function fakeTimers() {
  let nextId = 1;
  const tasks = new Map();
  return {
    setTimer(fn, ms) {
      const id = nextId++;
      tasks.set(id, { fn, ms });
      return id;
    },
    clearTimer(id) {
      tasks.delete(id);
    },
    pending() {
      return tasks.size;
    },
    fireAll() {
      for (const [id, task] of [...tasks.entries()]) {
        tasks.delete(id);
        task.fn();
      }
    },
    lastDelay() {
      const all = [...tasks.values()];
      return all.length ? all[all.length - 1].ms : null;
    },
  };
}

test('triggers after holding steady for holdMs', () => {
  const t = fakeTimers();
  let fired = 0;
  const d = createLongPressDetector(() => fired++, { holdMs: 700, setTimer: t.setTimer, clearTimer: t.clearTimer });
  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  assert.equal(t.lastDelay(), 700);
  assert.equal(fired, 0);
  t.fireAll();
  assert.equal(fired, 1);
  assert.equal(t.pending(), 0);
});

test('cancels on early release, movement, pointercancel, and reset', () => {
  const t = fakeTimers();
  let fired = 0;
  const d = createLongPressDetector(() => fired++, { setTimer: t.setTimer, clearTimer: t.clearTimer });

  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  d.onPointerUp({ pointerId: 1 });
  assert.equal(t.pending(), 0);

  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  d.onPointerMove({ pointerId: 1, x: 100, y: 120 }); // 20px > 12px
  assert.equal(t.pending(), 0);

  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  d.onPointerCancel();
  assert.equal(t.pending(), 0);

  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  d.reset();
  assert.equal(t.pending(), 0);

  t.fireAll();
  assert.equal(fired, 0);
});

test('allows tiny finger wobble within maxMovePx', () => {
  const t = fakeTimers();
  let fired = 0;
  const d = createLongPressDetector(() => fired++, { setTimer: t.setTimer, clearTimer: t.clearTimer });
  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 100, y: 100 });
  d.onPointerMove({ pointerId: 1, x: 105, y: 106 }); // ~7.8px <= 12px
  t.fireAll();
  assert.equal(fired, 1);
});

test('ignores interactive targets, secondary buttons, and multi-touch', () => {
  const t = fakeTimers();
  let fired = 0;
  const d = createLongPressDetector(() => fired++, { setTimer: t.setTimer, clearTimer: t.clearTimer });

  d.onPointerDown({ pointerId: 1, isPrimary: true, pointerType: 'touch', x: 10, y: 10, ignored: true });
  d.onPointerDown({ pointerId: 2, isPrimary: true, pointerType: 'mouse', button: 2, x: 10, y: 10 });
  d.onPointerDown({ pointerId: 3, isPrimary: false, pointerType: 'touch', x: 10, y: 10 });
  assert.equal(t.pending(), 0);
  assert.equal(fired, 0);
});
