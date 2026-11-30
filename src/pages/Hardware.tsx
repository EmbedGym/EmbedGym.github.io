// Hardware catalog uses the search/filter/grid pattern of Astryx's library scaffold.
import {useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Section} from '@astryxdesign/core/Section';
import {Table} from '@astryxdesign/core/Table';
import {type Catalog, targetLabel, useData} from '../data';
import {Detail, Empty, Filter, Intro, LoadState, SourceCode} from '../components/ResearchUI';
import {PartArt} from '../components/HardwareArt';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {TaskAnimation} from '../components/TaskAnimation';
import {TARGET_SHORT} from '../home/Results';
import {Choice, SectionHead, card} from '../home/shared';

const BOARD_ART: Record<string, {img: string; isa: string; emulator: string}> = {
  ATmega328P: {img: 'arduino-uno', isa: '8-bit AVR', emulator: 'avr8js'},
  ATmega2560: {img: 'arduino-mega', isa: '8-bit AVR', emulator: 'avr8js'},
  'ESP32-S3': {img: 'esp32-s3', isa: 'Xtensa LX7', emulator: 'QEMU'},
  nRF52840: {img: 'nrf52840-dk', isa: 'Arm Cortex-M4F', emulator: 'Renode'},
};

export default function Hardware({catalog}: {catalog: Catalog}) {
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('');
  const peripherals = catalog.components.filter(p => p.kind === 'peripheral');
  const parts = peripherals.filter(p => (!section || p.section === section) && `${p.id} ${p.name}`.toLowerCase().includes(query.toLowerCase()));
  const mcus = [...new Set(catalog.targets.map(t => t.mcu))];
  return <VStack gap={8}>
    <SectionHead kicker="Hardware" title={`${mcus.length} MCUs, ${catalog.targets.length} boards, ${peripherals.length} peripherals`} />
    <Grid columns={{minWidth: 220, max: 4}} gap={4}>{mcus.map(mcu => {
      const info = BOARD_ART[mcu];
      const targets = catalog.targets.filter(t => t.mcu === mcu);
      return <VStack key={mcu} gap={3} padding={5} style={card}>
        <VStack hAlign="center" padding={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          {info && <img src={`${import.meta.env.BASE_URL}hardware/${info.img}.svg`} alt={`${mcu} board`} style={{width: '100%', height: '6rem', objectFit: 'contain'}} />}
        </VStack>
        <VStack gap={0.5}><Heading level={3}>{mcu}</Heading><Text type="code" size="xsm" color="secondary">{info?.isa} · {info?.emulator}</Text></VStack>
        <HStack gap={1} wrap="wrap">{targets.map(t => <Text key={t.id} size="xsm" weight="medium" style={{padding: '2px 10px', borderRadius: 'var(--radius-full)', background: 'var(--embedgym-track)'}}>{t.framework} · {t.taskCount}</Text>)}</HStack>
      </VStack>;
    })}</Grid>
    <VStack gap={2}>
      <TextInput label="Search" isLabelHidden placeholder="Search peripherals" value={query} onChange={setQuery} hasClear width="100%" />
      <Choice label="Category" value={section} onChange={setSection} options={[{value: '', label: 'All'}, ...[...new Set(peripherals.map(p => p.section))].map(v => ({value: v, label: `${v} · ${peripherals.filter(p => p.section === v).length}`}))]} />
    </VStack>
    {!parts.length ? <Empty reset={() => {setQuery(''); setSection('');}} /> : <Grid columns={{minWidth: 150, max: 6}} gap={3}>{parts.map(part => <ClickableCard key={part.id} label={part.name} href={`#/component/${part.id}`} padding={3} variant="transparent">
      <VStack gap={2} hAlign="center">
        <PartArt id={part.id} height="4.5rem" />
        <Text size="xsm" weight="medium" justify="center" maxLines={2}>{part.name}</Text>
      </VStack>
    </ClickableCard>)}</Grid>}
  </VStack>;
}

type ModelFiles = {id: string; artifacts: {path: string; sha256: string; code: string; kind: string}[]};
const VERB_COLOR: Record<string, string> = {set: 'var(--embedgym-signal)', do: 'var(--embedgym-signal)', expect: 'var(--embedgym-l3)', read: 'var(--embedgym-l3)'};

export function ComponentPage({id, catalog}: {id: string; catalog: Catalog}) {
  const part = catalog.components.find(p => p.id === id);
  const source = useData<ModelFiles>(part ? `models/${id}.json` : null);
  if (!part) return <SectionHead kicker="Hardware" title="Component not found" />;
  // Only the commands, not the prose around them: `do x.down`, `set x.y = …`, `expect x.z == …`.
  const commands = [...new Set(part.usage.flatMap(u => [...u.matchAll(/`([^`]+)`/g)].map(m => m[1])).filter(c => /^(set|do|expect|read)\b/.test(c)))];
  const tasks = catalog.tasks.filter(t => t.parts.includes(id));
  return <VStack gap={8}>
    <HStack><Button label="← Hardware" href="#/hardware" variant="ghost" /></HStack>
    <SectionHead kicker={part.section} title={part.name} />
    <Grid columns={{minWidth: 300, max: 2}} gap={6}>
      <VStack hAlign="center" vAlign="center" padding={6} style={{...card, minHeight: '14rem'}}>
        <PartArt id={id} height="11rem" maxWidth="85%" label={part.name} />
      </VStack>
      <VStack gap={4} padding={5} style={card}>
        <VStack gap={1.5}>{commands.map(c => {
          const verb = c.split(' ')[0];
          return <HStack key={c} gap={3} vAlign="center">
            <Text type="code" size="xsm" weight="semibold" justify="center" style={{width: '3.6rem', flexShrink: 0, color: VERB_COLOR[verb], background: `color-mix(in srgb, ${VERB_COLOR[verb]} 12%, transparent)`, borderRadius: 'var(--radius-full)', paddingBlock: 2}}>{verb === 'expect' ? 'check' : verb}</Text>
            <Text type="code" size="sm" style={{overflowWrap: 'anywhere'}}>{c.slice(verb.length + 1)}</Text>
          </HStack>;
        })}</VStack>
        <HStack gap={1.5} wrap="wrap">{catalog.targets.map(t => {
          const verified = part.verified.includes(t.id), tested = part.implemented.includes(t.id);
          return <HStack key={t.id} gap={1} vAlign="center" paddingInline={2} paddingBlock={0.5}
            style={{borderRadius: 'var(--radius-full)', background: verified ? 'color-mix(in srgb, var(--embedgym-verified) 12%, white)' : 'var(--embedgym-track)', opacity: verified || tested ? 1 : 0.5}}>
            <Text size="xsm" weight="semibold" style={{color: verified ? 'var(--embedgym-verified)' : 'var(--color-text-secondary)'}}>{verified ? '✓' : tested ? '○' : '–'}</Text>
            <Text size="xsm">{TARGET_SHORT[t.id] ?? t.mcu}</Text>
          </HStack>;
        })}</HStack>
      </VStack>
    </Grid>
    {tasks.length > 0 && <VStack gap={4}>
      <Heading level={3}>Used in {tasks.length} task{tasks.length > 1 ? 's' : ''}</Heading>
      <Grid columns={{minWidth: 240, max: 3}} gap={4}>{tasks.slice(0, 9).map(t => <ClickableCard key={t.id} label={t.name} href={`#/task/${t.id}`} padding={3} variant="transparent">
        <VStack gap={2}>
          <VStack padding={1} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}><TaskAnimation task={t.id} target={t.targets[0]} compact bare /></VStack>
          <Text size="sm" weight="semibold">{t.name}</Text>
        </VStack>
      </ClickableCard>)}</Grid>
    </VStack>}
    {source.data && source.data.artifacts.length > 0 && <SourceFiles files={source.data.artifacts} />}
  </VStack>;
}

function SourceFiles({files}: {files: ModelFiles['artifacts']}) {
  const [path, setPath] = useState(files[0].path);
  const file = files.find(f => f.path === path) ?? files[0];
  return <VStack gap={3}>
    <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
      <Heading level={3}>Model source</Heading>
      <Choice label="File" value={file.path} onChange={setPath} options={files.map(f => ({value: f.path, label: `${f.kind === 'test' ? 'Test · ' : ''}${f.path.split('/').pop()}`}))} />
    </HStack>
    <CodeBlock code={file.code} language={file.path.endsWith('.py') ? 'python' : 'ts'} hasLanguageLabel={false} width="100%" maxHeight="22rem" />
  </VStack>;
}
