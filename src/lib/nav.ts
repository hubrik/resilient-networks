// Where things live: five parts in the bottom bar, and pages that open on top of them.
import { router, type Href, useRootNavigationState, useRoute } from 'expo-router';

export const HOMES = ['/', '/people', '/places', '/toolkit'] as const;
export type HomeHref = (typeof HOMES)[number];
const HOME_ROUTES: Record<string, HomeHref> = { index: '/', people: '/people', places: '/places', toolkit: '/toolkit' };
/** These cover the whole screen, bar included. */
export const FULL_SCREEN = ['emergency', 'practice', 'evacuate', 'pass-on'];

type State = { routes: { key?: string; name: string; state?: unknown }[] };
function useRoutes() {
  let state = useRootNavigationState() as State | undefined;
  if (state?.routes[0]?.name === '__root') state = state.routes[0].state as State | undefined;
  return state?.routes ?? [];
}
/** `home` is the part the person is in, or null during setup. `covered` is true once a full-screen page is open. */
export function useWhere(): { home: HomeHref | null; covered: boolean } {
  const routes = useRoutes();
  return { home: HOME_ROUTES[routes[0]?.name] ?? null, covered: routes.some((r) => FULL_SCREEN.includes(r.name)) };
}

/** False when a part is opened on top of something else, so that it needs a way back. */
export function useIsBottom(): boolean {
  // Follows the state: read once while a part is being swapped in, it can still hold the part that is leaving.
  const [bottom] = useRoutes();
  const { key } = useRoute();
  return bottom?.key === key;
}

/** During the first setup: goes to the next page with nothing left behind it, so that Home ends up at the bottom. */
export const onward = (href: Href | string) => {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href as Href);
};

/** Opens one of the four parts, and closes anything on top of the current one. */
export function useGoHome() {
  const { home } = useWhere();
  return (href: HomeHref) => {
    if (router.canDismiss()) router.dismissAll();
    // Already the bottom page: replacing it with itself can leave a second copy on top.
    if (href !== home) router.replace(href);
  };
}
