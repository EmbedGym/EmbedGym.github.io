import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {MEDIA, SectionHead, card, rise, useReveal} from './shared';

const LOOPS = [
  {file: 'loop-manual.svg', title: 'Manual workflow', line: 'Humans write firmware and test every circuit and sensor by hand.', tone: 'var(--embedgym-slate-2)'},
  {file: 'loop-agents.svg', title: 'Agents today', line: 'Agents write and compile code, while humans still wire boards and perturb sensors manually.', tone: 'var(--embedgym-slate-3)'},
  {file: 'loop-embedgym.svg', title: 'With EmbedGym', line: 'Agents run firmware, test sensor inputs, and debug the entire loop automatically.', tone: 'var(--color-accent)'},
];

export function Gap() {
  // The three loops unfold left to right once the row is well on screen.
  const [row, seen] = useReveal<HTMLDivElement>();
  const unfold = (i: number) => rise(seen, i, 'translateX(-2rem)');
  return <VStack gap={8}>
    <SectionHead kicker="The problem" title="Hardware testing is still manual" />
    <Grid ref={row} columns={{minWidth: 240, max: 3}} gap={4}>
      {LOOPS.map((l, i) => <VStack key={l.file} gap={4} padding={5} style={{...card, ...(i === 2 ? {borderColor: 'color-mix(in srgb, var(--color-accent) 35%, white)'} : {}), ...unfold(i)}}>
        <HStack gap={2} vAlign="center">
          <Text type="code" size="sm" weight="semibold" style={{color: l.tone}}>{i + 1}</Text>
          <Heading level={3}>{l.title}</Heading>
        </HStack>
        <VStack hAlign="center" paddingBlock={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          <img src={`${MEDIA}${l.file}`} alt={`${l.title} loop`} style={{width: '78%', maxWidth: '13rem', height: 'auto', mixBlendMode: 'multiply'}} />
        </VStack>
        <Text size="sm" color="secondary" textWrap="pretty">{l.line}</Text>
      </VStack>)}
    </Grid>
  </VStack>;
}
