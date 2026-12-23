// Whether the slide-out menu is open. The button, the menu and the bottom bar all need to know.
import { useSyncExternalStore } from 'react';

let open = false;
const heard = new Set<() => void>();
export function setMenu(next: boolean) {
  if (next === open) return;
  open = next;
  heard.forEach((f) => f());
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
const get = () => open;
export const useMenu = () => useSyncExternalStore(listen, get, get);
