import {useEffect, useRef} from 'react';
import {AuroraPreset} from '../types';

interface OrangeAuroraProps {
  speed?: number;
  intensity?: number;
  preset?: AuroraPreset;
  reducedMotion?: boolean;
}

interface PaletteStops {
  primary: [number, number, number];
  secondary: [number, number, number];
  highlight: [number, number, number];
  deep: [number, number, number];
}

const PALETTES: Record<AuroraPreset, PaletteStops> = {
  forest: {
    primary: [16, 128, 78],
    secondary: [10, 84, 52],
    highlight: [45, 175, 112],
    deep: [6, 52, 32],
  },
  monochrome: {
    primary: [215, 215, 222],
    secondary: [150, 150, 160],
    highlight: [248, 248, 252],
    deep: [90, 90, 98],
  },
  solaris: {
    primary: [255, 132, 52],
    secondary: [242, 96, 32],
    highlight: [255, 186, 118],
    deep: [185, 58, 16],
  },
  ember: {
    primary: [255, 102, 42],
    secondary: [215, 55, 22],
    highlight: [255, 158, 92],
    deep: [148, 32, 12],
  },
  apricot: {
    primary: [255, 156, 84],
    secondary: [245, 118, 56],
    highlight: [255, 212, 162],
    deep: [194, 78, 30],
  },
};

export function OrangeAurora({
  speed = 1.15,
  intensity = 0.85,
  preset = 'forest',
  reducedMotion = false,
}: OrangeAuroraProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({x: 0.5, y: 0.5, tx: 0.5, ty: 0.5});

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      pointerRef.current.tx = e.clientX / Math.max(window.innerWidth, 1);
      pointerRef.current.ty = e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener('pointermove', handleMove, {passive: true});
    return () => window.removeEventListener('pointermove', handleMove);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    let animId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr * 0.65));
      canvas.height = Math.max(1, Math.floor(height * dpr * 0.65));
    };

    resize();
    window.addEventListener('resize', resize);

    const palette = PALETTES[preset] ?? PALETTES.forest;
    let time = 12.4;
    let lastTs = performance.now();

    const drawRibbon = (
      cw: number,
      ch: number,
      t: number,
      opts: {
        baseX: number;
        baseY: number;
        angle: number;
        length: number;
        thickness: number;
        waveAmp: number;
        waveFreq: number;
        phase: number;
        driftX: number;
        driftY: number;
        color: [number, number, number];
        alpha: number;
      },
    ) => {
      const cx =
        cw * opts.baseX +
        Math.sin(t * opts.driftX + opts.phase) * cw * 0.22 +
        (pointerRef.current.x - 0.5) * cw * 0.07;
      const cy =
        ch * opts.baseY +
        Math.cos(t * opts.driftY + opts.phase * 1.3) * ch * 0.2 +
        (pointerRef.current.y - 0.5) * ch * 0.07;

      const cosA = Math.cos(opts.angle + Math.sin(t * 0.22 + opts.phase) * 0.26);
      const sinA = Math.sin(opts.angle + Math.sin(t * 0.22 + opts.phase) * 0.26);
      const nx = -sinA;
      const ny = cosA;

      const steps = 16;
      const halfLen = cw * opts.length * 0.5;
      const topPts: Array<[number, number]> = [];
      const botPts: Array<[number, number]> = [];

      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const s = (u - 0.5) * 2;
        const taper = Math.sin(u * Math.PI);

        const wave1 =
          Math.sin(u * Math.PI * opts.waveFreq + t * 0.8 + opts.phase) *
          ch *
          opts.waveAmp;
        const wave2 =
          Math.cos(u * Math.PI * (opts.waveFreq * 1.6) - t * 0.58 + opts.phase * 0.7) *
          ch *
          (opts.waveAmp * 0.52);

        const spineX = cx + cosA * s * halfLen + nx * (wave1 + wave2);
        const spineY = cy + sinA * s * halfLen + ny * (wave1 + wave2);

        const halfThick =
          ch *
          opts.thickness *
          (0.32 + 0.68 * taper) *
          (0.85 + 0.2 * Math.sin(t * 0.7 + u * 4 + opts.phase));

        topPts.push([spineX + nx * halfThick, spineY + ny * halfThick]);
        botPts.push([spineX - nx * halfThick, spineY - ny * halfThick]);
      }

      ctx.beginPath();
      ctx.moveTo(topPts[0][0], topPts[0][1]);
      for (let i = 1; i < topPts.length; i++) {
        const prev = topPts[i - 1];
        const curr = topPts[i];
        ctx.quadraticCurveTo(prev[0], prev[1], (prev[0] + curr[0]) * 0.5, (prev[1] + curr[1]) * 0.5);
      }
      const lastTop = topPts[topPts.length - 1];
      ctx.lineTo(lastTop[0], lastTop[1]);

      for (let i = botPts.length - 1; i >= 0; i--) {
        const curr = botPts[i];
        const next = botPts[Math.max(0, i - 1)];
        ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) * 0.5, (curr[1] + next[1]) * 0.5);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(
        cx,
        cy,
        ch * 0.02,
        cx,
        cy,
        Math.max(cw * opts.length * 0.52, ch * 0.45),
      );
      const [r, g, b] = opts.color;
      const a = Math.min(1, Math.max(0, opts.alpha * intensity));
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(a * 0.5).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = grad;
      ctx.fill();
    };

    const drawOrb = (
      cw: number,
      ch: number,
      t: number,
      opts: {
        baseX: number;
        baseY: number;
        rx: number;
        ry: number;
        freqX: number;
        freqY: number;
        phase: number;
        radius: number;
        color: [number, number, number];
        alpha: number;
      },
    ) => {
      const x =
        cw * opts.baseX +
        Math.sin(t * opts.freqX + opts.phase) * cw * opts.rx +
        (pointerRef.current.x - 0.5) * cw * 0.05;
      const y =
        ch * opts.baseY +
        Math.cos(t * opts.freqY + opts.phase * 1.15) * ch * opts.ry +
        (pointerRef.current.y - 0.5) * ch * 0.05;

      const rad = Math.max(cw, ch) * opts.radius;
      const [r, g, b] = opts.color;
      const a = Math.min(1, Math.max(0, opts.alpha * intensity));
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`);
      grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${(a * 0.42).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.08);
      lastTs = now;

      if (!prefersReduced) {
        time += dt * 0.44 * speed;
      }

      pointerRef.current.x += (pointerRef.current.tx - pointerRef.current.x) * 0.05;
      pointerRef.current.y += (pointerRef.current.ty - pointerRef.current.y) * 0.05;

      const cw = canvas.width;
      const ch = canvas.height;

      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'none';
      ctx.fillStyle = preset === 'forest' ? '#040605' : '#050506';
      ctx.fillRect(0, 0, cw, ch);

      ctx.globalCompositeOperation = 'screen';
      ctx.filter = `blur(${Math.round(Math.max(24, Math.min(cw, ch) * 0.065))}px)`;

      const isMono = preset === 'monochrome';
      const scale = isMono ? 0.52 : 1;

      drawOrb(cw, ch, time, {
        baseX: 0.52,
        baseY: 0.48,
        rx: 0.3,
        ry: 0.25,
        freqX: 0.42,
        freqY: 0.34,
        phase: 0.4,
        radius: 0.48,
        color: palette.deep,
        alpha: 0.38 * scale,
      });

      drawRibbon(cw, ch, time, {
        baseX: 0.52,
        baseY: 0.46,
        angle: -0.68,
        length: 1.45,
        thickness: 0.25,
        waveAmp: 0.14,
        waveFreq: 1.5,
        phase: 0.2,
        driftX: 0.38,
        driftY: 0.29,
        color: palette.primary,
        alpha: 0.32 * scale,
      });

      drawRibbon(cw, ch, time, {
        baseX: 0.44,
        baseY: 0.58,
        angle: 0.48,
        length: 1.35,
        thickness: 0.21,
        waveAmp: 0.16,
        waveFreq: 1.8,
        phase: 1.9,
        driftX: 0.32,
        driftY: 0.41,
        color: palette.secondary,
        alpha: 0.28 * scale,
      });

      drawRibbon(cw, ch, time, {
        baseX: 0.6,
        baseY: 0.36,
        angle: -0.32,
        length: 1.2,
        thickness: 0.16,
        waveAmp: 0.12,
        waveFreq: 2.1,
        phase: 3.7,
        driftX: 0.46,
        driftY: 0.35,
        color: palette.highlight,
        alpha: 0.22 * scale,
      });

      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      const vignette = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.5,
        Math.min(cw, ch) * 0.18,
        cw * 0.5,
        ch * 0.5,
        Math.max(cw, ch) * 0.78,
      );
      vignette.addColorStop(0, 'rgba(5, 5, 6, 0)');
      vignette.addColorStop(1, 'rgba(5, 5, 6, 0.58)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, cw, ch);

      if (!prefersReduced) {
        animId = requestAnimationFrame(renderFrame);
      }
    };

    animId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [speed, intensity, preset, reducedMotion]);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${
        preset === 'forest' ? 'bg-[#040605]' : 'bg-[#050506]'
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="h-full w-full object-cover opacity-95"
      />
    </div>
  );
}
