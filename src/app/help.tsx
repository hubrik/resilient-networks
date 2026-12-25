// How to reach the people who run the app, and the pages the app stores link to.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking } from 'react-native';
import { Page } from '../components/Page';
import { Button, LinkButton, P } from '../components/ui';
import { CONTACT, POLICY, SUPPORT, mailto } from '../lib/core/report.ts';

export default function Help() {
  const [note, setNote] = useState('');
  return (
    <Page title="Help and contact">
      <P>In danger? Call 911 or your local emergency number. Nobody watches our email for emergencies.</P>
      <Button label="Email us" icon="mail-outline" onPress={() => void Linking.openURL(mailto('Resilient Networks: help')).catch(() => setNote('No email app opened. Copy the address instead.'))} />
      <Button label="Copy the address" ghost onPress={() => void Clipboard.setStringAsync(CONTACT).then(() => setNote('Copied.')).catch(() => {})} />
      <P mute size={14}>{CONTACT}</P>
      {!!note && <P>{note}</P>}
      <P>To report a person, open their name in the group. To report a post or a reply, open the post.</P>
      <LinkButton link={SUPPORT} />
      <LinkButton link={POLICY} />
    </Page>
  );
}
