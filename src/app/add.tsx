// Everything that adds to People, behind the + at the top.
import { Links } from '../components/List';
import { Page } from '../components/Page';

export default function Add() {
  return (
    <Page title="Add or join">
      <Links
        rows={[
          { href: '/person/new?pick=1', title: 'Add a person', detail: 'From your contacts, or by hand', icon: 'person-add-outline' },
          { href: '/join', title: 'Join a group', detail: 'Scan a code or type one', icon: 'qr-code-outline' },
          { href: '/new-group', title: 'Start a group', detail: 'Family, street or community', icon: 'add-circle-outline' },
          { href: '/connect', title: 'Connect in person', detail: 'With someone beside you. Works with no signal', icon: 'phone-portrait-outline' },
          { href: '/organize', title: 'Organize your neighbourhood', detail: 'Seven steps to bring people together', icon: 'people-outline' },
        ]}
      />
    </Page>
  );
}
