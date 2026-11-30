import {useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {type Catalog} from '../data';
import {TaskAnimation} from '../components/TaskAnimation';
import {Choice, LEVELS, LINKS, card} from './shared';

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
  const peripherals = catalog.components.filter(c => c.kind === 'peripheral').length;
  const instances = catalog.targets.reduce((a, t) => a + t.taskCount, 0);
  const stats: [string, string, string][] = [
    [String(catalog.targets.length), 'boards', '#/hardware'],
    [String(peripherals), 'peripherals', '#/hardware'],
    [instances.toLocaleString(), 'tasks', '#/benchmark'],
    [String(Object.keys(catalog.models).length), 'models', '#/leaderboard'],
    [(instances * Object.keys(catalog.models).length * LEVELS.length).toLocaleString(), 'agent runs', '#/runs'],
  ];
  return <VStack gap={10} paddingBlockStart={6} paddingBlockEnd={6}>
    <Grid columns={{minWidth: 340, max: 2}} gap={10} align="center">
      <VStack gap={6}>
        <VStack gap={4}>
          <Heading level={1} type="display-1" style={{fontSize: 'clamp(3rem, 7vw, 5rem)', lineHeight: 1}}>EmbedGym</Heading>
          <Text type="display-3" textWrap="balance" style={{fontWeight: 500, lineHeight: 1.25}}>
            Coding agents can compile firmware. <Text type="inherit" style={{color: 'var(--color-accent)'}}>EmbedGym lets them run it.</Text>
          </Text>
        </VStack>
        <Text type="large" color="secondary" textWrap="pretty" style={{maxWidth: '34rem'}}>A virtual board, with sensors, screens and networks, that an agent can run, press and read while it debugs.</Text>
        <HStack gap={2} wrap="wrap">
          <Button label="Paper" variant="primary" size="lg" href={LINKS.paper} target="_blank" />
          <Button label="GitHub" size="lg" href={LINKS.code} target="_blank" />
        </HStack>
      </VStack>
      <VStack gap={0} style={{...card, minWidth: 0, overflow: 'hidden', boxShadow: 'var(--embedgym-hero-shadow)'}}>
        <HStack paddingInline={4} paddingBlock={3} style={{borderBottom: '1px solid var(--embedgym-grid)'}}>
          <Choice label="Board" value={board} onChange={setBoard} options={BOARDS.map(b => ({value: b.target, label: b.label}))} />
        </HStack>
        <VStack padding={4} style={{background: 'linear-gradient(180deg, var(--color-background-card), var(--embedgym-highlight))'}}>
          <TaskAnimation key={`${task}/${board}`} task={task} target={board} compact bare />
        </VStack>
        <HStack paddingInline={4} paddingBlock={3} style={{borderTop: '1px solid var(--embedgym-grid)'}}>
          <Choice label="Device" value={task} onChange={setTask} options={SHOWCASE.map(s => ({value: s.task, label: s.label}))} />
        </HStack>
      </VStack>
    </Grid>
    <Grid columns={{minWidth: 120, max: 5}} gap={0}>
      {stats.map(([value, label, href], i) => <ClickableCard key={label} label={`${value} ${label}`} href={href} padding={4} variant="transparent">
        <VStack gap={1} style={{borderInlineStart: i ? '1px solid var(--embedgym-card-border)' : 'none', paddingInlineStart: i ? 'var(--spacing-4)' : 0}}>
          <Text type="display-2" hasTabularNumbers style={{letterSpacing: '-0.03em'}}>{value}</Text>
          <Text size="sm" color="secondary">{label}</Text>
        </VStack>
      </ClickableCard>)}
    </Grid>
  </VStack>;
}
