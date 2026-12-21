// Ask: the layered assistant. Works with no internet from saved guides.
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Page, Toggle } from '../components/Page';
import { getSetting, setSetting, useQuery } from '../db';
import { Button, Chip, Field, P, useOnline } from '../components/ui';
import { ask, cloudConfigured, cloudProvider, type Reply } from '../lib/assistant';
import { isOnline, supabase, useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';

type Msg = { me: boolean; text: string; source?: string; layer?: Reply['layer'] };
const LAYER: Record<Reply['layer'], string> = { cloud: 'Online', device: 'On this phone', guides: 'From saved guides' };

export default function Ask() {
  const t = useTheme();
  const online = useOnline();
  const db = useSQLiteContext();
  const engine = useEngine();
  const cloud = useQuery((d) => getSetting(d, 'cloudAsk', false), false);
  const [q, setQ] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const send = async (text: string) => {
    const v = text.trim();
    if (!v) return;
    setQ('');
    setMsgs((m) => [...m, { me: true, text: v }]);
    const r = await ask(v, [cloudProvider(isOnline, () => getSetting(db, 'cloudAsk', false), async () => {
      await engine?.ensureUser();
      const { data } = await supabase!.auth.getSession();
      return { authorization: `Bearer ${data.session?.access_token ?? ''}` };
    })]);
    setMsgs((m) => [...m, { me: false, text: r.text, source: r.source, layer: r.layer }]);
  };
  // A question typed in Toolkit is asked once, on arrival.
  const { q: first } = useLocalSearchParams<{ q?: string }>();
  const asked = useRef(false);
  useEffect(() => {
    if (!first || asked.current) return;
    asked.current = true;
    void send(first);
  });
  return (
    <Page title="Ask">
      <P mute size={14}>
        Ask anything about getting ready, staying safe or recovering. {!online ? 'You are offline, so answers come from the guides saved on this phone.' : cloud && cloudConfigured ? 'Answers come from the online assistant when it can answer.' : 'Answers come from the guides saved on this phone.'}
      </P>
      {msgs.map((m, i) => (
        <View key={i} style={{ alignSelf: m.me ? 'flex-end' : 'stretch', maxWidth: m.me ? '85%' : '100%', backgroundColor: m.me ? t.lake : t.bg, borderRadius: 14, padding: 12 }}>
          <Text style={{ color: m.me ? '#fff' : t.ink, fontSize: 16 }}>{m.text}</Text>
          {m.layer && <Text style={{ color: t.mute, fontSize: 12, marginTop: 4 }}>{LAYER[m.layer]}: {m.source}</Text>}
        </View>
      ))}
      <Field label="Your question" value={q} onChangeText={setQ} onSubmitEditing={() => send(q)} returnKeyType="send" placeholder="e.g. What goes in my kit?" />
      <Button label="Ask" color={t.fire} onPress={() => send(q)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['Heavy smoke', 'What goes in my kit?', 'I smell gas', 'Insurance claim'].map((s) => <Chip key={s} label={s} on={false} onPress={() => send(s)} />)}
      </View>
      {cloudConfigured && <Toggle label="Online assistant" hint="Uses AI to answer from the same guides. Your question leaves this phone, unlike everything else: our server and Anthropic, the AI company, can read it. Leave out names and addresses. Our server does not save it. AI can be wrong." value={cloud} onChange={(v) => void setSetting(db, 'cloudAsk', v)} />}
      <P mute size={13}>If anyone is in danger, call 911.</P>
    </Page>
  );
}
