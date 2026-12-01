import {lazy, Suspense, useEffect, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Section} from '@astryxdesign/core/Section';
import {Selector} from '@astryxdesign/core/Selector';
import {type Catalog, type Run, useData} from './data';
import {Intro, LoadState} from './components/ResearchUI';
import {LINKS, useMedia} from './home/shared';
import {Backdrop} from './home/Backdrop';

const Home = lazy(() => import('./pages/Home'));
const Benchmark = lazy(() => import('./pages/Benchmark'));
const TaskPage = lazy(() => import('./pages/Benchmark').then(m => ({default: m.TaskPage})));
const Runs = lazy(() => import('./pages/Runs'));
const RunPage = lazy(() => import('./pages/Runs').then(m => ({default: m.RunPage})));
const Hardware = lazy(() => import('./pages/Hardware'));
const ComponentPage = lazy(() => import('./pages/Hardware').then(m => ({default: m.ComponentPage})));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const TeaserSync = lazy(() => import('./pages/TeaserSync'));
const TeaserZoom = lazy(() => import('./pages/TeaserZoom'));

const PAGES = [['/leaderboard', 'Leaderboard'], ['/benchmark', 'Tasks'], ['/runs', 'Runs'], ['/hardware', 'Hardware']] as const;

export default function App() {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => {
    const update = () => {setHash(location.hash || '#/'); if (!/[?&]s=/.test(location.hash)) window.scrollTo({top: 0});};
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  // The home page renders from the catalog alone; the run index streams in behind it.
  const catalog = useData<Catalog>('catalog.json');
  const records = useData<Run[]>('runs.json.gz');
  const [path, search = ''] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(search);
  useEffect(() => {
    const detail = path.startsWith('/task/') ? 'Task' : path.startsWith('/run/') ? 'Run' : path.startsWith('/component/') ? 'Component' : path.startsWith('/teaser/') ? 'Teaser' : 'Research explorer';
    const label = PAGES.find(([url]) => url === path)?.[1] ?? (path === '/' ? 'Virtual hardware for coding agents' : detail);
    document.title = `EmbedGym · ${label}`;
  }, [path]);
  let page;
  // While the page's data loads, show only the header and a spinner: no backdrop, no footer.
  let loading = false;
  if (!catalog.data) {page = <LoadState path="catalog.json" error={catalog.error} retry={catalog.retry} />; loading = true;}
  else if (path === '/') page = <Home catalog={catalog.data} section={params.get('s')} />;
  else if (path.startsWith('/run/')) page = <RunPage key={path} id={decodeURIComponent(path.slice(5))} catalog={catalog.data} />;
  else if (path === '/teaser/sync') page = <TeaserSync />;
  else if (path === '/teaser/zoom') page = <TeaserZoom />;
  else if (path === '/hardware') page = <Hardware catalog={catalog.data} />;
  else if (path.startsWith('/component/')) page = <ComponentPage key={path} id={decodeURIComponent(path.slice(11))} catalog={catalog.data} />;
  else if (!records.data) {page = <LoadState path="runs.json.gz" error={records.error} retry={records.retry} />; loading = true;}
  else {
    const shared = {catalog: catalog.data, runs: records.data};
    if (path === '/benchmark') page = <Benchmark {...shared} />;
    else if (path.startsWith('/task/')) page = <TaskPage key={hash} id={decodeURIComponent(path.slice(6))} initialTarget={params.get('target') ?? undefined} {...shared} />;
    else if (path === '/runs') page = <Runs key={hash} params={params} {...shared} />;
    else if (path === '/leaderboard') page = <Leaderboard {...shared} />;
    else page = <Intro title="Page not found" />;
  }
  return <VStack width="100%" style={{position: 'relative', isolation: 'isolate'}}>
    {path === '/' && !loading && <Backdrop />}
    <Header path={path} />
    <VStack gap={10} paddingInline={6} paddingBlock={8} width="100%" maxWidth="var(--embedgym-content-width)" style={{marginInline: 'auto'}}>
      <Suspense fallback={<LoadState />}>{page}</Suspense>
      {!loading && <Footer />}
    </VStack>
  </VStack>;
}

function Header({path}: {path: string}) {
  const narrow = useMedia('(max-width: 60rem)');
  const go = (value: string) => {location.hash = value;};
  return <VStack style={{position: 'sticky', top: 0, zIndex: 20, background: 'color-mix(in srgb, var(--color-background-body) 78%, transparent)', backdropFilter: 'saturate(1.4) blur(12px)', WebkitBackdropFilter: 'saturate(1.4) blur(12px)', borderBottom: '1px solid var(--embedgym-card-border)'}}>
    <HStack gap={3} hAlign="between" vAlign="center" paddingInline={6} paddingBlock={2} width="100%" maxWidth="var(--embedgym-content-width)" style={{marginInline: 'auto'}}>
      <Button label="EmbedGym" href="#/" variant="ghost" />
      {narrow
        ? <HStack gap={2} vAlign="center">
            <Selector label="Go to" isLabelHidden value={path.startsWith('/run/') ? '/runs' : path.startsWith('/task/') ? '/benchmark' : path.startsWith('/component/') ? '/hardware' : path} onChange={go}
              options={[{value: '/', label: 'Overview'}, ...PAGES.map(([value, label]) => ({value, label}))]} />
            <Button label="Paper" href={LINKS.paper} target="_blank" variant="ghost" />
          </HStack>
        : <HStack gap={1} vAlign="center" role="navigation" aria-label="Main navigation">
            {PAGES.map(([url, label]) => <Button key={url} label={label} href={`#${url}`} variant={path === url ? 'secondary' : 'ghost'} aria-current={path === url ? 'page' : undefined} />)}
            <Text color="secondary" aria-hidden="true">·</Text>
            <Button label="Paper ↗" href={LINKS.paper} target="_blank" variant="ghost" />
            <Button label="Code ↗" href={LINKS.code} target="_blank" variant="ghost" />
          </HStack>}
    </HStack>
  </VStack>;
}

function Footer() {
  return <Section padding={0} paddingBlock={6} dividers={['top']} variant="transparent">
    <HStack gap={4} wrap="wrap" hAlign="between" vAlign="center">
      <VStack gap={1}><Text weight="bold">EmbedGym</Text><Text type="supporting">arXiv v1 · 8 models · 14,352 runs</Text></VStack>
      <HStack gap={1} wrap="wrap">
        <Button label="Paper" href={LINKS.paper} target="_blank" variant="ghost" />
        <Button label="Code" href={LINKS.code} target="_blank" variant="ghost" />
        <Button label="Data" href={`${import.meta.env.BASE_URL}data/manifest.json`} variant="ghost" />
        <Button label="License" href={`${import.meta.env.BASE_URL}licenses/velxio.txt`} variant="ghost" />
      </HStack>
    </HStack>
  </Section>;
}
