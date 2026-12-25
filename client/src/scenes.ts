import { nextRandom } from '../../core/src';

/** One backdrop per rank, from a bright shallow lagoon down to the abyss. */
interface Scene {
  water: [top: string, bottom: string];
  floor: string;
  rays: number;
  kelp: { count: number; height: number; color: string };
  rocks: number;
  fish: number;
  glow: boolean;
}

export const SCENES: Scene[] = [
  { water: ['#2aa7b8', '#0b4a66'], floor: '#b79c6b', rays: 8, kelp: { count: 16, height: 0.14, color: '#3f9d63' }, rocks: 3, fish: 9, glow: false },
  { water: ['#1b7f93', '#08344c'], floor: '#6d5b52', rays: 6, kelp: { count: 9, height: 0.2, color: '#b0617a' }, rocks: 12, fish: 6, glow: false },
  { water: ['#1d6b58', '#05241f'], floor: '#2f4a36', rays: 6, kelp: { count: 22, height: 0.75, color: '#2f7a3d' }, rocks: 5, fish: 5, glow: false },
  { water: ['#14477a', '#030c22'], floor: '#1b2a44', rays: 4, kelp: { count: 6, height: 0.22, color: '#1d5570' }, rocks: 9, fish: 14, glow: false },
  { water: ['#0a1030', '#010207'], floor: '#0c0d1c', rays: 0, kelp: { count: 8, height: 0.3, color: '#2a3f7a' }, rocks: 7, fish: 0, glow: true },
];

export function drawScene(ctx: CanvasRenderingContext2D, index: number, w: number, h: number, time: number) {
  const scene = SCENES[index] ?? SCENES[0]!;
  // The same seed every frame keeps everything in place.
  let seed = 1234 + index;
  const random = () => {
    const [value, next] = nextRandom(seed);
    seed = next;
    return value;
  };

  const water = ctx.createLinearGradient(0, 0, 0, h);
  water.addColorStop(0, scene.water[0]);
  water.addColorStop(1, scene.water[1]);
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, w, h);

  // Shafts of light drifting from the surface.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < scene.rays; i++) {
    const x = random() * w + Math.sin(time / 4000 + i * 2) * 60;
    const spread = 30 + random() * 90;
    const light = ctx.createLinearGradient(0, 0, 0, h * 0.85);
    light.addColorStop(0, `rgba(170,240,255,${0.07 + 0.04 * Math.sin(time / 1700 + i)})`);
    light.addColorStop(1, 'rgba(170,240,255,0)');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + spread * 0.5, 0);
    ctx.lineTo(x + spread * 2 - 120, h);
    ctx.lineTo(x - 120, h);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  for (let i = 0; i < scene.fish; i++) {
    const size = 5 + random() * 9;
    const speed = 0.012 + random() * 0.02;
    const x = ((random() * (w + 200) + time * speed) % (w + 200)) - 100;
    const y = h * (0.1 + random() * 0.6) + Math.sin(time / 900 + i) * 6;
    ctx.fillStyle = 'rgba(2,20,40,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, size * 1.7, size * 0.7, 0, 0, Math.PI * 2);
    ctx.moveTo(x - size * 1.4, y);
    ctx.lineTo(x - size * 2.6, y - size * 0.8);
    ctx.lineTo(x - size * 2.6, y + size * 0.8);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < scene.kelp.count; i++) {
    const x = random() * w;
    const tall = h * scene.kelp.height * (0.5 + random() * 0.5);
    const sway = Math.sin(time / 1500 + random() * 6) * (12 + tall * 0.06);
    ctx.strokeStyle = scene.kelp.color;
    ctx.fillStyle = scene.kelp.color;
    ctx.globalAlpha = 0.4 + random() * 0.4;
    ctx.lineWidth = 3 + random() * 5;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.quadraticCurveTo(x - sway, h - tall * 0.55, x + sway, h - tall);
    ctx.stroke();
    for (let leaf = 1; leaf <= Math.floor(tall / 45); leaf++) {
      const t = leaf / (Math.floor(tall / 45) + 1);
      const lx = x - 2 * (1 - t) * t * sway + t * t * sway;
      const side = leaf % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(lx + side * 12, h - tall * t, 14, 4.5, side * -0.6 + sway * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = scene.floor;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 80; x += 80) ctx.lineTo(x, h - 24 - random() * 26);
  ctx.lineTo(w, h);
  ctx.fill();
  for (let i = 0; i < scene.rocks; i++) {
    const x = random() * w;
    const r = 14 + random() * 46;
    ctx.fillStyle = scene.floor;
    ctx.beginPath();
    ctx.ellipse(x, h - 12, r * 1.3, r, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = `rgba(0,8,20,${0.2 + random() * 0.3})`;
    ctx.fill();
  }

  // Rising bubbles, or drifting lights in the abyss.
  for (let i = 0; i < (scene.glow ? 70 : 30); i++) {
    const speed = scene.glow ? 0.004 + random() * 0.008 : 0.015 + random() * 0.035;
    const y = h - ((random() * h + time * speed) % h);
    const x = random() * w + Math.sin(time / 1300 + i) * 10;
    const r = 1 + random() * (scene.glow ? 2 : 4);
    if (scene.glow) {
      const pulse = 0.35 + 0.35 * Math.sin(time / 800 + i * 1.7);
      ctx.fillStyle = `rgba(${i % 3 ? '110,230,255' : '190,140,255'},${pulse})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(220,248,255,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
