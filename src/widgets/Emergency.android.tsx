// The Emergency button on the home screen. See Emergency.ios.tsx.
import { Column, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, openURL, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

const Emergency = () => {
  'widget';
  return (
    <Column verticalArrangement="center" horizontalAlignment="center" modifiers={[fillMaxSize(), background('#d62828'), cornerRadius(20), openURL('resilientnetworks://emergency'), paddingAll(12)]}>
      <Text color="#ffffff" style={{ fontSize: 20, fontWeight: 'bold' }}>Emergency</Text>
      <Text color="#ffffff" style={{ fontSize: 14 }}>Tap for help</Text>
    </Column>
  );
};

export default createWidget('Emergency', Emergency, {});
