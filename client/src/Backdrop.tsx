import { useEffect, useRef } from 'react';
import { drawScene } from './scenes';
import type { GridTheme } from './themes';
import { drawRetroScene } from './themes/retro';
import { drawMountainScene } from './themes/mountain';

/** The full-window scene. With reduced effects it is drawn once and holds still.
 * `grid` is set during a game: Mountain and Retro have their own still scenes and Void is plain black. */
export function Backdrop({ rank, grid, still }: { rank: number; grid?: GridTheme; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d')!;
    let frame = 0;
    let last = -Infinity;
    const paint = (time: number) => {
      if (grid === 'mountain') return drawMountainScene(ctx, element.width, element.height);
      if (grid === 'retro') return drawRetroScene(ctx, element.width, element.height);
      if (grid !== 'void') return drawScene(ctx, rank, element.width, element.height, time);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, element.width, element.height);
    };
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
    if (!still && grid !== 'mountain' && grid !== 'void' && grid !== 'retro') frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [rank, grid, still]);

  return <canvas ref={canvas} className="backdrop" aria-hidden="true" />;
}
