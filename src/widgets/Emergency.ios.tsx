// The Emergency button on the home screen and lock screen. It holds nothing
// about the person, so it is safe outside the encrypted database. It is built
// into the app (see initialLayout in app.json), so no other code imports it.
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, containerBackground, font, foregroundStyle, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

const Emergency = (_: object, env: WidgetEnvironment) => {
  'widget';
  // Widgets run on their own, so everything they use has to be in here.
  const url = 'resilientnetworks://emergency';
  const red = '#d62828'; // brand.red
  const label = 'Emergency. Opens step by step help.';
  if (env.widgetFamily === 'accessoryCircular') {
    return (
      <VStack modifiers={[containerBackground('clear', 'widget'), widgetURL(url), accessibilityLabel(label)]}>
        <Image systemName="exclamationmark.triangle.fill" size={26} />
      </VStack>
    );
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <HStack spacing={8} modifiers={[containerBackground('clear', 'widget'), widgetURL(url), accessibilityLabel(label)]}>
        <Image systemName="exclamationmark.triangle.fill" size={24} />
        <Text modifiers={[font({ size: 18, weight: 'bold' }), minimumScaleFactor(0.7)]}>Emergency</Text>
      </HStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={[containerBackground(red, 'widget'), widgetURL(url), accessibilityLabel(label)]}>
      <Image systemName="exclamationmark.triangle.fill" size={34} color="#ffffff" />
      <Spacer />
      <Text modifiers={[font({ size: 22, weight: 'heavy' }), foregroundStyle('#ffffff'), minimumScaleFactor(0.6)]}>Emergency</Text>
      <Text modifiers={[font({ size: 14 }), foregroundStyle('#ffffff'), minimumScaleFactor(0.7)]}>Tap for help, step by step</Text>
    </VStack>
  );
};

export default createWidget('Emergency', Emergency, {});
