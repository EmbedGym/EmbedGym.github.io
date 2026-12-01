import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Heading} from '@astryxdesign/core/Heading';
import {CircuitScene} from '../components/TaskAnimation';
import {LoadState} from '../components/ResearchUI';
import {card, useMedia, useReducedMotion} from '../home/shared';
import {type AvrTrace, fmt, fmtTime, hexAddr, instructionsAt, linePath, simAt, traceCell, useSafeboxTrace} from '../teaser/trace';
import {CodePath, REAL_BENCH, RealVideo, Waveform} from '../teaser/parts';

// Where the ATmega2560 sits in REAL_BENCH, as a fraction of the crop.
const CHIP = {x: 0.572, y: 0.215};
const PRESS = 3; // the fourth key: 1-2-3-4 opens the lock
const CHAPTERS = [
  {at: 0, title: 'A real Arduino Mega runs a keypad lock.'},
  {at: 0.16, title: 'EmbedGym emulates its chip.'},
  {at: 0.34, title: 'It runs the binary line by line.'},
  {at: 0.6, title: 'Instructions drive the pins.'},
  {at: 0.8, title: 'Same binary, same board behavior.'},
];
const WAVE_GROUPS = [
  {label: 'Keypad', pins: ['R1', 'R2', 'C1'], color: 'var(--embedgym-signal)'},
  {label: 'LCD', pins: ['E', 'RS', 'D4', 'D5', 'D6', 'D7'], color: 'var(--color-accent)'},
  {label: 'Relay', pins: ['RELAY'], color: 'var(--embedgym-verified)'},
];

const smooth = (a: number, b: number, p: number) => {const t = Math.max(0, Math.min(1, (p - a) / (b - a))); return t * t * (3 - 2 * t);};

export default function TeaserZoom() {
  const trace = useSafeboxTrace();
  if (!trace.data) return <LoadState error={trace.error} retry={trace.retry} />;
  return <Story trace={trace.data} />;
}

function Story({trace}: {trace: AvrTrace}) {
  const narrow = useMedia('(max-width: 56rem)');
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    const update = () => {
      const el = track.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setP(Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))));
    };
    update();
    addEventListener('scroll', update, {passive: true}); addEventListener('resize', update);
    return () => {removeEventListener('scroll', update); removeEventListener('resize', update);};
  }, []);

  const chapter = CHAPTERS.reduce((n, c, i) => (p >= c.at ? i : n), 0);
  const seg = trace.segments[PRESS];
  const path = useMemo(() => linePath(seg), [seg]);
  const wave = trace.waves[PRESS];
  // Scroll is the clock inside chapters 3 and 4: one key press, one sketch line per scroll step.
  const step = Math.round(smooth(0.37, 0.57, p) * (path.length - 1));
  const done = path.slice(0, step + 1);
  // Show the span where pins actually change, plus a margin.
  const waveSpan = Math.min(wave.cycles, wave.log[wave.log.length - 1][0] * 1.08);
  const waveCycle = smooth(0.62, 0.79, p) * waveSpan;
  const cyc = done.reduce((n, s) => n + s.cycles, 0);
  const firstPc = path[step].rows.find(r => r[0] >= 0)?.[0] ?? null;

  const zoom = smooth(0.14, 0.3, p);
  const realOpacity = 1 - smooth(0.24, 0.3, p);
  const chipIn = smooth(0.25, 0.31, p) * (1 - smooth(0.8, 0.84, p));
  const codeIn = smooth(0.33, 0.37, p) * (1 - smooth(0.58, 0.62, p));
  const waveIn = smooth(0.59, 0.63, p) * (1 - smooth(0.79, 0.82, p));
  const endIn = smooth(0.8, 0.85, p);

  return <VStack ref={track} style={{height: reduced ? 'auto' : '620vh', position: 'relative'}}>
    <VStack gap={4} style={{position: reduced ? 'static' : 'sticky', top: '4.5rem', height: 'calc(100vh - 6rem)'}}>
      <HStack gap={4} hAlign="between" vAlign="end" wrap="wrap">
        <Heading level={1} style={{transition: 'opacity 200ms'}}>{CHAPTERS[chapter].title}</Heading>
        <HStack gap={1.5} aria-hidden="true">{CHAPTERS.map((c, i) => <VStack key={i} style={{width: i === chapter ? 22 : 8, height: 8, borderRadius: 8, background: i <= chapter ? 'var(--color-accent)' : 'var(--embedgym-track)', transition: 'width 200ms'}} />)}</HStack>
      </HStack>
      <VStack style={{position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', ...card}}>
        {/* 1-2: the real board, then a push in on its microcontroller */}
        <Layer opacity={realOpacity}>
          <VStack style={{height: '100%', aspectRatio: `${REAL_BENCH.w} / ${REAL_BENCH.h}`, maxWidth: '100%', transform: `scale(${1 + zoom * 7})`, transformOrigin: `${CHIP.x * 100}% ${CHIP.y * 100}%`}}>
            <RealVideo crop={REAL_BENCH} loop autoPlay style={{height: '100%', borderRadius: 0}} />
          </VStack>
        </Layer>
        {/* 2-4: the emulated chip, carrying the program counter */}
        <Layer opacity={narrow && codeIn + waveIn > 0.5 ? 0 : chipIn} style={{justifyContent: codeIn + waveIn > 0.5 ? 'flex-start' : 'center', paddingInline: 'var(--spacing-6)'}}>
          <Chip pc={codeIn > 0.5 ? firstPc : null} cycle={codeIn > 0.5 ? seg.cycle + path[step].first : null} small={codeIn + waveIn > 0.5} />
        </Layer>
        {/* 3: the sketch and the instructions it compiled to, stepped by scrolling */}
        <Layer opacity={codeIn} style={{paddingInline: narrow ? 'var(--spacing-3)' : 'var(--spacing-6)', paddingInlineStart: narrow ? undefined : '13rem'}}>
          <VStack gap={3} style={{width: '100%'}}>
            <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
              <CodePath trace={trace} path={path} upTo={step} ranges={[[19, 31], [44, 66]]} columns={narrow ? 1 : 2} dense />
            </VStack>
            <HStack gap={6}>
              <Stat value={fmt(instructionsAt(trace, seg.t) + done.reduce((n, s) => n + s.instructions, 0))} label="instructions executed" />
              <Stat value={`+${fmtTime(cyc)}`} label="since the key was read" />
            </HStack>
          </VStack>
        </Layer>
        {/* 4: what those instructions did to the pins, from the same run */}
        <Layer opacity={waveIn} style={{paddingInline: narrow ? 'var(--spacing-3)' : 'var(--spacing-6)', paddingInlineStart: narrow ? undefined : '13rem'}}>
          <VStack gap={2} style={{width: '100%'}}>
            <Waveform trace={trace} wave={wave} span={waveSpan} cycle={waveCycle} groups={WAVE_GROUPS} width={720} />
            <HStack gap={4} hAlign="between"><Text type="code" size="sm" color="secondary">key 4 pressed</Text><Text type="code" size="sm" color="secondary" hasTabularNumbers>{(waveCycle / 16000).toFixed(2)} ms</Text></HStack>
          </VStack>
        </Layer>
        {/* 5: emulated and real, side by side, on one clock */}
        <Layer opacity={endIn} style={{padding: narrow ? 'var(--spacing-3)' : 'var(--spacing-5)'}}>
          {endIn > 0.05 && <SideBySide trace={trace} narrow={narrow} />}
        </Layer>
      </VStack>
    </VStack>
  </VStack>;
}

function Layer({opacity, style, children}: {opacity: number; style?: CSSProperties; children: React.ReactNode}) {
  return <HStack hAlign="center" vAlign="center" style={{position: 'absolute', inset: 0, opacity, pointerEvents: opacity > 0.5 ? 'auto' : 'none', visibility: opacity < 0.01 ? 'hidden' : 'visible', ...style}}>{children}</HStack>;
}

function Stat({value, label}: {value: string; label: string}) {
  return <VStack gap={0.5}>
    <Text type="code" size="lg" weight="semibold" hasTabularNumbers style={{letterSpacing: '-0.02em'}}>{value}</Text>
    <Text type="code" size="sm" color="secondary">{label}</Text>
  </VStack>;
}

/** A TQFP-100 ATmega2560, drawn; the program counter and cycle count tick inside it. */
function Chip({pc, wait, cycle, small}: {pc: number | null; wait?: boolean; cycle: number | null; small: boolean}) {
  const pins = Array.from({length: 25}, (_, i) => 22 + i * 6.3);
  return <svg viewBox="0 0 200 200" role="img" aria-label="Emulated ATmega2560" style={{width: small ? '10.5rem' : 'min(26rem, 60vh)', transition: 'width 300ms', flexShrink: 0}}>
    {pins.map(o => <g key={o} style={{fill: 'var(--embedgym-slate-2)'}}>
      <rect x={o - 1.4} y={4} width={2.8} height={14} rx={0.8} /><rect x={o - 1.4} y={182} width={2.8} height={14} rx={0.8} />
      <rect x={4} y={o - 1.4} width={14} height={2.8} rx={0.8} /><rect x={182} y={o - 1.4} width={14} height={2.8} rx={0.8} />
    </g>)}
    <rect x={18} y={18} width={164} height={164} rx={6} style={{fill: 'var(--color-text-primary)'}} />
    <circle cx={34} cy={34} r={4} style={{fill: 'var(--embedgym-slate-3)'}} />
    <text x={100} y={cycle == null ? 104 : 72} textAnchor="middle" style={{fill: 'white', fontSize: 15, fontWeight: 600, fontFamily: 'var(--font-family-code)'}}>ATmega2560</text>
    {cycle != null && <>
      <text x={100} y={108} textAnchor="middle" style={{fill: wait ? 'var(--embedgym-slate-2)' : 'var(--embedgym-blue-2)', fontSize: 22, fontWeight: 600, fontFamily: 'var(--font-family-code)'}}>{pc != null ? hexAddr(pc) : wait ? '⏸ wait' : '↳ call'}</text>
      <text x={100} y={128} textAnchor="middle" style={{fill: 'var(--embedgym-slate-2)', fontSize: 9, fontFamily: 'var(--font-family-code)'}}>{pc != null ? 'PC' : wait ? 'busy loop' : 'library'}</text>
      <text x={100} y={152} textAnchor="middle" style={{fill: 'white', fontSize: 10, fontFamily: 'var(--font-family-code)'}}>cycle {fmt(cycle)}</text>
    </>}
  </svg>;
}

function SideBySide({trace, narrow}: {trace: AvrTrace; narrow: boolean}) {
  const video = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);
  const cell = useMemo(() => traceCell(trace), [trace]);
  useEffect(() => {
    const v = video.current!;
    void v.play().catch(() => {});
    let raf = 0;
    const tick = () => {setT(v.currentTime); raf = requestAnimationFrame(tick);};
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <HStack gap={4} vAlign="center" wrap={narrow ? 'wrap' : 'nowrap'} style={{width: '100%'}}>
    <VStack gap={2} style={{flex: narrow ? '1 1 100%' : `${590 / 288} 1 0`, minWidth: 0}}>
      <Text type="code" size="sm" weight="semibold" color="secondary">EMBEDGYM · {trace.emulator}</Text>
      <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
        <CircuitScene task="safebox_display" target="atmega2560_arduino" cell={cell} paused time={simAt(trace, t)} />
      </VStack>
    </VStack>
    <VStack gap={2} style={{flex: narrow ? '1 1 100%' : `${REAL_BENCH.w / REAL_BENCH.h} 1 0`, minWidth: 0}}>
      <Text type="code" size="sm" weight="semibold" color="secondary">REAL · ARDUINO MEGA 2560</Text>
      <RealVideo ref={video} crop={REAL_BENCH} loop />
    </VStack>
  </HStack>;
}
