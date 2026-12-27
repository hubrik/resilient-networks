// A search box over a list of rows.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';
import { matches } from '../lib/core/search.ts';
import { useTheme } from '../lib/theme';
import { Links, type LinkRow } from './List';
import { Field, H, P } from './ui';

/** `find` is the text a search looks through. */
export type FindRow = LinkRow & { find: string };

/** `label` is only read aloud: the icon says what the box is for. */
export function Finder({ label, parts }: { label: string; parts: { title?: string; rows: FindRow[] }[] }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const shown = parts.map((p) => ({ ...p, rows: p.rows.filter((r) => matches(q, r.find)) })).filter((p) => p.rows.length > 0);
  return (
    <>
      <View style={{ justifyContent: 'center' }}>
        <Field bare label={label} placeholder="Search" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" returnKeyType="search" style={{ paddingLeft: 44 }} />
        <Ionicons name="search" size={20} color={t.mute} style={{ position: 'absolute', left: 14, pointerEvents: 'none' }} />
      </View>
      {shown.length === 0 && <View accessibilityLiveRegion="polite"><P mute>Nothing matches “{q.trim()}”.</P></View>}
      {shown.map((p, i) => (
        <View key={p.title ?? i} style={{ gap: 10 }}>
          {!!p.title && <H size={18}>{p.title}</H>}
          <Links rows={p.rows} />
        </View>
      ))}
    </>
  );
}
