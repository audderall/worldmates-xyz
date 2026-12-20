import { useEffect, useRef, type ReactNode } from 'react';

// Animated ordered-dither pixels, adapted from GrayThrift's app/dither.tsx.
type Ramp = [number, number, number][];
const RAMPS: Record<string, Ramp[]> = {
  dark: [
    [[28, 28, 66], [45, 40, 105], [70, 56, 160], [102, 84, 214], [139, 124, 255]],
    [[24, 36, 78], [28, 58, 130], [36, 84, 190], [47, 107, 255], [110, 160, 255]],
    [[60, 30, 68], [105, 40, 115], [150, 50, 165], [193, 63, 209], [240, 174, 84]],
  ],
  light: [
    [[236, 247, 250], [215, 237, 243], [178, 222, 236], [110, 170, 226], [36, 84, 211]],
    [[236, 242, 252], [200, 216, 248], [130, 160, 232], [36, 84, 211], [20, 53, 126]],
    [[255, 246, 232], [253, 230, 194], [248, 207, 142], [240, 174, 84], [226, 140, 40]],
  ],
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const CELL = 10; // css px per pixel
// 3x3 pixel maths signs that float up through the lively version
const SIGNS = ['010111010', '000111000', '101010101', '111000111'];

/** `lively` moves faster, in taller waves, with maths signs rising out of them. */
export function Dither({ lively = false }: { lively?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!;
    let w = 0, h = 0, raf = 0, last = 0;
    const ptr = { x: -99, y: -99 };
    const size = () => {
      w = cv.width = Math.max(1, Math.ceil(cv.clientWidth / CELL));
      h = cv.height = Math.max(1, Math.ceil(cv.clientHeight / CELL));
    };
    const draw = (t: number) => {
      const img = ctx.createImageData(w, h);
      const time = t;
      if (lively) t *= 2.2;
      const ramps = RAMPS[document.documentElement.dataset.theme ?? 'dark'] ?? RAMPS.dark;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const b = BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5;
        const noise = 0.5 + 0.25 * Math.sin(x * 0.17 + t * 0.7 + Math.sin(y * 0.09 + t * 0.5) * 2) + 0.25 * Math.sin(y * 0.12 - t * 0.6 + Math.sin(x * 0.08 - t * 0.3) * 3);
        const edge = 1 - (h - 1 - y) / h; // solid at the bottom, gone at the top
        const near = Math.max(0, 1 - Math.hypot(x - ptr.x, y - ptr.y) / 5); // pixels swell under the pointer
        const swell = lively ? 0.22 * Math.sin(x * 0.11 - time * 2.4) : 0;
        const level = Math.min(5, Math.floor((edge * (1.3 + swell) * (0.5 + noise) - 0.1 + near * 0.85) * 5 + b));
        if (level < 1) continue;
        const ramp = Math.floor((x / w + 0.18 * Math.sin(t * 0.25 + y * 0.12 + x * 0.03)) * ramps.length + b);
        const [r, g, bl] = ramps[Math.max(0, Math.min(ramps.length - 1, ramp))][level - 1];
        img.data.set([r, g, bl, 255], (y * w + x) * 4);
      }
      if (lively) {
        for (let i = 0, count = Math.ceil(w / 9); i < count; i++) {
          const speed = 1.5 + ((i * 7) % 5) / 2;
          const sy = h - ((time * speed + i * 11) % (h + 3));
          const sx = Math.round((i * 9 + 3 + Math.sin(time + i) * 2) % w);
          const colour = ramps[i % ramps.length][4];
          [...SIGNS[i % SIGNS.length]].forEach((on, n) => {
            const x = sx + (n % 3), y = Math.round(sy) + Math.floor(n / 3);
            if (on === '1' && x < w && y >= 0 && y < h) img.data.set([...colour, 255], (y * w + x) * 4);
          });
        }
      }
      ctx.putImageData(img, 0, 0);
    };
    const move = (e: PointerEvent) => {
      const box = cv.getBoundingClientRect();
      ptr.x = ((e.clientX - box.left) / box.width) * w;
      ptr.y = ((e.clientY - box.top) / box.height) * h;
    };
    const loop = (ms: number) => {
      if (ms - last > 50) { last = ms; draw(ms / 1000); }
      raf = requestAnimationFrame(loop);
    };
    size(); // the first frame can run before the observer reports
    draw(0);
    const resized = new ResizeObserver(() => { size(); draw(last / 1000); });
    resized.observe(cv);
    // a theme switch repaints even when animation is off
    const themed = new MutationObserver(() => draw(last / 1000));
    themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      raf = requestAnimationFrame(loop);
      addEventListener('pointermove', move);
    }
    return () => { cancelAnimationFrame(raf); resized.disconnect(); themed.disconnect(); removeEventListener('pointermove', move); };
  }, [lively]);
  return <canvas ref={ref} className="dither" aria-hidden="true" />;
}

export function Banner({ title, children, lively }: { title: string; children?: ReactNode; lively?: boolean }) {
  return (
    <div className={lively ? 'banner lively' : 'banner'}>
      <Dither lively={lively} />
      <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
    </div>
  );
}
