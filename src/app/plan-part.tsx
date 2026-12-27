// The quieter parts of a plan: whose it is, the basics it uses, and where it comes from.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Basics } from '../components/Basics';
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { Card, H, P } from '../components/ui';
import { PLAN_SOURCES, partOf, planOf, sourcesOf, type PlanScenario } from '../content/plans';
import { named } from '../lib/core/kind.ts';
import { sidesFor } from '../lib/core/plans.ts';
import { useOwners, type Owner } from '../lib/plans';
import { useTheme } from '../lib/theme';

export default function PlanPart() {
  const { part, id, group = '', moment } = useLocalSearchParams<{ part: 'whose' | 'basics' | 'about'; id: string; group?: string; moment?: string }>();
  const plan = planOf(id);
  const owners = useOwners();
  if (!plan) return <Page title="Plans"><P>This plan is not on this phone.</P></Page>;
  if (!owners) return <Page title={plan.title}>{null}</Page>;
  const owner = owners.find((o) => o.id === group) ?? owners[0];

  if (part === 'whose') return <Page title="Whose plan?" sub={plan.title}><Whose plan={plan} owners={owners} on={moment ? undefined : owner.id} moment={moment} /></Page>;
  if (part === 'basics') {
    return (
      <Page title="The basics" group={owner}>
        <P>Every plan uses these, so you only save them once.</P>
        <Basics owner={owner} />
      </Page>
    );
  }
  const at = owner.changedAt[plan.id];
  const roles = sidesFor(plan.sides, owner.side).some((s) => s.moments.some((m) => partOf(m, owner.side).roles));
  return (
    <Page title={`About the ${plan.title.toLowerCase()} plan`} group={owner}>
      <Card>
        <H size={17}>{at ? (owner.id ? `${owner.name}’s own plan` : 'Your own plan') : 'Starter plan'}</H>
        <P>{owner.side === 'home'
          ? `${at ? '' : 'Ready to use as it is. '}Nobody has a set job: whoever is home shares them out, most important first.`
          : `${at ? '' : 'Ready to use as it is. '}It names no one, because nobody knows who ${owner.side === 'kin' ? 'can help that day' : 'will be here'}. ${roles ? 'Roles are' : 'Jobs are'} shared out when it happens.`}</P>
        {!!at && <P mute size={14}>{`Last changed ${new Date(at).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}.`}</P>}
        {!owner.canEdit && <P mute size={14}>Organizers can change this plan.</P>}
      </Card>
      <H size={17}>Where it comes from</H>
      <P>{[...new Set(sourcesOf(plan, owner.side).map((s) => PLAN_SOURCES[s].name))].join(', ')}.</P>
      <P>Not yet reviewed by emergency professionals. If officials tell you something different, follow them.</P>
    </Page>
  );
}

/** With a moment, only those with something to do together then, and each opens that moment. */
function Whose({ plan, owners, on, moment }: { plan: PlanScenario; owners: Owner[]; on?: string; moment?: string }) {
  const t = useTheme();
  const icon = (o: Owner) => (o.side === 'home' ? 'home-outline' : 'people-outline');
  if (moment) {
    const m = plan.sides.flatMap((s) => s.moments).find((x) => x.id === moment);
    const theirs = owners.filter((o) => m && o.side !== 'home' && partOf(m, o.side).roles);
    return <Links rows={theirs.map((o) => ({ key: o.id, href: `/plan-moment?id=${plan.id}&group=${o.id}&moment=${moment}`, icon: icon(o), title: named(o) }))} />;
  }
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: 16, overflow: 'hidden' }}>
      {owners.map((o, i) => (
        // Back to the plan underneath, now showing this one.
        <Pressable
          key={o.id} onPress={() => router.dismissTo(`/plan/${plan.id}?group=${o.id}` as Href)}
          accessibilityRole="radio" accessibilityState={{ checked: o.id === on }} accessibilityLabel={named(o)}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: t.line, opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name={icon(o)} size={24} color={t.lakeText} />
          <Text style={{ flex: 1, fontWeight: '700', fontSize: 17, color: t.ink }}>{named(o)}</Text>
          {o.id === on && <Ionicons name="checkmark" size={22} color={t.lakeText} />}
        </Pressable>
      ))}
    </View>
  );
}
