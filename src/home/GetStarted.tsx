import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {LINKS, card, rise, useReveal} from './shared';

const BIBTEX = `@article{zhao2026embedgym,
  title={EmbedGym: Letting Coding Agents Develop and Debug Embedded Firmware Without Physical Hardware},
  author={Zhao, Minghui and Li, Yiming and Zhu, Sophie and Khor, Maxwell and Ouyang, Lauren and Li, Hai and Chen, Yiran and Chen, Tingjun},
  journal={arXiv preprint arXiv:2611.21845},
  year={2026}
}`;

/** Citation only. */
export function Cite() {
  const [ref, seen] = useReveal<HTMLDivElement>();
  return <VStack ref={ref} gap={3} padding={5} style={{...card, ...rise(seen)}}>
    <HStack hAlign="between" vAlign="center">
      <Heading level={3}>Cite</Heading>
      <HStack gap={1}><Button label="Paper" variant="ghost" size="sm" href={LINKS.paper} target="_blank" /><Button label="GitHub" variant="ghost" size="sm" href={LINKS.code} target="_blank" /></HStack>
    </HStack>
    <CodeBlock code={BIBTEX} language="bibtex" hasLanguageLabel={false} width="100%" isWrapped size="sm" />
  </VStack>;
}
