// The header and the bottom bar slide away together while someone scrolls down a page.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';

/** 0 while the bars are in place, 1 once they are out of the way. */
export const barsAway = new Animated.Value(0);

let hidden = false;
let calm = false;
void AccessibilityInfo.isReduceMotionEnabled().then((on) => { calm = on; });
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => { calm = on; });

export const barsHidden = () => hidden;
export function hideBars(next: boolean) {
  if (next === hidden) return;
  hidden = next;
  Animated.timing(barsAway, { toValue: next ? 1 : 0, duration: calm ? 0 : 200, useNativeDriver: Platform.OS !== 'web' }).start();
}

// The bottom bar lies over the pages, so each page leaves this much room for it. 0 while there is no bar.
let height = 0;
const heard = new Set<() => void>();
export function setBarHeight(next: number) {
  if (next === height) return;
  height = next;
  heard.forEach((f) => f());
}
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
const get = () => height;
export const useBarHeight = () => useSyncExternalStore(listen, get, get);

/** A screen reader cannot find what has slid off the screen, so the bars stay put for it. */
export function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}
