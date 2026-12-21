// Where things live: five parts in the bottom bar, and pages that open on top of them.
import { router, useNavigation, useRootNavigationState, useRoute } from 'expo-router';

export const HOMES = ['/', '/people', '/places', '/toolkit'] as const;
export type HomeHref = (typeof HOMES)[number];
const HOME_ROUTES: Record<string, HomeHref> = { index: '/', people: '/people', places: '/places', toolkit: '/toolkit' };
/** These cover the whole screen, bar included. */
export const FULL_SCREEN = ['emergency', 'practice', 'evacuate', 'pass-on'];

type State = { routes: { name: string; state?: unknown }[] };
/** `home` is the part the person is in, or null during setup. `covered` is true once a full-screen page is open. */
export function useWhere(): { home: HomeHref | null; covered: boolean } {
  let state = useRootNavigationState() as State | undefined;
  if (state?.routes[0]?.name === '__root') state = state.routes[0].state as State | undefined;
  const routes = state?.routes ?? [];
  return { home: HOME_ROUTES[routes[0]?.name] ?? null, covered: routes.some((r) => FULL_SCREEN.includes(r.name)) };
}

/** False when a part is opened on top of something else, so that it needs a way back. */
export function useIsBottom(): boolean {
  const navigation = useNavigation();
  const { key } = useRoute();
  return navigation.getState()?.routes[0]?.key === key;
}

/** Opens one of the four parts, and closes anything on top of the current one. */
export function useGoHome() {
  const { home } = useWhere();
  return (href: HomeHref) => {
    if (router.canDismiss()) router.dismissAll();
    // Already the bottom page: replacing it with itself can leave a second copy on top.
    if (href !== home) router.replace(href);
  };
}
