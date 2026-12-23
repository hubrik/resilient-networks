// Copying the card into the phone's own medical screen, which shows while the phone is locked.
// No app can fill it in, so each line has a Copy button.
import * as Clipboard from 'expo-clipboard';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { LockGate } from '../components/LockGate';
import { Page } from '../components/Page';
import { Button, Card, Chip, H, LinkButton, P } from '../components/ui';
import { useQuery } from '../db';
import { cardSign, FORM_LINE, needsCopy, phoneLines, type MedCard } from '../lib/core/card.ts';
import { useTheme } from '../lib/theme';
import { getMyCard, saveCard } from '../lib/vital';

const STEPS = {
  ios: ['Open the Health app, and tap your picture at the top.', 'Tap Medical ID, then Edit.', 'Copy each line from here into the matching place. Use Medical Notes for the rest.', 'Turn on Show When Locked. This is what lets a paramedic see it.', 'Turn on Share During Emergency Call if your phone offers it, then tap Done.'],
  android: ['Open the Safety app. If you do not have one, open Settings and search for "emergency information".', 'Find your medical information.', 'Copy each line from here into the matching place.', 'Turn on the choice to show it when the phone is locked. The words differ from phone to phone.'],
};
const LINKS = {
  ios: { label: 'Apple: set up your Medical ID', url: 'https://support.apple.com/105072' },
  android: { label: 'Google: add emergency information', url: 'https://support.google.com/android/answer/9319337' },
};

export default function CardPhone() {
  const c = useQuery(getMyCard, null as MedCard | null);
  return <Page title="Your phone's lock screen"><LockGate>{c && <Body c={c} />}</LockGate></Page>;
}
function Body({ c }: { c: MedCard }) {
  const db = useSQLiteContext();
  const t = useTheme();
  const [os, setOs] = useState<'ios' | 'android'>(Platform.OS === 'ios' ? 'ios' : 'android');
  const [copied, setCopied] = useState('');
  const rows: [string, string][] = [...phoneLines(c), ...(c.form ? [['For the notes', FORM_LINE] as [string, string]] : [])];
  if (!rows.length) return <P>Fill in your card first, then copy it from here.</P>;
  const same = c.copied !== undefined && !needsCopy(c);
  return (
    <>
      <P>Your phone has its own medical screen. A paramedic can open it without unlocking your phone, which they cannot do with this app.</P>
      {Platform.OS === 'web' && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="iPhone" on={os === 'ios'} onPress={() => setOs('ios')} />
          <Chip label="Android" on={os === 'android'} onPress={() => setOs('android')} />
        </View>
      )}
      <Card style={{ gap: 10 }}>
        {STEPS[os].map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={{ width: 22, fontWeight: '800', fontSize: 17, color: t.lakeText }}>{i + 1}</Text>
            <View style={{ flex: 1 }}><P>{s}</P></View>
          </View>
        ))}
      </Card>
      <LinkButton link={LINKS[os]} />
      <H size={17}>Copy each line</H>
      {rows.map(([label, v]) => (
        <Card key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <P mute size={14}>{label}</P>
            <P>{v}</P>
          </View>
          <Button ghost label={copied === label ? 'Copied' : 'Copy'} spoken={copied === label ? `${label} copied` : `Copy ${label}`} onPress={() => void Clipboard.setStringAsync(v).then(() => setCopied(label), () => {})} />
        </Card>
      ))}
      <Card style={{ borderLeftWidth: 5, borderLeftColor: t.fire }}>
        <Text style={{ fontWeight: '800', color: t.ink }}>Before you add emergency contacts there</Text>
        <P size={15}>After an emergency call, your phone may send those people where you are. Add only people you would want to find you.</P>
      </Card>
      <Button label={same ? 'Done, and up to date' : 'I have copied it all'} color={same ? t.safe : t.fire} onPress={() => void saveCard(db, { ...c, copied: cardSign(c) })} />
      <P mute size={14}>{same ? 'When you change your card, this app asks you to copy it again.' : 'Then this app can tell you when the two no longer match.'} Anyone who picks up your phone can read what is on that screen.</P>
    </>
  );
}
