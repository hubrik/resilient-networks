// My records: what is kept safe on this phone, in one place.
import { Links } from '../components/List';
import { Page } from '../components/Page';

export default function Records() {
  return (
    <Page title="My records" sub="Only on this phone">
      <Links
        rows={[
          { href: '/card', title: 'Emergency card', detail: 'Conditions, medication and who to call', icon: 'medkit-outline' },
          { href: '/keep?kind=doc', title: 'Documents', detail: 'Photos of ID, insurance and prescriptions', icon: 'document-text-outline' },
          { href: '/keep?kind=home', title: 'Home inventory', detail: 'Proof of what you own, before you need it', icon: 'home-outline' },
          { href: '/keep?kind=kit', title: 'Kit dates', detail: 'A reminder before things expire', icon: 'calendar-outline' },
        ]}
      />
    </Page>
  );
}
