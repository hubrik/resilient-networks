// One circle around a person: family, neighbourhood or town. It first looks for a group that exists, and only then starts one.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { Choice } from '../components/Choice';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { litBy, Rings } from '../components/Rings';
import { Button, Card, Field, H, P, useOnline } from '../components/ui';
import { kindOf } from '../content/kinds';
import { getGroups, getSetting, setSetting, useQuery } from '../db';
import type { Found } from '../lib/core/engine.ts';
import { afterLevel, LEVELS, levelInfo, levelOf, levelsOf, type LevelInfo } from '../lib/core/levels.ts';
import { onward } from '../lib/nav';
import { getGroupRows, groupRow, type GroupRow } from '../lib/roster';
import { syncConfigured, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

export default function LevelPage() {
  const { at, welcome } = useLocalSearchParams<{ at?: string; welcome?: string }>();
  const level = levelInfo(at) ?? LEVELS[0];
  return <Body key={level.id} level={level} welcome={!!welcome} />;
}

function Body({ level, welcome }: { level: LevelInfo; welcome: boolean }) {
  const t = useTheme();
  const groups = useQuery(getGroups, []);
  const mine = useQuery(getGroupRows, [] as GroupRow[]).filter((g) => g.state !== 'left' && levelOf(g.kind) === level.id);
  // Whether they have looked, or asked, so that starting a group is not the first thing on offer.
  const [looked, setLooked] = useState(false);
  const more = welcome ? '&welcome=1' : '';
  const next = () => onward(afterLevel(level.id));

  return (
    <Page title={welcome ? `Step ${LEVELS.indexOf(level) + 2} of 4: ${level.name}` : level.name} closeLabel={welcome ? null : undefined}>
      <View style={{ backgroundColor: t.lake2, borderRadius: 20, padding: 12 }}>
        <Rings lit={litBy(1, levelsOf(groups))} width="56%" />
      </View>
      <P>{level.why}</P>

      {mine.length > 0 && (
        <>
          <H size={18}>{mine.length === 1 ? 'Your group' : 'Your groups'}</H>
          <Links rows={mine.map((g) => groupRow(g, t))} />
          {welcome && <Button label="Continue" color={t.fire} onPress={next} />}
        </>
      )}

      <H>{mine.length ? 'Looking for another one?' : level.ask}</H>
      {level.search && <Search level={level} more={more} onLooked={() => setLooked(true)} />}
      <Links rows={[{ href: `/join${welcome ? '?welcome=1' : ''}` as Href, icon: 'qr-code-outline', title: 'I have an invitation', detail: 'Scan a code or type one. Scanning works with no signal' }]} />
      <Button ghost label="Ask someone who may know" icon="chatbubble-outline" onPress={() => void Share.share({ message: level.message }).then(() => setLooked(true)).catch(() => {})} />

      {looked ? (
        <>
          <H size={18}>No group yet? Start one</H>
          <P mute size={14}>{level.none}</P>
          {level.kinds.map((k) => <Choice key={k} title={k} detail={kindOf(k)!.about} onPress={() => router.push(`/new-group?kind=${encodeURIComponent(k)}&checked=1${more}` as Href)} />)}
        </>
      ) : (
        <Button ghost label={level.search ? 'I checked. There is no group yet' : 'No, we do not have one yet'} onPress={() => setLooked(true)} />
      )}
      {welcome && !mine.length && <Button ghost label="Do this later" onPress={next} />}
      {welcome && !mine.length && <P mute size={14}>It will be on Home when you are ready.</P>}
      {welcome && <Button label="I have an emergency now" color={t.red} onPress={() => router.push('/emergency')} />}
    </Page>
  );
}

/** Finds groups whose organizers let them be found. */
function Search({ level, more, onLooked }: { level: LevelInfo; more: string; onLooked: () => void }) {
  const db = useSQLiteContext();
  const engine = useEngine();
  const online = useOnline();
  const key = level.id === 'town' ? 'town' : 'neighbourhood';
  const saved = useQuery((d) => getSetting(d, key, ''), '', key);
  const [typed, setTyped] = useState<string | null>(null);
  const [found, setFound] = useState<{ q: string; list: Found[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const q = (typed ?? saved).trim();
  if (!engine || !syncConfigured()) return null;

  const find = async () => {
    setNote('');
    setFound(null);
    if (q.length < 3) return setNote('Type at least 3 letters.');
    if (!online) return setNote('The search needs a connection. You can still scan an invitation, ask someone, or come back later.');
    setBusy(true);
    try {
      if (!saved) await setSetting(db, key, q);
      setFound({ q, list: await engine.findGroups(q, level.kinds) });
      onLooked();
    } catch (e) {
      const m = (e as Error).message;
      setNote(/Too many/.test(m) ? m : 'The search did not work this time. You can scan an invitation, ask someone, or try again later.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Field label={level.search!.label} value={typed ?? saved} onChangeText={setTyped} placeholder={level.search!.hint} maxLength={80} returnKeyType="search" onSubmitEditing={() => void find()} />
      <Button label="Search for a group" icon="search" busy={busy} onPress={() => void find()} />
      {!!note && <Card><P>{note}</P></Card>}
      {!!found?.list.length && (
        <>
          <Links rows={found.list.map((g) => ({
            key: g.group_id, icon: `${level.icon}-outline`, title: g.name, detail: `${g.type} · ${g.place}`,
            href: `/join?code=${g.code}&name=${encodeURIComponent(g.name)}&type=${g.type}${more}` as Href,
          }))} />
          <P mute size={14}>Anyone can start a group under any name. An organizer confirms you before you are in.</P>
        </>
      )}
      {found && !found.list.length && <Card><P>{`No group found for “${found.q}”.`}</P><P mute size={14}>Not every group is listed, so it is worth asking someone who may know.</P></Card>}
    </>
  );
}
