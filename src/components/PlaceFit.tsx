// What a place is good for: near home or farther away, and the dangers it does not suit.
import { Text, View } from 'react-native';
import { DANGERS } from '../lib/core/goto.ts';
import { useTheme } from '../lib/theme';
import { Chip } from './ui';

export type Fit = { far?: boolean; unfit?: string[] };
export const hasFit = (type?: string) => type === 'meet' || type === 'shelter';

export function PlaceFit({ type, fit, onChange }: { type?: string; fit: Fit; onChange: (fit: Fit) => void }) {
  const t = useTheme();
  if (!hasFit(type)) return null;
  const unfit = fit.unfit ?? [];
  const title = (text: string) => <Text style={{ fontWeight: '700', color: t.ink }}>{text}</Text>;
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
  return (
    <>
      {type === 'meet' && (
        <>
          {title('When would you meet here?')}
          <View style={row}>
            <Chip label="Near home" on={!fit.far} onPress={() => onChange({ ...fit, far: false })} />
            <Chip label="Farther away, if we have to leave" on={!!fit.far} onPress={() => onChange({ ...fit, far: true })} />
          </View>
        </>
      )}
      {title('Not a good place in (optional)')}
      <View style={row}>
        {DANGERS.map(([k, label]) => <Chip key={k} label={label} on={unfit.includes(k)} onPress={() => onChange({ ...fit, unfit: unfit.includes(k) ? unfit.filter((x) => x !== k) : [...unfit, k] })} />)}
      </View>
    </>
  );
}
