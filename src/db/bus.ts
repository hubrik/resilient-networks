// A tiny change bus so screens refresh after writes.
const screens = new Set<() => void>();
const edits = new Set<() => void>();
const on = (set: Set<() => void>) => (fn: () => void) => {
  set.add(fn);
  return () => {
    set.delete(fn);
  };
};
export const onRefresh = on(screens);
/** Only for changes made on this phone, which may need sending. */
export const onEdit = on(edits);

/** New data arrived from elsewhere: screens refresh, nothing needs sending. */
export const refreshed = () => screens.forEach((l) => l());
/** Something was changed on this phone. */
export const changed = () => {
  refreshed();
  edits.forEach((l) => l());
};
