// Nodi, the Resilient Networks mascot and logo, in the app colours.
// Sources: assets/logo.svg (light backgrounds) and assets/logo-on-dark.svg
// (the navy header). The earlier mesh mark is kept in assets/mark*.svg.
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

const INK = '#082a43';

export function Logo({ size = 48, onDark = true }: { size?: number; onDark?: boolean }) {
  const node = onDark ? '#f5f2eb' : '#0c3a5b';
  return (
    <Svg width={size} height={size} viewBox="110 105 1024 1024" accessibilityRole="image" accessibilityLabel="Resilient Networks">
      <Ellipse cx={629} cy={1057} rx={321} ry={35} fill={onDark ? '#000' : '#0c3a5b'} opacity={0.33} />
      <Path fill="#7cc4f0" d="M481 338.8162 A118 118 0 0 0 660.4289 273.5252 C687 367 782 428 857.7424 395.9302 A107 107 0 0 0 978.7385 525.6827 C889 611 857 740 913.8392 831.2755 A99 99 0 0 0 773.5423 931.3483 C716 902 636 911 584.0000 979.0000 A103 103 0 0 0 432.6444 888.0564 C486 797 415 708 335.7833 722.6622 A101 101 0 0 0 334.3663 560.2893 C375 555 418 523 446 487 C481 442 493 382 481 338.8162Z" />
      <Path fill="#3f95cc" d="M481 338.8162 A118 118 0 0 0 660.4289 273.5252 C687 367 782 428 857.7424 395.9302 C777 427 683 354 562 403 C520 420 476 453 446 487 C481 442 493 382 481 338.8162Z" />
      <Path fill="#b5dcf6" d="M591 799 C721 787 760 642 843 631 C897 624 891 706 843 761 C771 843 676 886 600 879Z" />
      <Path fill="#3f95cc" d="M584.0000 979.0000 A103 103 0 0 0 432.6444 888.0564 C486 797 415 708 335.7833 722.6622 A101 101 0 0 0 374.7565 657.7999 C476 660 571 717 610 795 C641 862 591 929 584 979Z" />
      <Circle cx={547} cy={241} r={106} fill="#ff5a1f" />
      <Circle cx={962} cy={420} r={95} fill={node} />
      <Circle cx={872} cy={921} r={87} fill={node} />
      <Circle cx={481} cy={979} r={91} fill={node} />
      <Circle cx={275} cy={642} r={89} fill={node} />
      <G transform="rotate(-12 647 520)">
        <Ellipse cx={553} cy={520} rx={29} ry={39} fill={INK} />
        <Ellipse cx={741} cy={520} rx={29} ry={39} fill={INK} />
        <Circle cx={557} cy={502} r={9.5} fill="#fff" />
        <Circle cx={739} cy={502} r={9.5} fill="#fff" />
        <Ellipse cx={503} cy={571} rx={36} ry={22} fill="#ff9b73" transform="rotate(-5 503 571)" />
        <Ellipse cx={791} cy={571} rx={36} ry={22} fill="#ff9b73" transform="rotate(-5 791 571)" />
        <Path fill={INK} d="M608 567 C623 600 673 600 688 567 A7.5 7.5 0 0 0 674 561 C664 583 632 583 622 561 A7.5 7.5 0 0 0 608 567Z" />
      </G>
    </Svg>
  );
}
