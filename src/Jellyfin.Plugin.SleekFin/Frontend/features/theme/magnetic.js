// Primary controls lean towards a nearby mouse pointer and ease back when it leaves.
// Motion is written to the independent `translate` property so it composes with each control's own
// transform-based hover and press styles instead of replacing them.
const MAGNETIC_SELECTOR = [
  '.sleekfin-hero-button',
  '.sleekfin-hero .sleekfin-icon-button',
  '#itemDetailPage .sleekfin-button',
  '#itemDetailPage .sleekfin-details-action-control',
  '[data-sleekfin-header-proxy] > [data-sleekfin-header-item]',
].join(', ');
const PULL = 0.28;
const MAX_SHIFT = 6;
const EASE = 0.22;

const state = { active: null, moving: new Map(), frame: 0, finePointer: null };

const clamp = (value) => Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, value));

// TV and touch clients have no hover pointer, so the effect never engages there.
function enabled(event) {
  return event.pointerType === 'mouse' && state.finePointer?.matches !== false && !document.documentElement.classList.contains('layout-tv');
}

function step() {
  state.frame = 0;
  state.moving.forEach((motion, element) => {
    motion.x += (motion.targetX - motion.x) * EASE;
    motion.y += (motion.targetY - motion.y) * EASE;
    const settled = Math.abs(motion.targetX - motion.x) < 0.05 && Math.abs(motion.targetY - motion.y) < 0.05;
    if (settled && !motion.targetX && !motion.targetY) {
      element.style.removeProperty('translate');
      state.moving.delete(element);
      return;
    }
    if (settled) {
      motion.x = motion.targetX;
      motion.y = motion.targetY;
    }
    element.style.translate = `${motion.x.toFixed(2)}px ${motion.y.toFixed(2)}px`;
  });
  if (state.moving.size) state.frame = window.requestAnimationFrame(step);
}

function aim(element, x, y) {
  const motion = state.moving.get(element) || { x: 0, y: 0, targetX: 0, targetY: 0 };
  motion.targetX = x;
  motion.targetY = y;
  state.moving.set(element, motion);
  if (!state.frame) state.frame = window.requestAnimationFrame(step);
}

function release() {
  if (state.active) aim(state.active, 0, 0);
  state.active = null;
}

function onPointerMove(event) {
  if (!enabled(event)) return release();
  const target = event.target instanceof Element ? event.target.closest(MAGNETIC_SELECTOR) : null;
  if (target !== state.active) release();
  if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
  state.active = target;
  const rect = target.getBoundingClientRect();
  aim(target, clamp((event.clientX - rect.left - rect.width / 2) * PULL), clamp((event.clientY - rect.top - rect.height / 2) * PULL));
}

function onPointerOut(event) {
  if (!event.relatedTarget || !state.active?.contains(event.relatedTarget)) release();
}

export function startMagnetic() {
  if (state.finePointer) return;
  state.finePointer = typeof window.matchMedia === 'function' ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerout', onPointerOut, { passive: true });
  window.addEventListener('blur', release);
  window.addEventListener('scroll', release, { capture: true, passive: true });
}

export function stopMagnetic() {
  if (!state.finePointer) return;
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerout', onPointerOut);
  window.removeEventListener('blur', release);
  window.removeEventListener('scroll', release, { capture: true });
  window.cancelAnimationFrame(state.frame);
  state.moving.forEach((motion, element) => element.style.removeProperty('translate'));
  state.moving.clear();
  state.active = null;
  state.frame = 0;
  state.finePointer = null;
}
