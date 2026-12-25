import { useEffect, useRef } from 'react';
import { drawScene } from './scenes';

/** The full-window scene. With reduced effects it is drawn once and holds still. */
export function Backdrop({ rank, still }: { rank: number; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d')!;
    let frame = 0;
    let last = -Infinity;
    const paint = (time: number) => drawScene(ctx, rank, element.width, element.height, time);
    const resize = () => {
      element.width = window.innerWidth;
      element.height = window.innerHeight;
      paint(last > 0 ? last : 0);
    };
    // 30 frames a second is plenty for slow water and leaves time for the game.
    const loop = (time: number) => {
      if (time - last >= 32) {
        last = time;
        paint(time);
      }
      frame = requestAnimationFrame(loop);
    };
    resize();
    window.addEventListener('resize', resize);
    if (!still) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [rank, still]);

  return <canvas ref={canvas} className="backdrop" aria-hidden="true" />;
}
