import {useEffect, useRef, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {type Catalog} from '../data';
import {CircuitScene} from '../components/TaskAnimation';
import {Choice, LEVELS, LINKS, card, useMedia, useReducedMotion} from './shared';

const SHOWCASE = [
  {task: 'safebox_display', label: 'Keypad safe'},
  {task: 'photoresistor_nightlight', label: 'Nightlight'},
  {task: 'mq2_gas_leak_detector', label: 'Gas alarm'},
  {task: 'hcsr04_find_distance', label: 'Sonar'},
];
const BOARDS = [
  {target: 'atmega328p_arduino', label: 'Uno'},
  {target: 'atmega2560_arduino', label: 'Mega'},
  {target: 'esp32s3_arduino', label: 'ESP32-S3'},
  {target: 'nrf52840_arduino', label: 'nRF52840'},
];

export function Hero({catalog}: {catalog: Catalog}) {
  const [task, setTask] = useState(SHOWCASE[0].task);
  const [board, setBoard] = useState(BOARDS[0].target);
  // Phones: each row's label sits above its pills, which tighten to fit on one line.
  const narrow = useMedia('(max-width: 40rem)');
  const rowLabel = (text: string) => <Text type="code" size="sm" color="secondary" style={{textTransform: 'uppercase', letterSpacing: '0.08em', width: narrow ? undefined : '3.75rem', flexShrink: 0}}>{text}</Text>;
  const allTasks = <Button label="All tasks →" variant="ghost" size="sm" href="#/benchmark" style={{marginInlineStart: 'auto'}} />;
  const boards = new Set(catalog.targets.map(t => t.mcu)).size;
  const peripherals = catalog.components.filter(c => c.kind === 'peripheral').length;
  const instances = catalog.targets.reduce((a, t) => a + t.taskCount, 0);
  const stats: [string, string, string][] = [
    [String(boards), 'boards', '#/hardware'],
    [String(peripherals), 'peripherals', '#/hardware'],
    [instances.toLocaleString(), 'tasks', '#/benchmark'],
    [String(Object.keys(catalog.models).length), 'models', '#/leaderboard'],
    [(instances * Object.keys(catalog.models).length * LEVELS.length).toLocaleString(), 'runs', '#/runs'],
  ];
  return <VStack gap={10} paddingBlockStart={6} paddingBlockEnd={6}>
    <Grid columns={{minWidth: 340, max: 2}} gap={10} align="center">
      <VStack gap={6}>
        <VStack gap={4}>
          <Heading level={1} type="display-1" style={{fontSize: 'clamp(3rem, 7vw, 5rem)', lineHeight: 1}}>EmbedGym</Heading>
          <Text type="display-3" textWrap="balance" style={{fontWeight: 500, lineHeight: 1.25}}>
            Virtual hardware <Text type="inherit" style={{color: 'var(--color-accent)'}}>for coding agents.</Text>
          </Text>
        </VStack>
        <Text type="large" color="secondary" textWrap="pretty" style={{maxWidth: '34rem'}}>Test and debug embedded code without physical boards.</Text>
        <HStack gap={2} wrap="wrap">
          <Button label="Paper" variant="primary" size="lg" href={LINKS.paper} target="_blank" />
          <Button label="GitHub" size="lg" href={LINKS.code} target="_blank" />
        </HStack>
      </VStack>
      <VStack gap={0} style={{...card, minWidth: 0, overflow: 'hidden', boxShadow: 'var(--embedgym-hero-shadow)'}}>
        <VStack gap={2} paddingInline={narrow ? 3 : 4} paddingBlock={3} style={{borderBottom: '1px solid var(--embedgym-grid)'}}>
          {narrow && rowLabel('Boards')}
          <HStack gap={3} vAlign="center">
            {!narrow && rowLabel('Boards')}
            <Choice label="Board" value={board} onChange={setBoard} options={BOARDS.map(b => ({value: b.target, label: b.label}))} dense={narrow} />
          </HStack>
        </VStack>
        <VStack padding={narrow ? 3 : 4} style={{background: 'linear-gradient(180deg, var(--color-background-card), var(--embedgym-highlight))'}}>
          <SceneSwap task={task} target={board} />
        </VStack>
        <VStack gap={2} paddingInline={narrow ? 3 : 4} paddingBlock={3} style={{borderTop: '1px solid var(--embedgym-grid)'}}>
          {narrow && <HStack hAlign="between" vAlign="center">{rowLabel('Tasks')}{allTasks}</HStack>}
          <HStack gap={3} vAlign="center">
            {!narrow && rowLabel('Tasks')}
            <Choice label="Task" value={task} onChange={setTask} options={SHOWCASE.map(s => ({value: s.task, label: s.label}))} dense={narrow} />
            {!narrow && allTasks}
          </HStack>
        </VStack>
      </VStack>
    </Grid>
    <Grid columns={{minWidth: 120, max: 5}} gap={0}>
      {stats.map(([value, label, href], i) => <ClickableCard key={label} label={`${value} ${label}`} href={href} padding={4} variant="transparent">
        <VStack gap={1} style={{borderInlineStart: i && !narrow ? '1px solid var(--embedgym-card-border)' : 'none', paddingInlineStart: i && !narrow ? 'var(--spacing-4)' : 0}}>
          <Text type="display-2" hasTabularNumbers style={{letterSpacing: '-0.03em'}}>{value}</Text>
          <Text type="large" color="secondary">{label}</Text>
        </VStack>
      </ClickableCard>)}
    </Grid>
  </VStack>;
}

/**
 * The hero circuit, cross-faded on every switch: the new scene fades in over the old one, which
 * stays until the new one has drawn, so a switch never shows an empty or half-built frame.
 */
function SceneSwap({task, target}: {task: string; target: string}) {
  const reduced = useReducedMotion();
  const id = `${task}/${target}`;
  const [layers, setLayers] = useState([{id, task, target}]);
  const ready = useRef(new Set<string>());
  useEffect(() => setLayers(ls => {
    const same = ls.find(l => l.id === id);
    if (same && ready.current.has(id)) return [same]; // back to a scene still on screen
    if (same) return ls;
    ready.current.delete(id);
    // Keep the newest drawn scene under the new one; drop any still loading.
    return [...ls.filter(l => ready.current.has(l.id)).slice(-1), {id, task, target}];
  }), [id, task, target]);
  const drawn = (key: string) => {
    ready.current.add(key);
    window.setTimeout(() => setLayers(ls => {
      const at = ls.findIndex(l => l.id === key);
      return at > 0 ? ls.slice(at) : ls;
    }), 320);
  };
  return <VStack style={{position: 'relative', aspectRatio: '590 / 288', width: '100%'}}>
    {layers.map(l => <VStack key={l.id} style={{position: 'absolute', inset: 0}}>
      <CircuitScene task={l.task} target={l.target} paused={reduced} onDuration={() => drawn(l.id)} />
    </VStack>)}
  </VStack>;
}
