import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BottomBar } from '../components/BottomBar';
import { Loaded, Loading } from '../components/Loading';
import { MenuFrame } from '../components/Menu';
import { ReadyBridge } from '../components/Readiness';
import { UpdateToast } from '../components/UpdateToast';
import { DatabaseProvider } from '../db/provider';
import { AlertsBridge } from '../lib/alerts';
import { BluetoothBridge } from '../lib/bluetooth';
import { FULL_SCREEN } from '../lib/nav';
import { PushBridge } from '../lib/push';
import { RegionBridge } from '../lib/region';
import { RemindersBridge } from '../lib/reminders';
import { SyncProvider } from '../lib/sync';
import { UpdateBridge } from '../lib/update';
import { WhereaboutsBridge } from '../lib/whereabouts';

const full = { presentation: 'fullScreenModal', animation: 'slide_from_bottom' } as const;
// No presentation is set, so a page opened from Emergency shows on top of it.
const page = { animation: Platform.OS === 'android' ? 'slide_from_right' : 'default' } as const;
const HOMES = ['index', 'people', 'places', 'toolkit'];
const PAGES = [
  'plans', 'plan/[id]', 'change-plan', 'check-plans', 'step/[id]', 'steps', 'add', 'my-people', 'groups', 'new-group', 'level', 'listing', 'group/[id]', 'everyone', 'news', 'post', 'write-post', 'yearly', 'pack', 'room', 'linked', 'meetings', 'meeting', 'plan-meeting', 'run-meeting', 'group-settings', 'organize', 'setup', 'setup-step', 'todo', 'person/[id]', 'person-invite', 'paper', 'invite', 'invite-in-person', 'invite-distance', 'invite-poster', 'invitation', 'join', 'connect', 'region', 'settings', 'sharing', 'privacy', 'help', 'report', 'account', 'move',
  'alerts', 'timer', 'records', 'repairs', 'card', 'keep', 'board', 'lessons', 'kids', 'log', 'map', 'map-files', 'place/[id]', 'new-place', 'move-place', 'recover', 'ask', 'pets', 'pet/[id]', 'pet-edit', 'pet-send',
  'cards', 'card-print', 'card-phone', 'sheet', 'sheet-view', 'sheet-share', 'sheet-register', 'overdue', 'letter', 'group-part', 'more', 'plan-moment', 'plan-part', 'person-groups',
];

export default function RootLayout() {
  // The main screens have a dark bar at the top. Pages are plain.
  const plain = { statusBarStyle: useColorScheme() === 'dark' ? 'light' : 'dark' } as const;
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const onReady = useCallback(() => setReady(true), []);
  const onDone = useCallback(() => setLoading(false), []);
  return (
    <SafeAreaProvider>
      <DatabaseProvider>
        <SyncProvider>
          <RegionBridge />
          <PushBridge />
          <AlertsBridge />
          <RemindersBridge />
          <WhereaboutsBridge />
          <ReadyBridge />
          <BluetoothBridge />
          <UpdateBridge />
          <View style={{ flex: 1 }}>
            <MenuFrame>
              <Stack screenOptions={{ headerShown: false, animation: 'fade', statusBarStyle: 'light', ...(loading && plain) }}>
                {HOMES.map((name) => <Stack.Screen key={name} name={name} />)}
                <Stack.Screen name="welcome" options={plain} />
                {FULL_SCREEN.map((name) => <Stack.Screen key={name} name={name} options={full} />)}
                {PAGES.map((name) => <Stack.Screen key={name} name={name} options={{ ...page, ...plain }} />)}
              </Stack>
            </MenuFrame>
            <UpdateToast />
          </View>
          <BottomBar />
          <Loaded onReady={onReady} />
        </SyncProvider>
      </DatabaseProvider>
      {loading && <Loading ready={ready} onDone={onDone} />}
    </SafeAreaProvider>
  );
}
