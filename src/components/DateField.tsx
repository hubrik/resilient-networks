// A day or a time, chosen with the phone's own picker instead of typed.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { readDate } from '../lib/core/plan.ts';
import { useTheme } from '../lib/theme';
import { Button, Field } from './ui';

type Props = {
  label: string; mode?: 'date' | 'time';
  /** Milliseconds, or null while nothing is chosen. */
  value: number | null; onChange: (v: number | null) => void;
  /** Where the picker opens when nothing is chosen. */
  start: number;
  /** The earliest day that can be chosen. */
  min?: number;
  /** Shows a way to go back to no date. */
  optional?: boolean;
};

export function DateField(p: Props) {
  // The picker has no web version, so the browser build keeps a typed field.
  return Platform.OS === 'web' ? <Typed {...p} /> : <Picked {...p} />;
}

function Picked({ label, mode = 'date', value, onChange, start, min, optional }: Props) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const shown = value === null ? null : mode === 'time'
    ? new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : new Date(value).toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
  const empty = mode === 'time' ? 'Choose a time' : 'Choose a day';
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontWeight: '700', color: t.ink }}>{label}</Text>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${shown ?? empty}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
      >
        <Ionicons name={mode === 'time' ? 'time-outline' : 'calendar-outline'} size={22} color={t.lakeText} />
        <Text style={{ flex: 1, fontSize: 16, color: shown ? t.ink : t.mute }}>{shown ?? empty}</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={new Date(value ?? start)}
          mode={mode}
          // On an iPhone these sit in the page. Android ignores them and opens its own window.
          display={Platform.OS === 'ios' ? (mode === 'time' ? 'spinner' : 'inline') : 'default'}
          minimumDate={min === undefined ? undefined : new Date(min)}
          accentColor={t.lakeText}
          themeVariant={t.dark ? 'dark' : 'light'}
          onValueChange={(_, d) => {
            onChange(d.getTime());
            if (Platform.OS === 'android') setOpen(false);
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
      {/* The picker already shows a day, so Done keeps it even if it was not touched. */}
      {open && Platform.OS === 'ios' && <Button label="Done" ghost onPress={() => { onChange(value ?? start); setOpen(false); }} />}
      {optional && value !== null && !open && <Button label="No date" ghost onPress={() => onChange(null)} />}
    </View>
  );
}

function Typed({ label, mode = 'date', value, onChange }: Props) {
  const two = (n: number) => String(n).padStart(2, '0');
  const d = value === null ? null : new Date(value);
  const [text, setText] = useState(!d ? '' : mode === 'time' ? `${two(d.getHours())}:${two(d.getMinutes())}` : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`);
  return (
    <Field label={label} value={text} placeholder={mode === 'time' ? '19:00' : '2027-03-15'} maxLength={10} onChangeText={(v) => {
      setText(v);
      onChange(mode === 'time' ? readDate('2027-01-01', v) : readDate(v));
    }} />
  );
}
