// What Home leaves out to stay short: things for you that can wait, and ideas.
import { Links } from '../components/List';
import { Page } from '../components/Page';
import { H } from '../components/ui';
import { useMore } from '../lib/more';

export default function More() {
  const { found, forYou, worth, alerts } = useMore();
  if (!found) return <Page title="More things">{null}</Page>;
  return (
    <Page title="More things">
      {forYou.length > 0 && <><H size={17}>For you</H><Links rows={forYou} /></>}
      {worth.length > 0 && <><H size={17}>Worth doing</H><Links rows={worth} /></>}
      {alerts && <Links rows={[alerts]} />}
    </Page>
  );
}
