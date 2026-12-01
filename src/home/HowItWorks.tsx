import {useEffect, useMemo, useRef, useState, type KeyboardEvent} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Slider} from '@astryxdesign/core/Slider';
import {type Catalog, type TaskDetail, useData} from '../data';
import {TaskAnimation} from '../components/TaskAnimation';
import {PartArt} from '../components/HardwareArt';
import {Choice, FigureFrame, MEDIA, SectionHead, card, rise, useReducedMotion, useReveal} from './shared';

type RegionId = 'mcu' | 'parts' | 'circuit' | 'network' | 'set' | 'do' | 'read' | 'clock' | 'bench';
// Boxes in the architecture figure's own 1454 × 608 coordinate space.
const REGIONS: {id: RegionId; label: string; line: string; example?: string; box: [number, number, number, number]}[] = [
  {id: 'mcu', label: 'MCU emulators', line: 'Runs compiled binaries on avr8js, QEMU, and Renode.', box: [32, 92, 540, 150]},
  {id: 'parts', label: 'Peripherals', line: '41 simulated sensors, displays, and actuators.', box: [32, 282, 540, 78]},
  {id: 'circuit', label: 'Circuit solver', line: 'Simulates analog circuits like resistors and knobs.', box: [32, 376, 540, 78]},
  {id: 'network', label: 'Networking', line: 'Simulated WiFi, MQTT, and BLE endpoints.', box: [32, 470, 540, 106]},
  {id: 'set', label: 'set', line: 'Change a sensor value at a chosen time.', example: '2s   set gas.voltage = 2', box: [640, 92, 476, 151]},
  {id: 'do', label: 'do', line: 'Trigger an input like a button press or BLE event.', example: '0.5s do button.down', box: [640, 259, 476, 151]},
  {id: 'read', label: 'read', line: 'Inspect pin, LED, or screen output.', example: '1s   read lcd.row0 → "23.7 C"', box: [640, 425, 476, 151]},
  {id: 'clock', label: 'Virtual clock', line: 'Shared millisecond clock across all boards.', box: [1168, 16, 270, 318]},
  {id: 'bench', label: 'Benchmark', line: '598 tasks graded automatically on hardware behavior.', box: [1168, 358, 270, 234]},
];
const BOARD_INFO = [
  {mcu: 'ATmega328P', img: 'arduino-uno.svg', emulator: 'avr8js'},
  {mcu: 'ATmega2560', img: 'arduino-mega.svg', emulator: 'avr8js'},
  {mcu: 'ESP32-S3', img: 'esp32-s3.svg', emulator: 'QEMU'},
  {mcu: 'nRF52840', img: 'nrf52840-dk.svg', emulator: 'Renode'},
];

export function HowItWorks({catalog}: {catalog: Catalog}) {
  const [region, setRegion] = useState<RegionId | null>(null);
  const [archRef, archSeen] = useReveal<HTMLDivElement>();
  return <VStack gap={8}>
    <SectionHead kicker="Architecture" title="How EmbedGym works" />
    <VStack ref={archRef} padding={4} style={{...card, position: 'relative', ...rise(archSeen)}} onMouseLeave={() => setRegion(null)}>
      <ArchFigure region={region} onSelect={setRegion} />
      <RegionDetail region={region} catalog={catalog} />
    </VStack>
  </VStack>;
}

function ArchFigure({region, onSelect}: {region: RegionId | null; onSelect: (id: RegionId | null) => void}) {
  const sel = REGIONS.find(r => r.id === region);
  const key = (id: RegionId) => (e: KeyboardEvent) => {if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); onSelect(id);}};
  return <VStack style={{position: 'relative', width: '100%', aspectRatio: '1454 / 608'}}>
    <img src={`${MEDIA}architecture.svg`} alt="EmbedGym architecture: hardware emulation, hardware CLI, virtual clock and benchmark" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
    <svg viewBox="0 0 1454 608" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} role="group" aria-label="Architecture blocks">
      {sel && <path d={`M0 0H1454V608H0Z M${sel.box[0] - 6} ${sel.box[1] - 6}h${sel.box[2] + 12}v${sel.box[3] + 12}h${-sel.box[2] - 12}Z`} fillRule="evenodd" fill="white" fillOpacity="0.55" pointerEvents="none" />}
      {REGIONS.map(r => {
        const [rx, ry, rw, rh] = r.box;
        const active = r.id === region;
        return <rect key={r.id} x={rx - 6} y={ry - 6} width={rw + 12} height={rh + 12} rx="14" tabIndex={0} role="button" aria-label={r.label} aria-pressed={active}
          fill="transparent" stroke={active ? 'var(--color-accent)' : 'transparent'} strokeWidth="3"
          style={{cursor: 'pointer', outline: 'none', filter: active ? 'drop-shadow(0 6px 16px color-mix(in srgb, var(--color-accent) 35%, transparent))' : 'none'}}
          onMouseEnter={() => onSelect(r.id)} onFocus={() => onSelect(r.id)} onBlur={() => onSelect(null)} onKeyDown={key(r.id)} />;
      })}
    </svg>
  </VStack>;
}

function RegionDetail({region, catalog}: {region: RegionId | null; catalog: Catalog}) {
  const r = REGIONS.find(x => x.id === region);
  const peripherals = catalog.components.filter(c => c.kind === 'peripheral');
  let visual = null;
  if (region === 'mcu') visual = <HStack gap={6} wrap="wrap">{BOARD_INFO.map(b => <VStack key={b.mcu} gap={1} hAlign="center">
    <img src={`${import.meta.env.BASE_URL}boards/${b.img}`} alt="" style={{height: '3.2rem', objectFit: 'contain'}} />
    <Text size="sm" weight="medium">{b.mcu}</Text><Text type="code" size="sm" color="secondary">{b.emulator}</Text>
  </VStack>)}</HStack>;
  if (region === 'parts') visual = <HStack gap={2} wrap="wrap" vAlign="center">
    {peripherals.slice(0, 16).map(p => <PartArt key={p.id} id={p.id} height="2.6rem" maxWidth="4rem" label={p.name} />)}
  </HStack>;
  if (!r) return null;
  // Float over the half of the figure the hovered block is not in.
  const below = r.box[1] < 300;
  return <HStack gap={5} wrap="wrap" vAlign="center" padding={4} role="status"
    style={{position: 'absolute', insetInline: 'var(--spacing-6)', [below ? 'bottom' : 'top']: 'var(--spacing-6)', pointerEvents: 'none', zIndex: 2,
      ...card, boxShadow: 'var(--shadow-high)'}}>
    <VStack gap={1} style={{flex: '1 1 16rem'}}>
      <Text type="code" size="sm" color="accent" weight="semibold" style={{textTransform: 'uppercase', letterSpacing: '0.06em'}}>{r.label}</Text>
      <Text type="large" textWrap="pretty">{r.line}</Text>
    </VStack>
    {visual}
  </HStack>;
}

/* ---------- a hidden test, played on the virtual clock ---------- */
const PLAY_TASKS = [
  {id: 'photoresistor_nightlight', label: 'Nightlight'},
  {id: 'safebox_display', label: 'Keypad safe'},
  {id: 'dht11_read', label: 'DHT11'},
  {id: 'hcsr04_find_distance', label: 'Sonar'},
];
type Entry = {at: number; verb: 'set' | 'do' | 'expect' | 'parse'; text: string};
const VERB_COLOR: Record<Entry['verb'], string> = {set: 'var(--embedgym-signal)', do: 'var(--embedgym-signal)', expect: 'var(--embedgym-verified)', parse: 'var(--color-text-secondary)'};

export function GradingPlayer({fixedTask, target = 'atmega328p_arduino'}: {fixedTask?: string; target?: string} = {}) {
  const [picked, setTask] = useState(PLAY_TASKS[0].id);
  const task = fixedTask ?? picked;
  const detail = useData<TaskDetail>(`tasks/${task}.json`);
  const reduced = useReducedMotion();
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const entries = useMemo<Entry[]>(() => {
    const variant = detail.data?.variants[target] ?? Object.values(detail.data?.variants ?? {})[0];
    return (variant?.tests ?? []).filter(x => typeof x.at === 'number').map(x => {
      const v = (['set', 'do', 'expect', 'parse'] as const).find(k => k in x)!;
      return {at: x.at as number, verb: v, text: String(x[v])};
    }).filter(e => e.verb);
  }, [detail.data, target]);
  const end = (entries.at(-1)?.at ?? 0) + 600;
  useEffect(() => {setT(0); setPlaying(!reduced);}, [task, target, reduced]);
  useEffect(() => {
    if (!playing || !entries.length) return;
    let raf = 0, last = 0;
    const tick = (now: number) => {
      if (last) setT(v => {const n = v + (now - last); if (n >= end) {setPlaying(false); return end;} return n;});
      last = now; raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, end, entries.length]);
  const current = entries.reduce((c, e, i) => e.at <= t ? i : c, -1);
  useEffect(() => {
    const box = list.current, row = box?.querySelector<HTMLElement>(`[data-row="${current}"]`);
    if (box && row) box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight / 2);
  }, [current]);
  return <FigureFrame title={fixedTask ? 'Automated test' : 'Automated grading'}
    controls={fixedTask ? undefined : <Choice label="Task" value={task} onChange={setTask} options={PLAY_TASKS.map(p => ({value: p.id, label: p.label}))} />}>
    <Grid columns={{minWidth: 300, max: 2}} gap={6}>
      <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
        <TaskAnimation key={`${task}/${target}`} task={task} target={target} compact bare />
      </VStack>
      <VStack gap={3} style={{minWidth: 0}}>
        <HStack gap={2} vAlign="center">
          <Button size="sm" label={playing ? 'Pause' : t >= end ? 'Replay' : 'Play'} variant="secondary" onClick={() => {if (t >= end) setT(0); setPlaying(p => !p);}} />
          <VStack style={{flex: 1}}><Slider label="Time" isLabelHidden min={0} max={end} step={10} value={Math.round(t)} valueDisplay="none" onChange={(v: number) => {setPlaying(false); setT(v);}} /></VStack>
          <Text type="code" size="sm" hasTabularNumbers>{(t / 1000).toFixed(1)} s</Text>
        </HStack>
        <VStack ref={list} gap={0.5} padding={1} style={{position: 'relative', maxHeight: '17rem', overflowY: 'auto', background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          {entries.map((e, i) => {
            const past = e.at <= t;
            return <HStack key={i} data-row={i} gap={3} paddingBlock={1} paddingInline={2} vAlign="center"
              style={{background: i === current ? 'var(--color-background-card)' : undefined, boxShadow: i === current ? 'var(--embedgym-card-shadow)' : undefined, borderRadius: 'var(--radius-element)', opacity: past ? 1 : 0.45, transition: 'opacity 200ms'}}>
              <Text type="code" size="sm" hasTabularNumbers color="secondary" style={{width: '3rem', flexShrink: 0}}>{(e.at / 1000).toFixed(1)}s</Text>
              <Text type="code" size="sm" weight="semibold" justify="center" style={{width: '3.6rem', flexShrink: 0, color: VERB_COLOR[e.verb], background: `color-mix(in srgb, ${VERB_COLOR[e.verb]} 12%, transparent)`, borderRadius: 'var(--radius-full)', paddingBlock: 1}}>{e.verb === 'expect' ? 'check' : e.verb}</Text>
              <Text type="code" size="sm" maxLines={1}>{e.text}</Text>
              {e.verb === 'expect' && past && <Text size="sm" style={{marginInlineStart: 'auto', color: 'var(--embedgym-verified)'}}>✓</Text>}
            </HStack>;
          })}
        </VStack>
      </VStack>
    </Grid>
  </FigureFrame>;
}
