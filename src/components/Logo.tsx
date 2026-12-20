// The Resilient Networks mark in the app colours. Sources: assets/logo.svg
// (for light backgrounds) and assets/logo-on-dark.svg (for the navy header).
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const ON_DARK = { mesh: ['#7cc4f0', '#a9d8f5', '#d9eefb'], fold: ['#3f95cc', '#2f7fb5'], nodes: ['#ff5a1f', '#f5f2eb', '#ff5a1f', '#f5f2eb', '#f5f2eb'] };
const ON_LIGHT = { mesh: ['#0c3a5b', '#14557f', '#2b7fb4'], fold: ['#082a43', '#0c3a5b'], nodes: ['#ff5a1f', '#0c3a5b', '#ff5a1f', '#14557f', '#0c3a5b'] };

export function Logo({ size = 36, onDark = true }: { size?: number; onDark?: boolean }) {
  const c = onDark ? ON_DARK : ON_LIGHT;
  return (
    <Svg width={size} height={size} viewBox="109 119 640 640" accessibilityRole="image" accessibilityLabel="Resilient Networks">
      <Defs>
        <LinearGradient id="mesh" x1="0" y1="0" x2="100%" y2="60%">
          <Stop offset="0" stopColor={c.mesh[0]} />
          <Stop offset="0.58" stopColor={c.mesh[1]} />
          <Stop offset="1" stopColor={c.mesh[2]} />
        </LinearGradient>
        <LinearGradient id="fold" x1="0" y1="0" x2="70%" y2="100%">
          <Stop offset="0" stopColor={c.fold[0]} />
          <Stop offset="1" stopColor={c.fold[1]} />
        </LinearGradient>
      </Defs>
      <Path
        fill="url(#mesh)"
        fillRule="evenodd"
        d="M328.92529 240.16539 A77 77 0 0 0 466.71277 214.62799 C490 269 554 312 628.12892 286.20190 A73 73 0 0 0 676.36237 418.72221 C652 459 641 505 651.71072 538.28323 A61 61 0 0 0 574.98040 633.03728 C535 644 500 667 483.00000 685.00000 A73 73 0 0 0 367.09168 625.94176 C392 546 319 494 250.57321 508.59778 A73 73 0 0 0 203.17755 399.59523 C281 387 332 320 328.92529 240.16539Z M295 420 C295 370 365 290 439 297 C500 302 570 329 541 383 C517 430 431 467 354 467 C319 467 295 450 295 420Z M447 538 C447 496 528 423 581 427 C622 430 616 471 583 505 C533 557 447 618 447 538Z"
      />
      <Path fill="url(#fold)" d="M328.92529 240.16539 A77 77 0 0 0 466.71277 214.62799 C490 269 554 312 628.12892 286.20190 C549 299 504 291 439 297 C397 293 353 319 323 356 C339 310 322 282 328.92529 240.16539Z" />
      <Path fill="url(#fold)" d="M483.00000 685.00000 A73 73 0 0 0 367.09168 625.94176 C392 546 319 494 250.57321 508.59778 A73 73 0 0 0 261 471 C339 469 401 487 447 538 C447 560 456 578 475 585 C487 623 488 660 483 685Z" />
      <Circle cx={392} cy={196} r={69} fill={c.nodes[0]} />
      <Circle cx={670} cy={346} r={65} fill={c.nodes[1]} />
      <Circle cx={615} cy={587} r={53} fill={c.nodes[2]} />
      <Circle cx={410} cy={685} r={65} fill={c.nodes[3]} />
      <Circle cx={188} cy={471} r={65} fill={c.nodes[4]} />
    </Svg>
  );
}
