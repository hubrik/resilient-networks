// What a group has to do, and who is doing it. Yours comes first.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Adder } from '../components/Adder';
import { DateField } from '../components/DateField';
import { Links } from '../components/List';
import { LockGate } from '../components/LockGate';
import { Confirm, Page } from '../components/Page';
import { TaskRow, Who } from '../components/TaskRow';
import { Button, Field, H, P } from '../components/ui';
import { postOf } from '../lib/core/news.ts';
import type { SetupData } from '../lib/core/setup.ts';
import { useEngine } from '../lib/sync';
import { useWork, type Todo } from '../lib/todo';
import { named } from '../lib/core/kind.ts';

export default function TodoPage() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const w = useWork(id);
  const engine = useEngine();
  if (!w.group) return <Page title="To do"><P>This group is not on this phone.</P></Page>;
  const open = w.todos.filter((x) => !x.done);
  const part = (title: string, list: Todo[]) => list.length > 0 && (
    <>
      <H size={17}>{title}</H>
      {list.map((x) => {
        const item = w.work.tasks.find((i) => i.id === x.ref);
        const ask = w.work.asks.find((i) => i.id === x.ref);
        const change = (patch: SetupData) => void (x.setup
          ? engine?.setSetup(id, `${x.setup.step}.${x.setup.key}`, patch)
          : item ? engine?.saveItem(id, 'task', { ...item.data, ...patch }, item.id)
            : ask && engine?.saveItem(id, 'notice', { ...ask.data, posted: postOf(ask as never).posted, ...patch }, ask.id));
        return (
          <TaskRow
            key={x.ref} w={w} taskRef={x.ref} label={x.title} s={x} onChange={change}
            go={x.setup ? { label: 'Open this step', href: `/setup-step?group=${id}&step=${x.setup.step}` } : x.post ? { label: 'Read the post', href: `/post?group=${id}&id=${x.ref}` } : undefined}
            filledIn={x.setup && w.setup?.steps.find((s) => s.id === x.setup!.step)?.tasks.find((k) => k.key === x.setup!.key)?.type !== 'check'}
            more={item && w.organizer && <Confirm label="Remove" sure={`Remove “${x.title}” for everyone?`} onConfirm={() => engine?.removeItem(item.id)} />}
          />
        );
      })}
    </>
  );
  return (
    <Page title="To do" sub={named(w.group)}>
      <LockGate>
        {w.organizer && <Adder label="Add something to do">{(done) => <NewTask w={w} onAdd={(d) => { void engine?.saveItem(id, 'task', d); done(); }} />}</Adder>}
        {!open.length && <P mute>Nothing to do right now.{w.organizer ? ' Add something, or give a setup task to someone.' : ' Organizers add things here.'}</P>}
        {part('Yours', open.filter((x) => x.mine))}
        {part(open.some((x) => x.mine) ? 'Everyone else' : 'For the group', open.filter((x) => !x.mine))}
        {w.setup && w.next && <Links rows={[{ href: `/setup?group=${id}`, icon: 'people-outline', title: w.setup.title, detail: `${w.done} of ${w.steps.length} steps done` }]} />}
        {w.group.state === 'active' && (
          <Links rows={[
            { href: `/yearly?group=${id}`, icon: 'refresh-outline', title: 'Yearly check', detail: 'People, places, supplies and practice' },
            { href: `/pack?group=${id}`, icon: 'print-outline', title: 'Print the plan', detail: 'For the fridge, and people without a phone' },
          ]} />
        )}
        {part('Done', w.todos.filter((x) => x.done).slice(-10).reverse())}
      </LockGate>
    </Page>
  );
}

function NewTask({ w, onAdd }: { w: ReturnType<typeof useWork>; onAdd: (d: Record<string, unknown>) => void }) {
  const [what, setWhat] = useState('');
  const [who, setWho] = useState<string | null>(null);
  const [due, setDue] = useState<number | null>(null);
  const [note, setNote] = useState('');
  return (
    <>
      <Field label="What needs doing?" value={what} onChangeText={setWhat} maxLength={120} placeholder="e.g. Borrow a projector for the meeting" />
      {w.group?.state === 'active' && <Who w={w} value={who ?? undefined} onChange={setWho} />}
      <DateField label="By when? (optional)" value={due} start={w.now + 7 * 86400_000} min={w.now} optional onChange={setDue} />
      <P mute size={14}>Everyone in the group can see this. Leave out private details.</P>
      <Button label="Add" onPress={() => {
        if (!what.trim()) return setNote('Write what needs doing first.');
        onAdd({ what: what.trim(), ...(who ? { who } : {}), ...(due ? { due: new Date(due).setHours(9, 0, 0, 0) } : {}) });
      }} />
      {!!note && <P>{note}</P>}
    </>
  );
}
