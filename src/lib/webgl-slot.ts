'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * One WebGL canvas per page at a time (Phase 3: the platform home has the hero and the mini
 * configurator; phones have tight GPU memory and a small context budget).
 *
 * Sections ask for the slot while they are on screen; the latest request wins. The current owner
 * is told to unmount its canvas first, and the slot passes on only after that canvas has really
 * lost its context (R3F releases it asynchronously after unmount), or after a fallback timeout.
 */

/** Upper bound for waiting on the old context to be released. */
const RELEASE_TIMEOUT_MS = 1500;

interface SlotState {
  owner: string | null;
  /** Owner that has been asked to unmount and whose context is not released yet. */
  releasing: string | null;
}

let state: SlotState = { owner: null, releasing: null };
/** Requesters in request order (latest last). */
const wanted: string[] = [];
const listeners = new Set<() => void>();

function set(next: SlotState) {
  state = next;
  for (const l of listeners) l();
}

function next() {
  const desired = wanted.at(-1) ?? null;
  if (state.releasing || desired === state.owner) return;
  if (state.owner === null) set({ owner: desired, releasing: null });
  else set({ owner: state.owner, releasing: state.owner });
}

function released(id: string) {
  if (state.releasing !== id) return;
  set({ owner: null, releasing: null });
  next();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const getSnapshot = () => state;
const SERVER_STATE: SlotState = { owner: null, releasing: null };
const getServerSnapshot = () => SERVER_STATE;

/** Test hook: resets the module state. */
export function resetWebglSlot() {
  state = { owner: null, releasing: null };
  wanted.length = 0;
}

/**
 * `want`: the section is (nearly) on screen. Returns whether it may mount its canvas now, and a
 * ref for the element that contains the canvas (used to detect the context release).
 */
export function useWebglSlot(id: string, want: boolean) {
  const slot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!want) return;
    wanted.push(id);
    next();
    return () => {
      const i = wanted.lastIndexOf(id);
      if (i >= 0) wanted.splice(i, 1);
      if (state.owner === id && !state.releasing) set({ owner: id, releasing: id });
      next();
    };
  }, [id, want]);

  const mounted = slot.owner === id && slot.releasing !== id;

  // When asked to release: watch the canvas for its context loss, then hand the slot on.
  const releasing = slot.releasing === id;
  useEffect(() => {
    if (!releasing) return;
    const canvas = container.current?.querySelector('canvas');
    const done = () => released(id);
    if (!canvas) {
      done();
      return;
    }
    canvas.addEventListener('webglcontextlost', done, { once: true });
    const timer = setTimeout(done, RELEASE_TIMEOUT_MS);
    return () => {
      canvas.removeEventListener('webglcontextlost', done);
      clearTimeout(timer);
    };
  }, [releasing, id]);

  return { mounted, container };
}

/** True while the referenced element is within `margin` of the viewport. */
export function useNearViewport<T extends Element>(margin = '200px', minVisible = 0) {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // `minVisible`: share of the element that must be in view (0 = any pixel).
    const io = new IntersectionObserver(
      ([entry]) =>
        setNear((entry?.isIntersecting ?? false) && (entry?.intersectionRatio ?? 0) >= minVisible),
      { rootMargin: margin, threshold: [0, minVisible] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin, minVisible]);
  return { ref, near };
}
