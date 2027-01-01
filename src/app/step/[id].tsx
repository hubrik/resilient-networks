// One preparation step: short, saved as you go, with a small celebration.
// Opened from an emergency (`now`), it only shows what was saved: no progress,
// no praise, and nothing to change by accident.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Links } from '../../components/List';
import { close, Page } from '../../components/Page';
import { PetsRow } from '../../components/Pets';
import { TaskLink } from '../../components/Task';
import { Button, Card, CheckRow, Chip, Field, H, LinkButton, P, WithHelp } from '../../components/ui';
import { keptAt, personal, progress, tasksFor } from '../../content/steps';
import { getGroups, setAnswer, useQuery } from '../../db';
import { getFireRisk, getReady, homeSteps, NOT_READ } from '../../lib/ready';
import { useRegion } from '../../lib/region';
import { useTheme } from '../../lib/theme';

export default function StepScreen() {
  const { id, now } = useLocalSearchParams<{ id: string; now?: string }>();
  const calm = now === '1';
  const db = useSQLiteContext();
  const t = useTheme();
  const { answers: all, seen } = useQuery(getReady, NOT_READ);
  const fire = useQuery(getFireRisk, false);
  const together = useQuery(getGroups, []).some((g) => g.household && g.state === 'active');
  const region = useRegion();
  const step = region.steps.find((s) => s.id === id);
  if (!step) return null;
  // The household's steps lead to each other, and so do a person's own.
  const list = step.home ? homeSteps(region.steps, fire || step.id === 'firesmart') : personal(region.steps);
  const p = progress(step, all, seen);
  const packing = step.id === 'bag' || step.tasks === 'kit';
  const tasks = tasksFor(step, all);
  const ticks = tasks.filter((x) => x.type === 'check');
  const doneCount = list.filter((s) => progress(s, all, seen).complete).length;
  const next = list.find((s) => !progress(s, all, seen).complete);

  return (
    <Page title={step.title}>
        {calm ? null : p.complete ? (
          <View style={{ alignItems: 'center', gap: 12, paddingVertical: 12 }}>
            <Svg width={120} height={120} viewBox="0 0 140 140">
              <Circle cx={70} cy={70} r={62} fill={t.safe} />
              <Path d="M42 72l18 18 38-40" fill="none" stroke="#fff" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <H size={24}>This step is done</H>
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

        {tasks.map((task) => {
          const [at, key] = keptAt(step, task);
          const v = all[at]?.[key];
          const save = (value: unknown) => setAnswer(db, at, key, value);
          if (task.type === 'check') {
            const saw = !!task.auto && seen.includes(task.auto);
            return (
              <WithHelp key={task.key} help={task} label={task.label}>
                <View style={{ gap: 2 }}>
                  <CheckRow n={ticks.indexOf(task) + 1} label={task.label} checked={saw || !!v} onToggle={() => { if (!saw) void save(!v); }} />
                  {saw && !!task.sees && <P mute size={14}>{task.sees}</P>}
                  {!!task.go && !saw && !v && <TaskLink label={task.go.label} onPress={() => router.push(task.go!.href as Href)} />}
                </View>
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
              void save(next);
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
              <View style={{ gap: 6 }}>
                <Field
                  label={task.label} wrap={task.type === 'text'}
                  value={v === undefined ? '' : String(v)}
                  keyboardType={task.type === 'number' ? 'number-pad' : 'default'}
                  onEndEditing={(e) => save(e.nativeEvent.text.trim())}
                />
                {!!task.ask && <P mute size={14}>{task.ask}</P>}
              </View>
            </WithHelp>
          );
        })}
        {!calm && tasks.some((x) => x.type === 'text') && <P mute size={14}>{together ? 'What you write is shared with the family you live with, and with nobody else.' : 'What you write stays on this phone.'}</P>}
        {(step.id === 'household' || packing) && <PetsRow calm={calm} />}
        {step.id === 'bag' && together && <Links rows={[{ href: calm ? '/step/kit?now=1' : '/step/kit', icon: 'home-outline', title: 'Household kit', detail: 'The list you share at home' }]} />}
        {calm && !packing && <Button label="Change these" ghost onPress={() => router.setParams({ now: '' })} />}
        <Button label={calm ? 'Back to the steps' : 'Done for now'} onPress={close} />
    </Page>
  );
}
