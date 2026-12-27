// Linked groups: what this group sends to a larger one, and the totals that smaller ones send here.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { LockGate } from '../components/LockGate';
import { useNow } from '../components/LateCard';
import { Choice } from '../components/Choice';
import { Confirm, Page, Row, Toggle } from '../components/Page';
import { Button, Card, H, P } from '../components/ui';
import { NO_LIVE, getGroup, getGroups, getItems, getLinks, getLive, useQuery, type Group } from '../db';
import { ANSWER_FRESH, FEWEST, inWords, linksTo, received, sum } from '../lib/core/links.ts';
import { useEngine } from '../lib/sync';
import { when } from '../lib/when';
import { named } from '../lib/core/kind.ts';

export default function Linked() {
  const { group: id = '' } = useLocalSearchParams<{ group?: string }>();
  const { group } = useQuery((d) => getGroup(d, id), { group: null, members: [] }, id);
  if (!group || group.state !== 'active') return <Page title="Linked groups"><P>Invite someone to this group first. Then you can link it.</P></Page>;
  return <Page title="Linked groups" sub={named(group)}><LockGate><Totals group={group} /><Larger group={group} /></LockGate></Page>;
}

/** Numbers from smaller groups. Never who. */
function Totals({ group }: { group: Group }) {
  const now = useNow();
  const live = useQuery((d) => getLive(d, group.id), NO_LIVE, group.id);
  const all = received(useQuery((d) => getItems(d, group.id, 'total'), [], group.id), now);
  if (!all.length || (group.broadcast && group.role !== 'organizer')) return null;
  const nameOf = (u: string) => (!u || u === live.uid ? 'you' : live.members.find((m) => m.user_id === u)?.name || 'an organizer there');
  return (
    <>
      <H size={20}>{inWords(sum(all))}</H>
      <P mute size={14}>Only numbers, from groups that chose to send them. Someone in two groups counts twice. To ask about a number, talk to the person who sent it.</P>
      <Card>
        {all.map((s) => <Row key={s.from} title={s.name} detail={`${inWords(s)}. ${when(s.at)}, from ${nameOf(s.owner)}${s.at < now - ANSWER_FRESH ? '. This may be out of date' : ''}`} />)}
      </Card>
    </>
  );
}

function Larger({ group }: { group: Group }) {
  const engine = useEngine();
  const links = useQuery((d) => getLinks(d, group.id), null, group.id);
  const groups = useQuery(getGroups, []);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const organizer = group.role === 'organizer';
  if (!links) return null;
  const could = groups.filter((g) => g.id !== group.id && g.state === 'active' && linksTo(group.kind, g.kind) && !links.some((l) => l.larger?.id === g.id));
  return (
    <>
      {links.map((l) => (
        <Card key={l.id} style={{ gap: 10 }}>
          <H size={17}>{l.larger?.name ?? l.name}</H>
          {organizer && engine ? (
            <>
              <Toggle
                label="Send totals" value={l.totals} onChange={(v) => { setNote(''); void engine.sendTotals(group.id, l.id, v); }}
                hint={`Only this group’s name and numbers, such as “41 safe, 2 need help”. Never who. Nothing is sent while there are fewer than ${FEWEST} people here.`}
              />
              {l.totals && l.larger && l.mine !== true && (
                <>
                  <P>{l.mine === undefined ? `Another organizer turned this on. Send this group’s totals to ${l.larger.name} from your phone too?` : 'Your phone does not send them. Another organizer’s may.'}</P>
                  <Button label={l.mine === undefined ? 'Yes, send them' : 'Send them from my phone'} onPress={() => void engine.answerTotals(group.id, l.id, true)} />
                  {l.mine === undefined && <Button label="No" ghost onPress={() => void engine.answerTotals(group.id, l.id, false)} />}
                </>
              )}
              {!l.larger && <P mute size={14}>You are not in {l.name} yourself. The numbers go from the phone of an organizer who is in both groups.</P>}
              <P mute size={14}>News from there shows on your News page, and you choose what to pass on.</P>
              <Confirm label="End the link" sure={`Stop sending totals to ${l.name}, and stop showing its news here?`} onConfirm={() => void engine.unlink(group.id, l.id)} />
            </>
          ) : <P>{l.totals ? 'Organizers send this group’s name and numbers there, such as “41 safe, 2 need help”. Never who.' : 'Nothing is sent there. Organizers may pass its news on to you.'}</P>}
        </Card>
      ))}
      {!links.length && <P>{organizer ? 'Link this group to your community, city or region. You can then pass its news on here, and send it totals if this group agrees.' : 'This group is not linked to a larger one.'}</P>}
      {organizer && engine && (could.length ? (open ? (
        <Card style={{ gap: 10 }}>
          <P>Which larger group?</P>
          {could.map((g) => <Choice key={g.id} title={g.name} detail={g.type} onPress={() => { setOpen(false); engine.linkTo(group.id, g.id).then(() => setNote('Linked. Totals are off until you turn them on. Ask your group first.'), (e: Error) => setNote(e.message)); }} />)}
          <Button label="Cancel" ghost onPress={() => setOpen(false)} />
        </Card>
      ) : <Button label="Link to a larger group" ghost={links.length > 0} onPress={() => setOpen(true)} />)
        : !links.length && linksTo(group.kind, 'City or region') && <P mute size={14}>First join the larger group yourself, with an invitation from its organizers. It then shows up here.</P>)}
      {!!note && <P>{note}</P>}
    </>
  );
}
