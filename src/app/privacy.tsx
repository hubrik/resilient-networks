// The privacy notice: two short screens in plain language.
import { router } from 'expo-router';
import { useState } from 'react';
import { close, Page } from '../components/Page';
import { Button, H, LinkButton, P } from '../components/ui';
import { useStorage } from '../db/provider';
import { POLICY } from '../lib/core/report.ts';

const Points = ({ list }: { list: string[] }) => <>{list.map((x) => <P key={x}>{'\u2022'} {x}</P>)}</>;

export default function Privacy() {
  const { mode } = useStorage();
  const [page, setPage] = useState(1);
  if (page === 1) {
    return (
      <Page title="Privacy" sub="1 of 2">
        <H size={22}>Your information lives on your phone</H>
        <Points list={[
          'No account is needed. Your plan, people, notes and photos are saved on this phone.',
          mode === 'encrypted' ? 'They are locked with encryption, so someone who takes the files off this phone cannot read them. Damage photos added by older versions are ordinary files inside the app.'
            : mode === 'plain' ? 'This test version of the app cannot encrypt them. The installed version does.'
              : 'Your saved information could not be opened just now, so nothing you enter will be kept. Close the app and open it again.',
          'Your location is used on this phone to choose local guidance and to see whether an official alert covers you. It is only sent if you turn that on for a group.',
          'Your contacts are never uploaded. Only the people you pick are added, and only here. If you open someone’s contact info, the app looks them up on this phone.',
          'No ads, no tracking, and nothing is sold.',
        ]} />
        <Button label="Next: when you share" onPress={() => setPage(2)} />
      </Page>
    );
  }
  return (
    <Page title="Privacy" sub="2 of 2" onClose={() => setPage(1)}>
      <H size={22}>When you join or invite someone</H>
      <Points list={[
        'What you share is locked on your phone and unlocked on theirs (end-to-end encryption). Our computers pass it on and cannot read it.',
        'Our computers can see which anonymous accounts are in which group, the kind and size of the group, and when messages are sent. They need this to deliver them. If you make a poster or short code, they also see the group\u2019s name. If an organizer lets people find a neighbourhood or town group, anyone with the app can see its name, type and area.',
        'It is kept in Canada. Check-ins are deleted after 30 days, and locations after three.',
        'If you add an email, it is stored only to get you back in. The emails with your code are sent by Resend, a company in the United States, which keeps them for 30 days.',
        'A location goes only to groups where you turned it on, only while Emergency or a timed check-in is open, and as roughly or exactly as you chose.',
        'Official alerts are fetched from the agencies for your whole region, so they do not learn where you are.',
        'Notifications pass through Apple or Google and never say who or what.',
        'The Ask screen answers on this phone. If this version has an online assistant and you turn it on there, your questions go to us and to Anthropic, an AI company, in readable form.',
        'You can leave a group, export your data, or delete everything at any time. People keep what you already sent them.',
      ]} />
      <LinkButton link={POLICY} />
      <Button label="See what I'm sharing" onPress={() => router.replace('/sharing')} />
      <Button label="Copy or delete my data" ghost onPress={() => router.replace('/account?part=data')} />
      <Button label="Done" ghost onPress={close} />
    </Page>
  );
}
