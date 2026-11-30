import {useMemo} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {useReducedMotion} from './shared';

// Decorative hero backdrop: circuit-board traces routed on a grid. Like real
// copper they never cross or touch: every trace claims its cells plus a
// one-cell clearance, runs orthogonally with short 45° bends, and ends in vias.
const G = 24, COLS = 60, ROWS = 38, W = COLS * G, H = ROWS * G;
const DIRS: [number, number][] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

function rng(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

type Trace = {points: [number, number][]; length: number; pulse: boolean; dur: number; delay: number};

function layout(seed: number): Trace[] {
  const rand = rng(seed);
  const used = new Uint8Array(COLS * ROWS);
  // Stay around the hero card (top and right), clear of the headline and the stats row.
  const free = (c: number, r: number) => c >= 28 && r >= 1 && c < COLS - 1 && r < 24 && !used[r * COLS + c];
  const claim = (c: number, r: number) => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const cc = c + dc, rr = r + dr;
      if (cc >= 0 && rr >= 0 && cc < COLS && rr < ROWS) used[rr * COLS + cc] = 1;
    }
  };
  const traces: Trace[] = [];
  for (let attempt = 0; attempt < 400 && traces.length < 24; attempt++) {
    let c = 28 + Math.floor(rand() * (COLS - 29)), r = 1 + Math.floor(rand() * 22);
    if (!free(c, r)) continue;
    let dir = Math.floor(rand() * 4) * 2;
    const cells: [number, number][] = [[c, r]];
    // Cells of this trace are reserved only once it is accepted, so check against a local set too.
    const mine = new Set<number>([r * COLS + c]);
    const ok = (nc: number, nr: number) => {
      if (!free(nc, nr)) return false;
      // Keep clearance from cells claimed by other traces (the neighbour ring).
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (used[(nr + dr) * COLS + nc + dc]) return false;
      return true;
    };
    const segments = 3 + Math.floor(rand() * 4);
    for (let s = 0; s < segments; s++) {
      const diagonal = dir % 2 === 1;
      const run = diagonal ? 1 + Math.floor(rand() * 2) : 3 + Math.floor(rand() * 7);
      const [dc, dr] = DIRS[dir];
      let moved = 0;
      for (let k = 0; k < run; k++) {
        const nc = c + dc, nr = r + dr;
        if (!ok(nc, nr) || mine.has(nr * COLS + nc)) break;
        c = nc; r = nr; moved++;
        mine.add(r * COLS + c);
        cells.push([c, r]);
      }
      if (moved === 0) break;
      dir = (dir + (rand() < 0.5 ? 1 : 7)) % 8;
    }
    if (cells.length < 6) continue;
    cells.forEach(([cc, rr]) => claim(cc, rr));
    // Keep only the corners so paths stay clean.
    const points = cells.filter((p, i) => {
      if (i === 0 || i === cells.length - 1) return true;
      const [a, b] = cells[i - 1], [d, e] = cells[i + 1];
      return p[0] - a !== d - p[0] || p[1] - b !== e - p[1];
    }).map(([cc, rr]) => [cc * G, rr * G] as [number, number]);
    let length = 0;
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    traces.push({points, length, pulse: rand() < 0.3, dur: 2.8 + rand() * 3, delay: rand() * 5});
  }
  return traces;
}

export function Backdrop() {
  const reduced = useReducedMotion();
  const traces = useMemo(() => layout(612), []);
  return <VStack aria-hidden="true" style={{position: 'absolute', insetInline: 0, top: 0, height: '56rem', zIndex: -1, pointerEvents: 'none', overflow: 'hidden',
    backgroundImage: 'radial-gradient(ellipse 50% 45% at 76% 12%, color-mix(in srgb, var(--color-accent) 10%, transparent), transparent 72%)'}}>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin slice" width="100%" height="100%">
      <defs>
        <radialGradient id="pcb-fade" cx="0.72" cy="0.25" r="0.65">
          <stop offset="0" stopColor="white" /><stop offset="0.6" stopColor="white" stopOpacity="0.7" /><stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="pcb-mask"><rect width={W} height={H} fill="url(#pcb-fade)" /></mask>
      </defs>
      <g mask="url(#pcb-mask)" fill="none" stroke="var(--color-accent)" strokeLinejoin="round" strokeLinecap="round">
        {traces.map((t, i) => {
          const d = t.points.map(([x, y], k) => `${k ? 'L' : 'M'}${x} ${y}`).join('');
          const [sx, sy] = t.points[0], [ex, ey] = t.points[t.points.length - 1];
          return <g key={i}>
            <path d={d} strokeWidth="1.5" strokeOpacity="0.22" />
            <circle cx={sx} cy={sy} r="3" fill="var(--color-background-body)" strokeWidth="1.5" strokeOpacity="0.4" />
            <circle cx={ex} cy={ey} r="4.5" fill="var(--color-background-body)" strokeWidth="1.5" strokeOpacity="0.5" />
            {t.pulse && !reduced && <path d={d} strokeWidth="2" strokeOpacity="0.7" strokeDasharray={`40 ${Math.ceil(t.length + 80)}`} strokeDashoffset={t.length + 40}>
              <animate attributeName="stroke-dashoffset" from={t.length + 40} to={-40} dur={`${t.dur}s`} begin={`${t.delay}s`} repeatCount="indefinite" />
            </path>}
          </g>;
        })}
      </g>
    </svg>
  </VStack>;
}
