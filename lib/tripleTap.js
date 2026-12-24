export const TRIPLE_TAP_CONFIG = {
  requiredTaps: 3,
  // Total elapsed time from the first tap's pointerdown to the third tap's pointerup.
  totalWindowMs: 900,
  // Max allowed gap between consecutive tap completions so a pause + double-tap won't trigger.
  maxGapMs: 450,
  // Ignore contact bounce shorter than humanly possible between taps.
  minGapMs: 40,
  // All taps must stay within this radius of the first tap.
  maxDistancePx: 40,
  // Any movement beyond this cancels the tap (distinguishes taps from scrolls/drags).
  maxMovePx: 12,
  // Any press held longer than this cancels the tap (ignores long presses).
  maxHoldMs: 300,
};

export function createTripleTapDetector(options = {}) {
  const config = { ...TRIPLE_TAP_CONFIG, ...options };
  let active = null;
  let count = 0;
  let firstTime = 0;
  let lastTime = 0;
  let firstX = 0;
  let firstY = 0;
  let pointerType = null;

  const resetSequence = () => {
    count = 0;
    firstTime = 0;
    lastTime = 0;
    firstX = 0;
    firstY = 0;
    pointerType = null;
  };

  const reset = () => {
    active = null;
    resetSequence();
  };

  const startTap = (time, x, y, type) => {
    count = 1;
    firstTime = time;
    lastTime = time;
    firstX = x;
    firstY = y;
    pointerType = type;
  };

  const onPointerDown = ({ pointerId, isPrimary, pointerType: type, button = 0, x, y, time, ignored = false }) => {
    if (ignored || !isPrimary || (type === 'mouse' && button !== 0)) {
      reset();
      return;
    }
    if (active && active.pointerId !== pointerId) {
      reset();
      return;
    }
    active = { pointerId, type, x, y, time };
  };

  const onPointerMove = ({ pointerId, x, y }) => {
    if (!active || active.pointerId !== pointerId) return;
    if (Math.hypot(x - active.x, y - active.y) > config.maxMovePx) {
      reset();
    }
  };

  const onPointerCancel = () => {
    reset();
  };

  const onPointerUp = ({ pointerId, isPrimary, pointerType: type, x, y, time, ignored = false }) => {
    if (!active || active.pointerId !== pointerId) return false;
    const start = active;
    active = null;

    if (ignored || !isPrimary || start.type !== type) {
      resetSequence();
      return false;
    }

    const holdMs = time - start.time;
    const movePx = Math.hypot(x - start.x, y - start.y);
    if (holdMs < 0 || holdMs > config.maxHoldMs || movePx > config.maxMovePx) {
      resetSequence();
      return false;
    }

    if (count === 0) {
      startTap(start.time, start.x, start.y, type);
      lastTime = time;
      return false;
    }

    const gapMs = time - lastTime;
    if (gapMs < config.minGapMs) {
      return false;
    }

    const totalMs = time - firstTime;
    const distFromAnchor = Math.hypot(start.x - firstX, start.y - firstY);
    if (
      pointerType !== type ||
      gapMs > config.maxGapMs ||
      totalMs > config.totalWindowMs ||
      distFromAnchor > config.maxDistancePx
    ) {
      startTap(start.time, start.x, start.y, type);
      lastTime = time;
      return false;
    }

    count += 1;
    lastTime = time;
    if (count >= config.requiredTaps) {
      resetSequence();
      return true;
    }
    return false;
  };

  return { onPointerDown, onPointerMove, onPointerCancel, onPointerUp, reset };
}
