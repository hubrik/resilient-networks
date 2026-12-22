// Which maps are on this phone: download, update, choose or remove.
import { MapFiles } from '../components/MapFiles';
import { Page } from '../components/Page';

export default function MapFilesScreen() {
  return <Page title="Maps on this phone"><MapFiles /></Page>;
}
