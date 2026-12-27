// One preparation step: short, saved as you go, with a small celebration.
// Opened from an emergency (`now`), it only shows what was saved: no progress,
// no praise, and nothing to change by accident.
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { close, Page } from '../../components/Page';
import { PetsRow } from '../../components/Pets';
import { Button, Card, CheckRow, Chip, Field, H, LinkButton, P, WithHelp } from '../../components/ui';
import { progress, tasksFor } from '../../content/steps';
import { getAnswers, setAnswer, useQuery } from '../../db';
import { useRegion } from '../../lib/region';
import { useTheme } from '../../lib/theme';

export default function StepScreen() {
  const { id, now } = useLocalSearchParams<{ id: string; now?: string }>();
  const calm = now === '1';
  const db = useSQLiteContext();
  const t = useTheme();
  const all = useQuery(getAnswers, {});
  const region = useRegion();
  const list = region.steps;
  const step = list.find((s) => s.id === id);
  if (!step) return null;
  const a = all[step.id] ?? {};
  const p = progress(step, all);
  const doneCount = list.filter((s) => progress(s, all).complete).length;
  const next = list.find((s) => !progress(s, all).complete);
  const save = (key: string, value: unknown) => setAnswer(db, step.id, key, value);

  return (
    <Page title={step.title}>
        {calm ? null : p.complete ? (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 12 }}>
            <Svg width={120} height={120} viewBox="0 0 140 140">
              <Circle cx={70} cy={70} r={62} fill={t.safe} />
              <Path d="M42 72l18 18 38-40" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <H size={24}>{step.title}: done</H>
            <P>{doneCount} of {list.length} steps complete. Nice work.</P>
            {next && <Button label={`Next: ${next.title}`} color={t.fire} onPress={() => router.replace(`/step/${next.id}`)} style={{ alignSelf: 'stretch' }} />}
            <P mute size={14}>You can still change your answers below.</P>
          </View>
        ) : (
          <>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: t.line, overflow: 'hidden' }}>
              <View style={{ height: 8, width: `${(p.done / p.total) * 100}%`, backgroundColor: t.fire }} />
            </View>
            <P mute size={14}>{p.done} of {p.total} · about {step.minutes} min · saved as you go</P>
            <Card>
              <P>{step.why}</P>
              {step.link && <LinkButton link={step.link} />}
            </Card>
          </>
        )}

        {tasksFor(step, all).map((task) => {
          const v = a[task.key];
          if (task.type === 'check') {
            return (
              <WithHelp key={task.key} help={task} label={task.label}>
                <CheckRow label={task.label} checked={!!v} onToggle={() => save(task.key, !v)} />
              </WithHelp>
            );
          }
          if (task.type === 'choices') {
            const sel = (v as string[]) ?? [];
            const toggle = (o: string) => {
              let next = sel;
              if (o === task.none) next = sel.includes(o) ? [] : [o];
              else {
                next = sel.filter((x) => x !== task.none);
                next = next.includes(o) ? next.filter((x) => x !== o) : [...next, o];
              }
              save(task.key, next);
            };
            return (
              <WithHelp key={task.key} help={task} label={task.label}>
                <View style={{ gap: 8 }}>
                  <Text style={{ fontWeight: '700', color: t.ink }}>{task.label}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {task.options.map((o) => <Chip key={o} label={o} on={sel.includes(o)} onPress={() => toggle(o)} />)}
                  </View>
                </View>
              </WithHelp>
            );
          }
          if (calm) {
            return (
              <Card key={task.key}>
                <P mute size={14}>{task.label}</P>
                <Text style={{ fontSize: 20, fontWeight: '700', color: v ? t.ink : t.mute }}>{v ? String(v) : 'Not set yet'}</Text>
              </Card>
            );
          }
          return (
            <WithHelp key={task.key} help={task} label={task.label}>
              <Field
                label={task.label} wrap={task.type === 'text'}
                value={v === undefined ? '' : String(v)}
                keyboardType={task.type === 'number' ? 'number-pad' : 'default'}
                onEndEditing={(e) => save(task.key, e.nativeEvent.text.trim())}
              />
            </WithHelp>
          );
        })}
        {(step.id === 'household' || step.tasks === 'kit') && <PetsRow calm={calm} />}
        {calm && step.tasks !== 'kit' && <Button label="Change these" ghost onPress={() => router.setParams({ now: '' })} />}
        <Button label={calm ? 'Back to the steps' : 'Done for now'} onPress={close} />
    </Page>
  );
}
