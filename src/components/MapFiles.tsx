import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { setSetting, useQuery } from '../db';
import { hasUpdate, type MapManifest } from '../lib/core/mapstyle.ts';
import { downloadMap, getMapPacks, listMaps, mapsConfigured, megabytes, removeMap } from '../lib/maps';
import { close, Confirm } from './Page';
import { Button, Card, P, useOnline } from './ui';

export function MapFiles() {
  const packs = useQuery(getMapPacks, []);
  const db = useSQLiteContext();
  const online = useOnline();
  const [offer, setOffer] = useState<MapManifest | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (online && mapsConfigured()) void listMaps().then(setOffer);
  }, [online]);
  return (
    <Card>
      {packs.map((p) => (
        <View key={p.id} style={{ gap: 6 }}>
          <P size={15}>{p.name}: on this phone ({megabytes(p.bytes)}, map from {p.date}).</P>
          {packs.length > 1 && <Button ghost label={`Show ${p.name}`} onPress={() => { void setSetting(db, 'mapShown', p.id); close(); }} />}
          <Confirm label="Remove from this phone" sure={`Remove the map of ${p.name}? You can download it again with a connection.`} onConfirm={() => removeMap(db, p.id)} />
        </View>
      ))}
      {!online && <P mute size={14}>Connect to the internet to download or update a map.</P>}
      {online && !offer && <P mute size={14}>{mapsConfigured() ? 'Looking for maps…' : 'Maps are not set up for this version of the app.'}</P>}
      {offer?.maps
        .filter((m) => packs.every((p) => p.id !== m.id || hasUpdate(p, offer, m)))
        .map((m) => (
          <Button
            key={m.id}
            busy={busy === m.id}
            label={busy === m.id ? 'Downloading… keep the app open' : `${packs.some((p) => p.id === m.id) ? 'Update' : 'Download'} map of ${m.name} (${megabytes(m.bytes)})`}
            onPress={async () => {
              if (busy) return;
              setBusy(m.id);
              setNote('');
              const ok = await downloadMap(db, offer, m.id);
              setBusy(null);
              setNote(ok ? `The map of ${m.name} is on this phone.` : 'The download stopped. Try again on Wi-Fi.');
            }}
          />
        ))}
      {!!note && <P>{note}</P>}
      <P mute size={13}>Maps are large. Use Wi-Fi if you can.</P>
    </Card>
  );
}
