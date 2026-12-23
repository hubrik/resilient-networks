// Where you are, in words to read out to 911. Worked out on the phone, with no
// signal needed, and sent to nobody.
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { AppState, Linking, Text } from 'react-native';
import { callbackFor } from '../content/callback';
import { chain } from '../content/regions';
import { getSetting, useQuery } from '../db';
import { sayPoint, textFor911, trust, type Fix } from '../lib/core/tell911.ts';
import { getRegion } from '../lib/region';
import { useTheme } from '../lib/theme';
import { getSheet } from '../lib/vital';
import { Fact, Panel, Status } from './EmergencyKit';
import { Button } from './ui';

type Allowed = 'checking' | 'yes' | 'ask' | 'settings';
const read = (p: Location.LocationPermissionResponse): Allowed => (p.granted ? 'yes' : p.canAskAgain ? 'ask' : 'settings');
const toFix = (p: Location.LocationObject): Fix => ({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy ?? null, at: p.timestamp });

/** As exact as the phone can be. The other screens settle for about 100 m, to save the battery. */
function useFix() {
  const [allowed, setAllowed] = useState<Allowed>('checking');
  const [fix, setFix] = useState<Fix | null>(null);
  const [off, setOff] = useState(false);
  const [tries, setTries] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const check = () => void Location.getForegroundPermissionsAsync().then((p) => setAllowed(read(p))).catch(() => setAllowed('ask'));
    check();
    // Back from the phone's settings, where location may have been turned on.
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      check();
      setTries((n) => n + 1);
    });
    const tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, []);
  useEffect(() => {
    if (allowed !== 'yes') return;
    let live = true;
    let sub: Location.LocationSubscription | null = null;
    const take = (p: Location.LocationObject | null) => {
      if (!live || !p) return;
      setOff(false);
      setNow(Date.now());
      setFix((was) => (was && was.at > p.timestamp ? was : toFix(p)));
    };
    void Location.getLastKnownPositionAsync({ maxAge: 60 * 60_000 }).then(take).catch(() => {});
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.Highest, distanceInterval: 0, timeInterval: 5000 }, take)
      .then((s) => (live ? (sub = s) : s.remove()))
      .catch(() => live && setOff(true));
    return () => {
      live = false;
      sub?.remove();
    };
  }, [allowed, tries]);
  const ask = () => void Location.requestForegroundPermissionsAsync().then((p) => setAllowed(read(p))).catch(() => setAllowed('settings'));
  return { allowed, fix, off, now, ask };
}

/** `text` adds a message to copy, for people who can text 911 by satellite. Practice never makes one. */
export function Tell911({ text, practice }: { text?: boolean; practice?: boolean }) {
  const t = useTheme();
  const { allowed, fix, off, now, ask } = useFix();
  const [copied, setCopied] = useState(false);
  const callback = useQuery(async (d) => {
    const r = await getRegion(d);
    return r.id ? callbackFor(chain(r.id, r.packs)) : null;
  }, null);
  // This screen opens without the app lock, so what the lock protects stays off it.
  const mine = useQuery(async (d) => ((await getSetting(d, 'appLock', false)) ? { name: '', home: '' } : { name: await getSetting(d, 'myName', ''), home: (await getSheet(d)).address?.trim() ?? '' }), { name: '', home: '' });
  const said = fix && sayPoint(fix);
  const how = fix && trust(fix, now);
  const copy = () => practice ? setCopied(true) : void Clipboard.setStringAsync(textFor911(fix, mine.name, Date.now())).then(() => setCopied(true)).catch(() => {});
  return (
    <>
      <Panel title="Tell 911 where you are">
        {said && how
          ? (
            <>
              <Fact first big icon="location" label="You are at" value={`${said[0]}\n${said[1]}`} />
              <Text style={{ fontSize: 15, lineHeight: 21, paddingHorizontal: 14, paddingBottom: 12, color: how.poor ? t.redText : t.mute, fontWeight: how.poor ? '700' : '400' }}>{how.text}</Text>
            </>
          )
          : (
            <Text style={{ fontSize: 16, lineHeight: 23, padding: 14, color: t.ink }}>
              {off
                ? 'This phone could not find where you are. Check that location is on in its settings. Say an address, a crossroad or a landmark.'
                : allowed === 'yes' || allowed === 'checking'
                  ? 'Finding where you are. Outdoors is faster. Do not wait to call: say an address, a crossroad or a landmark.'
                  : 'This phone can show where you are, even with no signal. Do not wait to call.'}
            </Text>
          )}
        {!!mine.home && <Fact icon="home" label="If you are at home" value={mine.home} />}
      </Panel>
      {(allowed === 'ask' || allowed === 'settings') && (
        <Button ghost icon="locate" label={allowed === 'ask' ? 'Show where I am' : 'Allow location in settings'} onPress={allowed === 'ask' ? ask : () => void Linking.openSettings().catch(() => {})} />
      )}
      {text && <Button ghost icon={copied ? 'checkmark' : 'copy'} label={copied ? (practice ? 'Practice: it would be copied now' : 'Copied. Paste it, then fill in the rest') : 'Copy a message for 911'} onPress={copy} />}
      <Status icon="phone-portrait">This stays on your phone until you say it or send it.</Status>
      {!!callback && <Status icon="call">{callback}</Status>}
    </>
  );
}
