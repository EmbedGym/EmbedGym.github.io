import {useEffect, useMemo, useRef, useState, type KeyboardEvent} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Slider} from '@astryxdesign/core/Slider';
import {type Catalog, type RunDetail, type TaskDetail, useData} from '../data';
import {TaskAnimation} from '../components/TaskAnimation';
import {artUrl, usePartArt} from '../components/HardwareArt';
import {Choice, FigureFrame, LEVELS, MEDIA, SectionHead, card, runHref, useReducedMotion} from './shared';

type RegionId = 'mcu' | 'parts' | 'circuit' | 'network' | 'set' | 'do' | 'read' | 'clock' | 'bench';
// Boxes in the architecture figure's own 1454 × 608 coordinate space.
const REGIONS: {id: RegionId; label: string; line: string; example?: string; box: [number, number, number, number]}[] = [
  {id: 'mcu', label: 'MCU emulation', line: 'The exact binary that would be flashed runs on instruction-level emulators.', box: [32, 92, 540, 150]},
  {id: 'parts', label: 'Peripheral models', line: '41 sensors, displays and actuators answer the firmware over pins and buses.', box: [32, 282, 540, 78]},
  {id: 'circuit', label: 'Circuit simulation', line: 'Resistors, knobs and analog sensors are solved as a real circuit.', box: [32, 376, 540, 78]},
  {id: 'network', label: 'Network devices', line: 'WiFi servers, MQTT brokers and a BLE phone talk to the firmware.', box: [32, 470, 540, 106]},
  {id: 'set', label: 'set', line: 'Change a sensor reading at a chosen time.', example: '2s   set gas.voltage = 2', box: [640, 92, 476, 151]},
  {id: 'do', label: 'do', line: 'Press a button, touch a pad, connect a phone.', example: '0.5s do button.down', box: [640, 259, 476, 151]},
  {id: 'read', label: 'read', line: 'Check what an LED, LCD or relay is doing right now.', example: '1s   read lcd.row0 → "23.7 C"', box: [640, 425, 476, 151]},
  {id: 'clock', label: 'Virtual clock', line: 't = 0 at setup(), millisecond steps, identical timing on every board.', box: [1168, 16, 270, 318]},
  {id: 'bench', label: 'Benchmark', line: '598 tasks, each graded by a hidden timed test on hardware state.', box: [1168, 358, 270, 234]},
];
const BOARD_INFO = [
  {mcu: 'ATmega328P', img: 'arduino-uno.svg', emulator: 'avr8js'},
  {mcu: 'ATmega2560', img: 'arduino-mega.svg', emulator: 'avr8js'},
  {mcu: 'ESP32-S3', img: 'esp32-s3.svg', emulator: 'QEMU'},
  {mcu: 'nRF52840', img: 'nrf52840-dk.svg', emulator: 'Renode'},
];

export function HowItWorks({catalog}: {catalog: Catalog}) {
  const [region, setRegion] = useState<RegionId | null>(null);
  return <VStack gap={8}>
    <SectionHead kicker="02 · EmbedGym" title="A virtual board the agent can poke" />
    <VStack padding={4} style={{...card, position: 'relative'}} onMouseLeave={() => setRegion(null)}>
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
  const art = usePartArt();
  const r = REGIONS.find(x => x.id === region);
  const peripherals = catalog.components.filter(c => c.kind === 'peripheral');
  let visual = null;
  if (region === 'mcu') visual = <HStack gap={6} wrap="wrap">{BOARD_INFO.map(b => <VStack key={b.mcu} gap={1} hAlign="center">
    <img src={`${import.meta.env.BASE_URL}boards/${b.img}`} alt="" style={{height: '3.2rem', objectFit: 'contain'}} />
    <Text size="xsm" weight="medium">{b.mcu}</Text><Text type="code" size="xsm" color="secondary">{b.emulator}</Text>
  </VStack>)}</HStack>;
  if (region === 'parts') visual = <HStack gap={2} wrap="wrap" vAlign="center">
    {peripherals.filter(p => artUrl(art, p.id)).slice(0, 16).map(p => <img key={p.id} src={artUrl(art, p.id)!} alt={p.name} title={p.name} style={{height: '2.6rem', maxWidth: '4rem', objectFit: 'contain'}} />)}
  </HStack>;
  if (!r) return null;
  // Float over the half of the figure the hovered block is not in.
  const below = r.box[1] < 300;
  return <HStack gap={5} wrap="wrap" vAlign="center" padding={4} role="status"
    style={{position: 'absolute', insetInline: 'var(--spacing-6)', [below ? 'bottom' : 'top']: 'var(--spacing-6)', pointerEvents: 'none', zIndex: 2,
      ...card, boxShadow: 'var(--shadow-high)'}}>
    <VStack gap={1} style={{flex: '1 1 16rem'}}>
      <Text type="code" size="xsm" color="accent" weight="semibold" style={{textTransform: 'uppercase', letterSpacing: '0.06em'}}>{r.label}</Text>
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
  return <FigureFrame title={fixedTask ? 'Hidden test' : 'How a task is graded'}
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
              <Text type="code" size="xsm" hasTabularNumbers color="secondary" style={{width: '3rem', flexShrink: 0}}>{(e.at / 1000).toFixed(1)}s</Text>
              <Text type="code" size="xsm" weight="semibold" justify="center" style={{width: '3.6rem', flexShrink: 0, color: VERB_COLOR[e.verb], background: `color-mix(in srgb, ${VERB_COLOR[e.verb]} 12%, transparent)`, borderRadius: 'var(--radius-full)', paddingBlock: 1}}>{e.verb === 'expect' ? 'check' : e.verb}</Text>
              <Text type="code" size="xsm" maxLines={1}>{e.text}</Text>
              {e.verb === 'expect' && past && <Text size="xsm" style={{marginInlineStart: 'auto', color: 'var(--embedgym-verified)'}}>✓</Text>}
            </HStack>;
          })}
        </VStack>
      </VStack>
    </Grid>
  </FigureFrame>;
}

/* ---------- the same task at all three levels ---------- */
const clip = (text: string, lines: number) => {const all = text.split('\n'); return all.length > lines ? `${all.slice(0, lines).join('\n')}\n…` : text.length > 400 ? `${text.slice(0, 400)}…` : text;};
const EXAMPLES = [
  {label: 'Nightlight', task: 'photoresistor_nightlight', target: 'atmega328p_arduino', model: 'openai__gpt-6.1-sol'},
  {label: 'LCD brightness', task: 'lcd1602_auto_brightness_control', target: 'atmega328p_arduino', model: 'openai__gpt-5.6-sol'},
  {label: 'UV sensor', task: 'ltr390_measure_both', target: 'esp32s3_espidf', model: 'openai__gpt-5.6-sol'},
  {label: 'Gas alarm', task: 'mq2_gas_leak_detector', target: 'esp32s3_espidf', model: 'nvidia__nemotron-3.5-super-vl'},
];
export function LevelCompare({catalog}: {catalog: Catalog}) {
  const [example, setExample] = useState(EXAMPLES[0].task);
  const [level, setLevel] = useState<string>('sim');
  const ex = EXAMPLES.find(e => e.task === example)!;
  const detail = useData<RunDetail>(`runs/${ex.target}/${level}/${ex.model}/${ex.task}.json.gz`);
  const pass = detail.data?.verdict === 'pass';
  return <FigureFrame title="Same task, same model, three levels" caption={`${catalog.models[ex.model]} · ${catalog.tasks.find(t => t.id === ex.task)?.name}`}
    controls={<Choice label="Example" value={example} onChange={setExample} options={EXAMPLES.map(e => ({value: e.task, label: e.label}))} />}>
    <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
      <Choice label="Level" size="md" value={level} onChange={setLevel} options={LEVELS.map(l => ({value: l.mode, label: l.name, color: l.color}))} />
      {detail.data && <HStack gap={3} vAlign="center">
        <Text weight="semibold" style={{color: pass ? 'var(--embedgym-verified)' : 'var(--color-text-secondary)'}}>{pass ? '✓ Passes the hidden test' : '✕ Fails the hidden test'}</Text>
        <Button size="sm" variant="ghost" label="Full replay →" href={runHref({target: ex.target, mode: level, model: ex.model, task: ex.task})} />
      </HStack>}
    </HStack>
    {!detail.data ? <Text type="supporting" role="status">{detail.error ?? 'Loading…'}</Text> : <VStack gap={0}>
      {detail.data.steps.map((step, si) => {
        const call = step.calls[0];
        const thought = step.text.replace(/^#+\s*THOUGHT\s*/i, '').split(/(?<=[.!?])\s/)[0];
        const command = call ? (call.command.match(/^(vlx-run|embedgym-run)[^\n]*\n([\s\S]*?)\nEOF/m)?.[0] ?? call.command.split('\n')[0]) : '';
        // Hardware steps: only what the agent saw come back. Other steps: just the first command line.
        const output = call?.hardware ? (call.output ?? '').split('\n').filter(l => /read .*=/.test(l)).slice(0, 4).join('\n') : '';
        const hw = call?.hardware;
        const last = si === detail.data!.steps.length - 1;
        return <HStack key={step.index} gap={4} vAlign="start">
          <VStack hAlign="center" style={{alignSelf: 'stretch', width: 28, flexShrink: 0}}>
            <VStack hAlign="center" vAlign="center" style={{width: 28, height: 28, borderRadius: 28, flexShrink: 0, background: hw ? 'color-mix(in srgb, var(--embedgym-signal) 14%, white)' : 'var(--embedgym-track)'}}>
              <Text type="code" size="xsm" weight="semibold" style={{color: hw ? 'var(--embedgym-signal)' : 'var(--color-text-secondary)'}}>{step.index}</Text>
            </VStack>
            {!last && <VStack style={{flex: 1, width: 2, background: 'var(--embedgym-grid)', marginBlock: 4}} />}
          </VStack>
          <HStack gap={4} wrap="wrap" vAlign="start" style={{flex: 1, minWidth: 0}}>
            <VStack gap={1} paddingBlockEnd={4} style={{flex: '1 1 14rem', minWidth: 0}}>
              <Text textWrap="pretty">{thought}</Text>
            </VStack>
            {call && <VStack gap={2} padding={3} style={{flex: '1.4 1 18rem', background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-element)', minWidth: 0, marginBlockEnd: 'var(--spacing-4)'}}>
              <Text type="code" size="xsm" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{hw ? clip(command.split('\n').slice(1).filter(l => l !== 'EOF').join('\n'), 4) : clip(command, 1)}</Text>
              {output && <Text type="code" size="xsm" color="secondary" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', borderTop: '1px dashed var(--embedgym-card-border)', paddingTop: 'var(--spacing-2)'}}>{output}</Text>}
            </VStack>}
          </HStack>
        </HStack>;
      })}
    </VStack>}
  </FigureFrame>;
}
