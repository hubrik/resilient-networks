// Small parts that a plan and the pages that change it both use.
import { Text, View } from 'react-native';
import { useTheme } from '../lib/theme';

export function Line({ n, text }: { n: number; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Text style={{ width: 24, fontSize: 16, lineHeight: 22, fontWeight: '800', color: t.lakeText }}>{n}.</Text>
      <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: t.ink }}>{text}</Text>
    </View>
  );
}
export const Numbered = ({ lines }: { lines: string[] }) => <View style={{ gap: 8 }}>{lines.map((x, i) => <Line key={`${i} ${x}`} n={i + 1} text={x} />)}</View>;

/** Whose words these are, so nobody takes a group's own rule for official advice. */
export const whoWrote = (ours: 'added' | 'changed' | undefined, owner: { id: string; name: string }) =>
  ours && `${ours === 'added' ? 'Added' : 'Changed'} by ${owner.id ? owner.name : 'you'}`;
