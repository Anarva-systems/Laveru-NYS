'use client';
import { useEffect, useRef, useState } from 'react';
import playLoom from '../lib/loomScene';
import playCricket from '../lib/cricketScene';

// Handloom first, then cricket and the logo, then the page underneath. Shown once per visit; tap to skip.
export default function Intro() {
  const [scene, setScene] = useState(0);              // 0 handloom, 1 cricket, 2 done
  const canvas = useRef(null);

  useEffect(() => {
    try { if (sessionStorage.getItem('intro-seen')) setScene(2); } catch {}
  }, []);

  useEffect(() => {
    if (scene === 2) {
      try { sessionStorage.setItem('intro-seen', '1'); } catch {}
      return;
    }
    const play = scene === 0 ? playLoom : playCricket;
    return play(canvas.current, () => setScene(scene + 1));
  }, [scene]);

  if (scene === 2) return null;
  const next = () => setScene((s) => s + 1);
  const skipAll = () => setScene(2);
  return (
    <div className="intro">
      <canvas ref={canvas} tabIndex={0} autoFocus onClick={next}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); skipAll(); } }}
        role="img" aria-label="Opening animation: a handloom, then a cricket shot and the Laveru NYS logo. Use the Skip button or press Enter to skip." />
      <button type="button" className="btn intro-skip" onClick={skipAll} aria-label="Skip opening animation">
        Skip <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
