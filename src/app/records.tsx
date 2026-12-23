// My records: what is kept safe on this phone, in one place.
import { Links } from '../components/List';
import { Page } from '../components/Page';

export default function Records() {
  return (
    <Page title="My records" sub="On this phone, unless you send it">
      <Links
        rows={[
          { href: '/cards', title: 'Emergency cards', detail: 'For a paramedic: conditions, medication, who to call', icon: 'medkit-outline' },
          { href: '/sheet', title: 'Rescue sheet', detail: 'Who is home, who needs help, and where to look', icon: 'people-outline' },
          { href: '/letter', title: 'If I die', detail: 'Where things are, and who to call', icon: 'mail-outline' },
          { href: '/keep?kind=doc', title: 'Documents', detail: 'Photos of ID, insurance and prescriptions', icon: 'document-text-outline' },
          { href: '/keep?kind=home', title: 'Home inventory', detail: 'Proof of what you own, before you need it', icon: 'home-outline' },
          { href: '/keep?kind=kit', title: 'Kit dates', detail: 'A reminder before things expire', icon: 'calendar-outline' },
        ]}
      />
    </Page>
  );
}
