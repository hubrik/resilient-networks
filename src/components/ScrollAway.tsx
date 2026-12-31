// A page under a header. The header and the bottom bar slide away on the way down, and back on the way up.
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { barsAway, barsHidden, hideBars, useBarHeight, useScreenReader } from '../lib/bars';
import { scrolled } from '../lib/core/bars.ts';
import { useWhere } from '../lib/nav';
import { useTheme } from '../lib/theme';
import { KEYBOARD } from './ui';

/** `fixed`: the page does not scroll, so nothing slides. Its content fills the space, as a map does. */
export function ScrollAway({ header, gap, fixed, children }: { header: ReactNode; gap: number; fixed?: boolean; children: ReactNode }) {
  const t = useTheme();
  const { home, covered } = useWhere();
  const reader = useScreenReader();
  const focused = useIsFocused();
  const bar = useBarHeight();
  const below = home && !covered ? bar : 0;
  const still = fixed || reader;
  // Most headers are this high. The rest are measured before anyone sees them.
  const [top, setTop] = useState(60);
  const from = useRef(0);
  const last = useRef(0);
  const view = useRef(0);

  // A page always opens with its bars in place, also on the way back to it.
  useFocusEffect(useCallback(() => {
    from.current = last.current;
    hideBars(false);
  }, []));
  useEffect(() => { if (focused && still) hideBars(false); }, [focused, still]);

  const onScroll = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    last.current = e.contentOffset.y;
    // A page that is still gliding under a new one has no say.
    if (!focused || still) return;
    const next = scrolled({ hidden: barsHidden(), from: from.current }, e.contentOffset.y, e.contentSize.height - e.layoutMeasurement.height, top);
    from.current = next.from;
    hideBars(next.hidden);
  };
  // What is left may be too short to scroll, and then nothing would bring the bars back.
  const onSize = (_: number, h: number) => { if (focused && h - view.current < top) hideBars(false); };

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: t.card, paddingBottom: still ? below : 0 }}>
      <Animated.View
        onLayout={(e) => setTop(e.nativeEvent.layout.height)}
        style={!still && [styles.over, { transform: [{ translateY: barsAway.interpolate({ inputRange: [0, 1], outputRange: [0, -top] }) }] }]}
      >
        {header}
      </Animated.View>
      {fixed ? <View style={{ flex: 1 }}>{children}</View> : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap, paddingTop: 16 + (still ? 0 : top), paddingBottom: 40 + (still ? 0 : below) }}
          scrollIndicatorInsets={still ? undefined : { top, bottom: below }}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onLayout={(e) => { view.current = e.nativeEvent.layout.height; }}
          onContentSizeChange={onSize}
          {...KEYBOARD}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ over: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1 } });
