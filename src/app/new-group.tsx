// Start a group, one question at a time: who it is for, its name, what changes its steps, and who will see what.
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { Choice } from '../components/Choice';
import { useMyName } from '../components/MyName';
import { close, Page, Toggle } from '../components/Page';
import { Button, Card, Field, H, P } from '../components/ui';
import { KINDS, PARTS, kindOf, nameIdea, whoSees, type Kind } from '../content/kinds';
import { SETUPS } from '../content/setup';
import { addGroup, getAnswers, getSetting, useQuery } from '../db';
import { afterLevel, canList, levelInfo, levelOf } from '../lib/core/levels.ts';
import { atHome, fromOwnPlan } from '../lib/core/setup.ts';
import { onward } from '../lib/nav';
import { useTheme } from '../lib/theme';

type Ask = 'part' | 'kind' | 'name' | 'questions' | 'see';

export default function NewGroup() {
  const db = useSQLiteContext();
  const t = useTheme();
  const me = useMyName();
  const hood = useQuery((d) => getSetting(d, 'neighbourhood', ''), '');
  const town = useQuery((d) => getSetting(d, 'town', ''), '');
  const own = useQuery(getAnswers, {});
  // `checked`: they have already looked for a group that exists. `welcome`: this is part of the first setup.
  const { kind: from, checked, welcome } = useLocalSearchParams<{ kind?: string; checked?: string; welcome?: string }>();
  const asked = kindOf(from ?? '');
  const [part, setPart] = useState<Kind['part'] | null>(null);
  const [kind, setKind] = useState<Kind | null>(asked ?? null);
  const [name, setName] = useState<string | null>(null);
  const [purpose, setPurpose] = useState<string | null>(null);
  const [said, setSaid] = useState<Record<string, string[]>>({});
  const [quiet, setQuiet] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const [at, setAt] = useState<Ask>(asked ? 'name' : 'part');

  const kinds = KINDS.filter((k) => k.part === part && !k.hidden);
  const questions = (kind && SETUPS[kind.kind]?.questions?.filter((q) => !q.later)) || [];
  const path: Ask[] = [...(asked ? [] : ['part', ...(kinds.length > 1 ? ['kind'] : [])]), 'name', ...(questions.length ? ['questions'] : []), 'see'] as Ask[];
  const go = (to: Ask) => { setNote(''); setAt(to); };
  const i = path.indexOf(at);
  const next = () => go(path[i + 1]);
  const back = () => (i > 0 ? go(path[i - 1]) : close());
  // Android's own back button goes one question back too, instead of losing everything.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (i <= 0) return false;
      setAt(path[i - 1]);
      return true;
    });
    return () => sub.remove();
  });

  const check = (k: Kind) => `/level?at=${levelOf(k.kind)}` as Href;
  const choose = (k: Kind) => {
    // First see whether there is one already. That page leads back here.
    if (levelOf(k.kind)) return router.replace(check(k));
    // Another kind is another start: what was typed for the first one may not fit.
    if (k !== kind) { setName(null); setPurpose(null); setSaid({}); setQuiet(null); }
    setKind(k);
    go('name');
  };
  const called = name ?? (kind ? nameIdea(kind.kind, me ?? '', hood, town) : '');
  const meant = purpose ?? kind?.purpose ?? '';
  const answer = (key: string) => said[key] ?? (key === 'about.has' ? atHome(own.household) : []);

  if (asked && !checked && levelOf(asked.kind)) return <Redirect href={check(asked)} />;
  if (at === 'part' || !kind) {
    if (at === 'kind') return (
      <Page title="Start a group" onClose={back}>
        <H>What kind?</H>
        {kinds.map((k) => <Choice key={k.kind} title={k.kind} detail={k.about} onPress={() => choose(k)} />)}
      </Page>
    );
    return (
      <Page title="Start a group" onClose={close}>
        <H>Who is it for?</H>
        {PARTS.map((p) => (
          <Choice key={p.part} title={p.title} detail={p.detail} onPress={() => {
            const of = KINDS.filter((k) => k.part === p.part && !k.hidden);
            setPart(p.part);
            if (of.length === 1) choose(of[0]); else go('kind');
          }} />
        ))}
        <P mute size={14}>It works with no connection, and stays on this phone until you invite someone.</P>
      </Page>
    );
  }
  if (at === 'kind') return (
    <Page title="Start a group" onClose={back}>
      <H>What kind?</H>
      {kinds.map((k) => <Choice key={k.kind} title={k.kind} detail={k.about} on={k === kind} onPress={() => choose(k)} />)}
    </Page>
  );
  if (at === 'name') return (
    <Page title="Start a group" sub={kind.kind} onClose={back}>
      <H>What is it called?</H>
      <Field label="Name" value={called} onChangeText={setName} maxLength={80} placeholder={`e.g. ${kind.part === 'close' ? 'The Lees' : kind.part === 'work' ? 'Corner Bakery' : 'Our street'}`} />
      <Field label="What it is for (optional)" value={meant} onChangeText={setPurpose} multiline maxLength={300} />
      <P mute size={14}>You can change both later. People see them before they join.</P>
      {!!note && <P>{note}</P>}
      <Button label="Continue" onPress={() => (called.trim() ? next() : setNote('Give it a name first.'))} />
    </Page>
  );
  if (at === 'questions') return (
    <Page title="Start a group" sub={`${called} · ${kind.kind}`} onClose={back}>
      <H>{questions.length > 1 ? 'A few quick questions' : 'One quick question'}</H>
      <P mute size={14}>So you only see steps that fit. Everyone in the group can read the answers.</P>
      {questions.map((q) => (
        <View key={q.key} style={{ gap: 8 }}>
          <Text style={{ fontWeight: '700', color: t.ink }}>{q.label}</Text>
          {q.options.map((o) => {
            const now = answer(q.key);
            const on = now.includes(o);
            return <Choice key={o} title={o} on={on} many={q.many} onPress={() => setSaid({ ...said, [q.key]: on ? now.filter((x) => x !== o) : q.many ? [...now, o] : [o] })} />;
          })}
        </View>
      ))}
      <Button label="Continue" onPress={next} />
    </Page>
  );

  const hush = quiet ?? kind.quiet;
  const create = async () => {
    const rows: Record<string, unknown> = { ...kind.as?.rows };
    // "None of these" is an answer where several can be picked. Nothing picked from the rest is not.
    for (const q of questions) if (q.many || answer(q.key).length) rows[q.key] = answer(q.key);
    if (kind.kind === 'Family') for (const key of fromOwnPlan(own)) rows[key] = true;
    const id = await addGroup(db, called.trim(), kind.as?.kind ?? kind.kind, { purpose: meant.trim(), quiet: hush, rows });
    const level = levelInfo(levelOf(kind.kind));
    if (canList(kind.kind)) return router.replace(`/listing?group=${id}&fresh=1${welcome ? '&welcome=1' : ''}` as Href);
    if (welcome && level) return onward(afterLevel(level.id));
    router.replace(`/group/${id}`);
  };
  return (
    <Page title="Start a group" sub={`${called} · ${kind.kind}`} onClose={back}>
      <H>What people will see</H>
      <Card>{whoSees(kind, hush).map((x) => <P key={x}>{'\u2022'} {x}</P>)}</Card>
      {kind.choice && (
        <>
          <Toggle label="Members see each other" hint={kind.noLocation ? 'Good for a small team that knows each other.' : 'Turn this off for a large group.'} value={!hush} onChange={(v) => setQuiet(!v)} />
          <P mute size={14}>Choose now. This cannot change once you invite someone.</P>
        </>
      )}
      <Button label="Create group" color={t.fire} onPress={() => void create()} />
    </Page>
  );
}
