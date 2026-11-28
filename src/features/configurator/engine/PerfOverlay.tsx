import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useState } from 'react';

/**
 * Performance overlay for device measurements (PLAN §9), enabled with `?perf=1` in development and
 * on previews only (the page decides). While it is on, the canvas renders continuously so fps means
 * "frames the device sustains", not "frames that were needed".
 *
 * PerfProbe (inside the Canvas) records frame timestamps and renderer.info into a plain object;
 * PerfHud (DOM) reads it 4×/s, so measuring does not add React renders per frame.
 */

const WINDOW_MS = 10_000;

export interface PerfSnapshot {
  fps1s: number;
  fps10s: number;
  /** 95th percentile frame time over the last 10 s, in ms. */
  p95ms: number;
  calls: number;
  triangles: number;
  dpr: number;
  /** Seconds of data in the 10 s window (less right after load). */
  windowS: number;
}

/** Frame timestamps of the last 10 s plus the latest renderer.info numbers. Mutated per frame. */
export class PerfRecorder {
  readonly times: number[] = [];
  calls = 0;
  triangles = 0;
  dpr = 1;

  record(now: number, calls: number, triangles: number, dpr: number) {
    this.times.push(now);
    while (this.times.length && this.times[0]! < now - WINDOW_MS) this.times.shift();
    this.calls = calls;
    this.triangles = triangles;
    this.dpr = dpr;
  }

  clear() {
    this.times.length = 0;
  }
}

declare global {
  interface Window {
    __perf?: { snapshot(): PerfSnapshot; reset(): void };
  }
}

export const createPerfRecorder = () => new PerfRecorder();

export function perfSnapshot(r: PerfRecorder, now = performance.now()): PerfSnapshot {
  const t = r.times;
  const inLast = (ms: number) => t.filter((x) => x > now - ms).length;
  const span = t.length > 1 ? (t[t.length - 1]! - t[0]!) / 1000 : 0;
  const deltas: number[] = [];
  for (let i = 1; i < t.length; i++) deltas.push(t[i]! - t[i - 1]!);
  deltas.sort((a, b) => a - b);
  const p95 = deltas.length
    ? deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95))]!
    : 0;
  return {
    fps1s: inLast(1000),
    fps10s: span > 0 ? (t.length - 1) / span : 0,
    p95ms: p95,
    calls: r.calls,
    triangles: r.triangles,
    dpr: r.dpr,
    windowS: span,
  };
}

/** Inside <Canvas>. useFrame runs before the render, so renderer.info holds the previous frame. */
export function PerfProbe({ recorder }: { recorder: PerfRecorder }) {
  const gl = useThree((s) => s.gl);

  useFrame(() => {
    recorder.record(
      performance.now(),
      gl.info.render.calls,
      gl.info.render.triangles,
      gl.getPixelRatio(),
    );
  });

  useEffect(() => {
    window.__perf = {
      snapshot: () => perfSnapshot(recorder),
      reset: () => recorder.clear(),
    };
    return () => {
      delete window.__perf;
    };
  }, [recorder]);

  return null;
}

const fmt = (n: number, digits = 0) => n.toFixed(digits);

/** Outside <Canvas>, over it. */
export function PerfHud({ recorder }: { recorder: PerfRecorder }) {
  const [s, setS] = useState<PerfSnapshot | null>(null);
  useEffect(() => {
    const id = setInterval(() => setS(perfSnapshot(recorder)), 250);
    return () => clearInterval(id);
  }, [recorder]);
  if (!s) return null;

  return (
    <dl
      aria-label="Performance"
      className="pointer-events-none absolute top-2 left-2 z-10 grid grid-cols-[auto_auto] gap-x-3 rounded-md bg-black/75 px-3 py-2 font-mono text-[11px] leading-4 text-white tabular-nums"
    >
      <dt className="text-neutral-400">fps 1s</dt>
      <dd>{fmt(s.fps1s)}</dd>
      <dt className="text-neutral-400">fps 10s</dt>
      <dd>
        {fmt(s.fps10s, 1)}
        {s.windowS < 9.5 && <span className="text-neutral-500"> ({fmt(s.windowS)}s)</span>}
      </dd>
      <dt className="text-neutral-400">p95 ms</dt>
      <dd>{fmt(s.p95ms, 1)}</dd>
      <dt className="text-neutral-400">calls</dt>
      <dd>{s.calls}</dd>
      <dt className="text-neutral-400">tris</dt>
      <dd>{s.triangles.toLocaleString('en-US')}</dd>
      <dt className="text-neutral-400">dpr</dt>
      <dd>{fmt(s.dpr, 2)}</dd>
    </dl>
  );
}
