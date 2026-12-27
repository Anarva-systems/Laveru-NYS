export const LONG_PRESS_CONFIG = {
  // Hold duration in milliseconds before triggering.
  holdMs: 700,
  // Cancel if the pointer moves beyond this radius (scroll/swipe/drag).
  maxMovePx: 12,
};

export function createLongPressDetector(onTrigger, options = {}) {
  const config = { ...LONG_PRESS_CONFIG, ...options };
  const setTimer = options.setTimer ?? setTimeout;
  const clearTimer = options.clearTimer ?? clearTimeout;
  let active = null;
  let timerId = null;

  const cancel = () => {
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
    active = null;
  };

  const onPointerDown = ({ pointerId, isPrimary, pointerType, button = 0, x, y, ignored = false }) => {
    if (ignored || !isPrimary || (pointerType === 'mouse' && button !== 0)) {
      cancel();
      return;
    }
    cancel();
    active = { pointerId, x, y };
    timerId = setTimer(() => {
      timerId = null;
      active = null;
      onTrigger();
    }, config.holdMs);
  };

  const onPointerMove = ({ pointerId, x, y }) => {
    if (!active || active.pointerId !== pointerId) return;
    if (Math.hypot(x - active.x, y - active.y) > config.maxMovePx) {
      cancel();
    }
  };

  const onPointerUp = ({ pointerId }) => {
    if (active && active.pointerId === pointerId) {
      cancel();
    }
  };

  const onPointerCancel = () => {
    cancel();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, reset: cancel };
}
