import { Stack } from 'expo-router';
import { Platform, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ReadyBridge } from '../components/Readiness';
import { DatabaseProvider } from '../db/provider';
import { AlertsBridge } from '../lib/alerts';
import { BluetoothBridge } from '../lib/bluetooth';
import { PushBridge } from '../lib/push';
import { RegionBridge } from '../lib/region';
import { RemindersBridge } from '../lib/reminders';
import { SyncProvider } from '../lib/sync';
import { WhereaboutsBridge } from '../lib/whereabouts';

const modal = { presentation: 'modal', animation: 'slide_from_bottom' } as const;

export default function RootLayout() {
  // Most screens have a dark bar at the top. These pages are plain, and fill the whole screen on Android.
  const plain = { statusBarStyle: useColorScheme() === 'dark' ? 'light' : 'dark' } as const;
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
          <Stack screenOptions={{ headerShown: false, animation: 'fade', statusBarStyle: 'light' }}>
            <Stack.Screen name="welcome" options={plain} />
            <Stack.Screen name="emergency" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="practice" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="evacuate" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="pass-on" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            {['step/[id]', 'group/[id]', 'person/[id]', 'paper', 'invite', 'join', 'connect', 'region', 'sharing', 'privacy', 'account', 'move', 'alerts', 'timer', 'card', 'keep', 'board', 'lessons', 'kids', 'log', 'places', 'map'].map((name) => (
              <Stack.Screen key={name} name={name} options={Platform.OS === 'android' ? { ...modal, ...plain } : modal} />
            ))}
          </Stack>
        </SyncProvider>
      </DatabaseProvider>
    </SafeAreaProvider>
  );
}
