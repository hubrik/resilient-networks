// One plan: the moments to pick from, and the few things that make it ready. Each opens its own page.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { filledIn } from '../../components/Basics';
import { Links, type LinkRow } from '../../components/List';
import { Page } from '../../components/Page';
import { TaskLink } from '../../components/Task';
import { Button, Card, Chip, H, P } from '../../components/ui';
import { planOf } from '../../content/plans';
import { practiceKey, practicesOf } from '../../lib/core/gaps.ts';
import { named } from '../../lib/core/kind.ts';
import { sidesFor } from '../../lib/core/plans.ts';
import { useOwners } from '../../lib/plans';
import { useEngine } from '../../lib/sync';
import { useTheme } from '../../lib/theme';

const YEAR = 365 * 86400_000;
const day = (ms: number) => new Date(ms).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });

export default function PlanScreen() {
  const { id, group } = useLocalSearchParams<{ id: string; group?: string }>();
  const t = useTheme();
  const engine = useEngine();
  const plan = planOf(id);
  const owners = useOwners();
  const [sideId, setSide] = useState('');
  const [now] = useState(() => Date.now());
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owners) return <Page title={plan.title}>{null}</Page>;
  const owner = owners.find((o) => o.id === group) ?? owners[0];
  const sides = sidesFor(plan.sides, owner.side);
  const side = sides.find((s) => s.id === sideId) ?? sides[0];
  const q = `id=${plan.id}&group=${owner.id}`;

  const at = owner.changedAt[plan.id];
  const tried = owner.practised[practiceKey(plan.id, side.id)];
  const missing = owner.basics.length - filledIn(owner);
  const ready: LinkRow[] = [
    owner.canEdit
      ? { href: `/change-plan?${q}`, icon: 'create-outline', title: at ? 'Change it' : 'Make it ours', detail: !at ? 'Still the starter plan' : now - at > YEAR ? `Last changed ${day(at)}. Look through it again.` : `Last changed ${day(at)}` }
      : { href: `/plan-part?part=about&${q}`, icon: 'document-text-outline', title: at ? `${owner.name}’s own plan` : 'Starter plan', detail: 'Organizers can change it' },
    { href: `/plan-part?part=basics&${q}`, icon: 'location-outline', title: 'The basics', detail: missing ? `${missing} of ${owner.basics.length} not saved yet` : 'All saved', tone: missing ? t.fireText : undefined },
    ...(practicesOf(plan.id, side.id, owner.side).length ? [{
      href: `/practice?plan=${plan.id}&side=${side.id}${owner.id ? `&group=${owner.id}` : ''}`, icon: 'flag-outline', title: 'Practise it',
      detail: !tried ? 'Not practised yet' : `Last practised ${day(tried)}${at > tried ? '. It has changed since.' : now - tried > YEAR ? '. Try it again.' : ''}`,
    } as LinkRow] : []),
  ];
  return (
    <Page
      title={plan.title} group={owners.length > 1 ? undefined : owner}
      link={owners.length > 1 ? { label: `${named(owner)} · Change`, spoken: `${named(owner)}. Change whose plan this is`, onPress: () => router.push(`/plan-part?part=whose&${q}`) } : undefined}
    >
      {owner.waiting.length > 0 && (
        <Card>
          <H size={17}>Share the changes you made at home?</H>
          <P>{`You changed a plan on this phone before it was shared. Add those changes to ${owner.name}, so everyone has them. Nothing they changed is replaced.`}</P>
          <Button label={`Add to ${owner.name}`} onPress={() => void engine?.givePlans(owner.id)} />
        </Card>
      )}
      {sides.length > 1 && (
        <View style={{ gap: 8 }}>
          <H size={17}>Which one?</H>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sides.map((s) => <Chip key={s.id} label={s.title} on={s.id === side.id} onPress={() => setSide(s.id)} />)}
          </View>
          {!!side.about && <P mute>{side.about}</P>}
        </View>
      )}
      <H size={17}>What is happening?</H>
      <Links rows={side.moments.map((m) => ({ key: m.id, href: `/plan-moment?${q}&moment=${m.id}&from=plan`, icon: m.icon, title: m.title, detail: m.about, urgent: m.urgent }))} />
      <H size={17}>Get it ready</H>
      <Links rows={ready} />
      <View>
        <P mute size={13}>Not yet reviewed by emergency professionals.</P>
        <TaskLink flush label="About this plan" onPress={() => router.push(`/plan-part?part=about&${q}`)} />
      </View>
    </Page>
  );
}
