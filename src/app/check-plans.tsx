// Check my plans: what is missing before anything happens, each with the page that fixes it.
import { useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { H, P } from '../components/ui';
import { gaps, type Gap } from '../lib/core/gaps.ts';
import { useOwners } from '../lib/plans';
import { named } from '../lib/core/kind.ts';

export default function CheckPlans() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const owners = useOwners();
  const [now] = useState(() => Date.now());
  if (!owners) return <Page title="Check my plans">{null}</Page>;
  const shown = owners.filter((o) => !group || o.id === group);
  const all = gaps(owners, now);
  const rows = (list: Gap[]) => <Links rows={list.map((g) => ({ key: g.key, href: g.href as Href, title: g.title, detail: g.detail }))} />;
  return (
    <Page title="Check my plans" sub={group ? named(shown[0]) : undefined}>
      <P>What could go wrong because it is not written down or agreed yet. Fix one now, and leave the rest for later.</P>
      {shown.map((o) => {
        const mine = all.filter((g) => g.owner === o.id);
        const [fix, talk] = [mine.filter((g) => !g.talk), mine.filter((g) => g.talk)];
        return (
          <View key={o.id} style={{ gap: 10 }}>
            <H>{named(o)}</H>
            {fix.length ? rows(fix) : <P>Nothing is missing.</P>}
            {fix.length > 0 && !o.canEdit && <P mute size={14}>Organizers can change these. Tell one of them what you found.</P>}
            {talk.length > 0 && <><H size={17}>Talk about</H>{rows(talk)}</>}
          </View>
        );
      })}
      <P mute size={14}>This looks only at what is saved on this phone, and what it finds is not sent to anyone. It cannot tell if a plan is a good one. Practising shows you that.</P>
    </Page>
  );
}
