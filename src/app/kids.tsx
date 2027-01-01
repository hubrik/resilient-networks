// A few minutes with a child: where we meet, who we call, and a bag of their
// own. No name or age is asked, and nothing here is sent anywhere.
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { Page } from '../components/Page';
import { Card, CheckRow, H, P } from '../components/ui';
import { getAnswers, getSetting, setSetting, useQuery } from '../db';
import { useTheme } from '../lib/theme';

const BAG = ['A warm sweater', 'My water bottle', 'A snack I like', 'A flashlight', 'Something to hug', 'A book, cards or crayons'];

function Ask({ q, a, missing }: { q: string; a: string; missing: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <Card style={{ minHeight: 96, justifyContent: 'center' }}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: t.ink }}>{q}</Text>
        {open ? <Text style={{ fontSize: 22, color: a ? t.safeText : t.fireText, fontWeight: '700' }}>{a || missing}</Text> : <P mute>Say it out loud, then tap to check.</P>}
      </Card>
    </Pressable>
  );
}

export default function Kids() {
  const db = useSQLiteContext();
  const plan = useQuery(getAnswers, {}).plan ?? {};
  const bag = useQuery((d) => getSetting<string[]>(d, 'kidsBag', []), []);
  const missing = 'Ask your grown-up to fill this in: Getting ready, Your home.';
  const full = BAG.every((x) => bag.includes(x));
  return (
    <Page title="Kids' corner">
      <P size={18}>Being ready is a team job, and you are on the team.</P>
      <H>Do you know?</H>
      <Ask q="Where do we meet?" a={String(plan.meet ?? '')} missing={missing} />
      <Ask q="Who do we all call or text?" a={String(plan.contact ?? '')} missing={missing} />
      <Ask q="What number do we call if someone is in danger?" a="911. Say where you are first." missing="" />
      <H>My own bag</H>
      {BAG.map((x, i) => <CheckRow key={x} n={i + 1} big label={x} checked={bag.includes(x)} onToggle={() => void setSetting(db, 'kidsBag', bag.includes(x) ? bag.filter((y) => y !== x) : [...bag, x])} />)}
      {full && <Card><P size={18}>Your bag is ready. Well done! Now show your family where you keep it.</P></Card>}
      <H>Try it</H>
      <P size={18}>Walk to the meeting place together. Take your bag. Is it too heavy?</P>
    </Page>
  );
}
