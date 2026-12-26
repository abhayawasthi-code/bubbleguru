import { useEffect, useRef } from 'react';

/** Calls `frame(secondsSinceLast)` on every display frame while mounted. */
export function useFrameLoop(frame: (elapsed: number) => void) {
  const latest = useRef(frame);
  useEffect(() => {
    latest.current = frame;
  });
  useEffect(() => {
    let last = 0;
    let id = requestAnimationFrame(function tick(now: number) {
      latest.current(last ? (now - last) / 1000 : 0);
      last = now;
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, []);
}
