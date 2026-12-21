import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMemo, useRef } from 'react';
import { Linking, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { encode } from 'uqr';
import { Button, P } from './ui';

const QUIET = 3;
export function qrPath(text: string) {
  const { data, size } = encode(text, { ecc: 'L', border: 0 });
  let d = '';
  data.forEach((row, y) => row.forEach((on, x) => {
    if (on) d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
  }));
  return { d, size: size + QUIET * 2 };
}

/** Always black on white, so it scans in dark mode too. */
export function Qr({ text, label }: { text: string; label: string }) {
  const { d, size } = useMemo(() => qrPath(text), [text]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: '100%', maxWidth: 360, aspectRatio: 1, alignSelf: 'center' }}>
      <Svg viewBox={`0 0 ${size} ${size}`} style={{ flex: 1, borderRadius: 12 }}>
        <Rect width={size} height={size} fill="#fff" />
        <Path d={d} fill="#000" />
      </Svg>
    </View>
  );
}

export function Scanner({ onText }: { onText: (text: string) => void }) {
  const [perm, ask] = useCameraPermissions();
  const last = useRef('');
  if (!perm) return null;
  if (!perm.granted) {
    return (
      <View style={{ gap: 10 }}>
        <P>The camera is only used to read the code. No picture is kept.</P>
        <Button label={perm.canAskAgain ? 'Allow the camera' : 'Open settings to allow the camera'} onPress={() => (perm.canAskAgain ? void ask() : void Linking.openSettings())} />
      </View>
    );
  }
  return (
    <CameraView
      style={{ width: '100%', maxWidth: 420, aspectRatio: 1, alignSelf: 'center', borderRadius: 16, overflow: 'hidden' }}
      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      onBarcodeScanned={({ data }) => {
        if (data === last.current) return;
        last.current = data;
        onText(data);
      }}
    />
  );
}
