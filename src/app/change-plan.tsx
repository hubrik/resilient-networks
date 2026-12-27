// Makes a starter plan fit one home or group, in three short pages: what is different, what needs
// doing, and what happens with only a few people. Everything saves as it is changed.
import { useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Adder } from '../components/Adder';
import { Fold } from '../components/Fold';
import { Links } from '../components/List';
import { close, Page } from '../components/Page';
import { Numbered, whoWrote } from '../components/PlanParts';
import { Button, Card, Chip, Field, H, P } from '../components/ui';
import { partOf, planOf, roleOf, type Fit, type Moment, type PlanScenario, type Side } from '../content/plans';
import { ALL, asks, deal, move, sidesFor, stepsFrom, type Change, type OurJob, type OurRole } from '../lib/core/plans.ts';
import { ourSide, useOwners, type Owner } from '../lib/plans';
import { useEngine } from '../lib/sync';
import { useTheme } from '../lib/theme';
import { named } from '../lib/core/kind.ts';

const FITS: Record<Fit, [home: string, hood: string]> = {
  children: ['Children', 'Children'], pets: ['Pets', 'Pets'], livestock: ['Horses or livestock', 'Horses or livestock'],
  help: ['Someone who needs more time to leave', 'People who need more time to leave'], medicine: ['Daily medication', 'Daily medication'],
  power: ['Medical equipment that needs power', 'Medical equipment that needs power'], nocar: ['No car', 'People without a car'],
};
/** A name for something people added. Letters only, and never the same as one of ours. */
const newKey = () => `own${Array.from({ length: 14 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')}`;
type Save = (key: string, patch: Change, plan?: string) => Promise<boolean>;

export default function ChangePlan() {
  const { id, group = '' } = useLocalSearchParams<{ id: string; group?: string }>();
  const t = useTheme();
  const engine = useEngine();
  const plan = planOf(id);
  const owner = useOwners()?.find((o) => o.id === group);
  const [at, setAt] = useState(0);
  const [note, setNote] = useState('');
  const sides = plan && owner ? sidesFor(plan.sides, owner.side) : [];
  const [sideId, setSide] = useState('');
  const side = sides.find((s) => s.id === sideId) ?? sides[0];
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owner || !engine || !side) return <Page title={plan.title}>{null}</Page>;
  if (!owner.canEdit) return <Page title={plan.title} sub={named(owner)}><P>Only organizers can change this plan. Tell one of them what you would change.</P></Page>;

  const questions = asks(plan.sides, owner.side, roleOf);
  const pages = [...(questions.length ? ['fit' as const] : []), 'jobs' as const, 'few' as const];
  const page = pages[at];
  const save: Save = async (key, patch, to = plan.id) => {
    try {
      await engine.setPlan(owner.id, to, key, patch);
      setNote('');
      return true;
    } catch (e) {
      setNote((e as Error).message);
      return false;
    }
  };
  const next = async () => {
    // What was not tapped is a "no", so jobs nobody here needs go away.
    if (page === 'fit') for (const f of questions) if (owner.fit[f] === undefined) await save(`fit.${f}`, { v: false }, ALL);
    if (at < pages.length - 1) setAt(at + 1);
    else close();
  };
  return (
    // A new page starts at its top.
    <Page key={page} title={plan.title} sub={`${named(owner)} · ${at + 1} of ${pages.length}`} onClose={at ? () => setAt(at - 1) : close}>
      {page === 'fit' && <Different questions={questions} owner={owner} save={save} />}
      {page !== 'fit' && sides.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sides.map((s) => <Chip key={s.id} label={s.title} on={s.id === side.id} onPress={() => setSide(s.id)} />)}
        </View>
      )}
      {page === 'jobs' && <Jobs key={side.id} plan={plan} side={side} owner={owner} save={save} />}
      {page === 'few' && <Few key={side.id} plan={plan} side={side} owner={owner} />}
      {!!note && <P>{note}</P>}
      <Button label={at < pages.length - 1 ? 'Next' : 'Done'} color={t.fire} onPress={() => void next()} />
    </Page>
  );
}

function Different({ questions, owner, save }: { questions: Fit[]; owner: Owner; save: Save }) {
  const home = owner.side === 'home';
  const fixed = questions.filter((f) => owner.said[f]);
  return (
    <>
      <H>What is different for you?</H>
      <P>Tap everything that fits. Jobs you do not need are left out, in every plan.</P>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {questions.map((f) => <Chip key={f} label={FITS[f][home ? 0 : 1]} on={!!owner.fit[f]} onPress={() => { if (!owner.said[f]) void save(`fit.${f}`, { v: !owner.fit[f] }, ALL); }} />)}
      </View>
      {!home && <P mute size={14}>Do not write down who. This is only about what the group may need.</P>}
      {fixed.length > 0 && home && (
        <>
          <P mute size={14}>{`Already saved about your home: ${fixed.map((f) => FITS[f][0].toLowerCase()).join(', ')}. To change that, open your household.`}</P>
          <Links rows={[{ href: (owner.mine ? '/step/household' : `/setup?group=${owner.id}`) as Href, title: 'Open household', icon: 'home-outline' }]} />
        </>
      )}
    </>
  );
}

function Jobs({ plan, side, owner, save }: { plan: PlanScenario; side: Side; owner: Owner; save: Save }) {
  const { roles, jobs } = ourSide(plan, side, owner);
  const withRoles = side.moments.filter((m) => partOf(m, owner.side).roles);
  const home = owner.side === 'home';
  return (
    <>
      <H>What needs doing?</H>
      <P>{home ? 'Open one to change it. Leave out names: nobody knows who will be home.' : 'Open one to change it. Leave out names: nobody knows who will be here.'}</P>
      {side.moments.map((m) => <MomentJobs key={m.id} m={m} title={home ? 'Jobs' : 'Jobs for everyone'} jobs={jobs(m)} owner={owner} save={save} />)}
      {withRoles.length > 0 && (
        <>
          <H>Roles, most important first</H>
          <P>With few people, only the first ones are filled. Put what matters most at the top.</P>
          {roles.shown.map((r) => <RoleEdit key={r.key} role={r} list={roles.shown} owner={owner} save={save} />)}
          <Hidden outer list={roles.hidden.map((r) => ({ key: `role.${r.key}`, label: r.title }))} save={save} />
          <NewRole moments={withRoles} last={roles.shown.at(-1)?.rank ?? 0} save={save} />
        </>
      )}
      <P mute size={14}>The emergency guide’s own steps are always shown too. They cannot be changed.</P>
    </>
  );
}

function MomentJobs({ m, title, jobs, owner, save }: { m: Moment; title: string; jobs: { shown: OurJob[]; hidden: OurJob[] }; owner: Owner; save: Save }) {
  const n = jobs.shown.length;
  return (
    <Fold title={m.title} detail={`${title}: ${n}${jobs.hidden.length ? `, ${jobs.hidden.length} left out` : ''}`} icon={m.icon} urgent={m.urgent}>
      {jobs.shown.map((j) => (
        <Fold key={j.key} inside title={j.text} detail={whoWrote(j.ours, owner)}>
          {j.fixed ? <P mute>This one keeps people safe, so its words stay and it cannot be left out.</P> : <Typed label="In your words" value={j.text} max={300} tall={70} onSave={(text) => (text || j.ours !== 'added' ? save(`${m.id}.${j.key}`, { text }) : save(`${m.id}.${j.key}`, { off: true }))} />}
          <Order list={jobs.shown} item={j} fixed={j.fixed} name={(k) => `${m.id}.${k}`} save={save} />
        </Fold>
      ))}
      <Hidden list={jobs.hidden.map((j) => ({ key: `${m.id}.${j.key}`, label: j.text }))} save={save} />
      <Adder label="Add a job" ghost>
        {(done) => <NewJob onSave={async (text) => { if (await save(`${m.id}.${newKey()}`, { text, rank: (jobs.shown.at(-1)?.rank ?? 0) + 1 })) done(); }} />}
      </Adder>
    </Fold>
  );
}

function NewJob({ onSave }: { onSave: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  return (
    <>
      <Field label="What has to be done?" value={text} onChangeText={setText} maxLength={300} placeholder="e.g. Turn on the roof sprinklers" />
      <Button label="Save job" onPress={() => { if (text.trim()) void onSave(text.trim()); }} />
    </>
  );
}

/** Saves when someone is done typing, also when they leave while still typing. */
function Typed({ label, value, max, tall, onSave }: { label: string; value: string; max: number; /** Several lines, at least this high. */ tall?: number; onSave: (v: string) => void }) {
  const typed = useRef<string | null>(null);
  const latest = useRef(onSave);
  useEffect(() => { latest.current = onSave; });
  const flush = () => {
    if (typed.current !== null) latest.current(typed.current.trim());
    typed.current = null;
  };
  useEffect(() => flush, []);
  return <Field label={label} value={value} maxLength={max} multiline={!!tall} onChangeText={(x) => { typed.current = x; }} onBlur={flush} style={tall ? { minHeight: tall, textAlignVertical: 'top' } : undefined} />;
}

function Order({ list, item, fixed, name, save }: { fixed?: boolean; list: { key: string; rank: number }[]; item: { key: string }; name: (key: string) => string; save: Save }) {
  const i = list.findIndex((x) => x.key === item.key);
  const go = async (by: 1 | -1) => { for (const [k, rank] of move(list, item.key, by)) await save(name(k), { rank }); };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {i > 0 && <Button label="Move up" ghost onPress={() => void go(-1)} />}
      {i < list.length - 1 && <Button label="Move down" ghost onPress={() => void go(1)} />}
      {!fixed && <Button label="Leave out" ghost onPress={() => void save(name(item.key), { off: true })} />}
    </View>
  );
}

function Hidden({ list, outer, save }: { outer?: boolean; list: { key: string; label: string }[]; save: Save }) {
  if (!list.length) return null;
  return (
    <Fold inside={!outer} title={`Left out: ${list.length}`}>
      {list.map((x) => (
        <View key={x.key} style={{ gap: 6 }}>
          <P>{x.label}</P>
          <Button label="Put back" ghost onPress={() => void save(x.key, { off: false })} />
        </View>
      ))}
    </Fold>
  );
}

const lines = (steps: string[]) => steps.map((s, i) => `${i + 1}. ${s}`).join('\n');

function RoleEdit({ role: r, list, owner, save }: { role: OurRole; list: OurRole[]; owner: Owner; save: Save }) {
  const key = `role.${r.key}`;
  return (
    <Fold title={r.title} detail={[r.about, whoWrote(r.ours, owner)].filter(Boolean).join(' · ')}>
      <Numbered lines={r.steps} />
      {!!r.gear && <P>{`Equipment: ${r.gear}`}</P>}
      <Order list={list} item={r} name={(k) => `role.${k}`} save={save} />
      <Fold inside title="Change the words">
        <Typed label="Name of the role" value={r.title} max={80} onSave={(title) => { if (title || r.ours !== 'added') void save(key, { title }); }} />
        <Typed label="What it is for" value={r.about} max={300} onSave={(about) => void save(key, { about })} />
        <Typed label="Steps" value={lines(r.steps)} max={5000} tall={140} onSave={(x) => void save(key, { steps: stepsFrom(x) })} />
        <Typed label="Equipment, and where it is" value={r.gear ?? ''} max={500} onSave={(gear) => void save(key, { gear })} />
      </Fold>
    </Fold>
  );
}

function NewRole({ moments, last, save }: { moments: Moment[]; last: number; save: Save }) {
  const [x, setX] = useState({ title: '', about: '', steps: '', gear: '' });
  const [at, setAt] = useState([moments[0].id]);
  const [note, setNote] = useState('');
  const steps = stepsFrom(x.steps);
  return (
    <Adder label="Add a role, or copy in one you have" ghost>
      {(done) => (
        <>
          <P mute>Already have role cards? Paste one here, word for word. Everyone in the group can read it, so leave out door codes and names.</P>
          <Field label="Name of the role" value={x.title} onChangeText={(title) => setX((o) => ({ ...o, title }))} maxLength={80} placeholder="e.g. Hydrant lead" />
          <Field label="What it is for" value={x.about} onChangeText={(about) => setX((o) => ({ ...o, about }))} maxLength={300} />
          <Field label="Steps, one on each line" value={x.steps} onChangeText={(v) => setX((o) => ({ ...o, steps: v }))} maxLength={5000} multiline style={{ minHeight: 140, textAlignVertical: 'top' }} />
          {steps.length > 0 && <Fold inside title={`This makes ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`} detail="Check them"><Numbered lines={steps} /></Fold>}
          <Field label="Equipment, and where it is" value={x.gear} onChangeText={(gear) => setX((o) => ({ ...o, gear }))} maxLength={500} />
          <H size={17}>When is it needed?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {moments.map((m) => <Chip key={m.id} label={m.title} on={at.includes(m.id)} onPress={() => setAt(at.includes(m.id) ? at.filter((k) => k !== m.id) : [...at, m.id])} />)}
          </View>
          {!!note && <P>{note}</P>}
          <Button label="Save role" onPress={async () => {
            if (!x.title.trim() || !steps.length) return setNote('Give it a name and at least one step.');
            if (!at.length) return setNote('Choose when it is needed.');
            if (steps.length > 25) return setNote('That is more than 25 steps. Split it into two roles.');
            if (!(await save(`role.${newKey()}`, { title: x.title.trim(), about: x.about.trim(), steps, gear: x.gear.trim(), at, rank: last + 1 }))) return setNote('That is too long for one role. Split it in two.');
            setX({ title: '', about: '', steps: '', gear: '' });
            setNote('');
            done();
          }} />
        </>
      )}
    </Adder>
  );
}

function Few({ plan, side, owner }: { plan: PlanScenario; side: Side; owner: Owner }) {
  const byRole = side.moments.some((m) => partOf(m, owner.side).roles);
  const { jobs, rolesAt } = ourSide(plan, side, owner);
  const moments = side.moments.filter((m) => (byRole ? partOf(m, owner.side).roles : jobs(m).shown.length));
  const [at, setAt] = useState(moments[0]?.id);
  const [n, setN] = useState(byRole ? 3 : 1);
  const m = moments.find((x) => x.id === at) ?? moments[0];
  const roles = m ? rolesAt(m) : [];
  return (
    <>
      <H>{byRole ? 'What if only a few of you are there?' : owner.side === 'home' ? 'What if only some of you are home?' : 'What if only some of you can help?'}</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(byRole ? [2, 3, 5, 8] : [1, 2, 3]).map((x) => <Chip key={x} label={x === 1 ? '1 person' : `${x} people`} on={x === n} onPress={() => setN(x)} />)}
      </View>
      {moments.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {moments.map((x) => <Chip key={x.id} label={x.title} on={x.id === m.id} onPress={() => setAt(x.id)} />)}
        </View>
      )}
      {m && (byRole ? (
        <>
          <Card>
            <H size={17}>Filled first</H>
            <Numbered lines={roles.slice(0, n).map((r) => r.title)} />
          </Card>
          <Card>
            <H size={17}>{roles.length > n ? 'Nobody left for' : 'Every role is filled'}</H>
            {roles.length > n && <P>{roles.slice(n).map((r) => r.title).join(', ')}</P>}
            <P mute size={14}>One person can hold two roles. Some, such as sweepers, need more than one person.</P>
          </Card>
          <P>Is something important left over? Go back and move it up.</P>
        </>
      ) : (
        <>
          {deal(jobs(m).shown, n).map((list, i) => (
            <Card key={i}>
              <H size={17}>{n === 1 ? 'In this order' : `Person ${i + 1}`}</H>
              {list.length ? <Numbered lines={list.map((j) => j.text)} /> : <P mute>Helps the others</P>}
            </Card>
          ))}
          <P>Is something important too far down? Go back and move it up.</P>
        </>
      ))}
      <P mute size={14}>{owner.id ? `Your changes are saved, and everyone in ${owner.name} gets them when their phone is next online.` : 'Your changes are saved on this phone.'}</P>
    </>
  );
}
