import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { colors } from '../theme';

export const STARTUP_TEST_ID = 'startup-animation';

/*
 * Geometry. The native splash (ADR-0020) draws the bridge 128 dp wide, centred on
 * the screen. The bridge is drawn here at the same size and place, so the first
 * frame of the animation is the last frame of the splash.
 * The logo is built on a 100-unit box (x and y from 10 to 110 in `area-mark.svg`).
 */
const MARK = 128;
const UNIT = MARK / 100;
const ARCH_HEIGHT = 50 * UNIT;
const LEG_TOP = 56 * UNIT;
const LEG_WIDTH = 36 * UNIT;
const LEG_HEIGHT = 44 * UNIT;
const LEG_RADIUS = 10 * UNIT;

/** Arch of the bridge, in logo units (outer radius 50, inner radius 14). */
const ARCH_PATH = 'M10 60A50 50 0 0 1 110 60H74A14 14 0 0 0 46 60Z';
/** Middle line of the arch (radius 32): a 36-unit stroke on it covers the arch exactly. */
const ARCH_LINE = 'M28 60A32 32 0 0 1 92 60';
const ARCH_LINE_LENGTH = Math.PI * 32;
/** Length of the light band that runs over the arch, in logo units. */
const BAND = 30;

/*
 * End state: the lockup of `area-lockup-paper.svg` (bridge, then the wordmark),
 * with the bridge 56 dp wide. In that file the bridge is 63.89 wide, the gap to
 * the wordmark is 42.05 and the wordmark is 56 high, centred on the bridge.
 */
const FINAL_MARK = 56;
const WORD_HEIGHT = FINAL_MARK * (56 / 63.89);
const WORD_UNIT = WORD_HEIGHT / 100;
const GAP = FINAL_MARK * (42.05 / 63.89);
const LOCKUP_WIDTH = FINAL_MARK + GAP + 372 * WORD_UNIT;
const MARK_SHIFT = -LOCKUP_WIDTH / 2 + FINAL_MARK / 2;
const WORD_LEFT = -LOCKUP_WIDTH / 2 + FINAL_MARK + GAP;

/** Letters of the wordmark (`area-wordmark-paper.svg`): left edge, width, paths. */
const LETTERS = [
  { x: 0, width: 92, paths: ['M0 100V46A46 46 0 0 1 92 46V100H68V72H24V100Z M24 48V46A22 22 0 0 1 68 46V48Z'] },
  {
    x: 104,
    width: 84,
    paths: ['M0 0H49A31 31 0 0 1 49 62H0Z M24 24H49A7 7 0 0 1 49 38H24Z', 'M0 62H24V100H0Z M31 50H55L84 100H60Z'],
  },
  { x: 200, width: 68, paths: ['M0 0H68V24H24V38H60V62H24V76H68V100H0Z'] },
  { x: 280, width: 92, paths: ['M0 100V46A46 46 0 0 1 92 46V100H68V72H24V100Z M24 48V46A22 22 0 0 1 68 46V48Z'] },
] as const;

/** Timeline, in ms from the first frame. */
const PRESS_AT = 120;
const SWEEP_AT = 260;
const SWEEP_MS = 460;
const RECEIVE_AT = 600;
const LOCKUP_AT = 900;
const LOCKUP_MS = 560;
const LETTERS_AT = 1020;
const LETTER_STAGGER = 55;
/** The intro is over: the curtain may rise as soon as the app is ready. */
export const INTRO_MS = 1650;
const EXIT_MS = 560;
const REDUCED_EXIT_MS = 200;

const smooth = Easing.bezier(0.65, 0, 0.35, 1);
const curtain = Easing.bezier(0.76, 0, 0.24, 1);
const settle = { damping: 9, stiffness: 260 };
const rise = { damping: 18, stiffness: 180, mass: 0.9 };

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type StartupAnimationProps = {
  /** True once the first screen can be shown: the curtain waits for it. */
  ready: boolean;
  /** First layout of the animation: the native splash can go away. */
  onShown: () => void;
  /** The curtain is up: remove the animation. */
  onFinish: () => void;
};

/**
 * Brand animation played at launch, over the first screen.
 * The Action block (violet) fires, a signal runs over the arch, the REAction block
 * (mint) answers, then the bridge moves aside for the wordmark and an ink curtain
 * rises on the app. With the system "Remove animations" setting, it only fades out.
 *
 * @returns An ink overlay covering the screen until the curtain is up.
 */
export default function StartupAnimation({ ready, onShown, onFinish }: StartupAnimationProps) {
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [introDone, setIntroDone] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const press = useSharedValue(1);
  const band = useSharedValue(BAND);
  const arch = useSharedValue(0);
  const receive = useSharedValue(0);
  const lockup = useSharedValue(0);
  const exit = useSharedValue(0);
  const finish = useRef(onFinish);
  finish.current = onFinish;

  // Storyboard: every step is scheduled at mount, on the UI thread.
  useEffect(() => {
    if (reducedMotion) {
      setIntroDone(true);
      return undefined;
    }
    press.value = withDelay(
      PRESS_AT,
      withSequence(withTiming(0.86, { duration: 140, easing: Easing.out(Easing.quad) }), withSpring(1, settle)),
    );
    band.value = withDelay(SWEEP_AT, withTiming(-ARCH_LINE_LENGTH, { duration: SWEEP_MS, easing: smooth }));
    arch.value = withDelay(
      SWEEP_AT + 60,
      withSequence(withTiming(-4, { duration: 220, easing: Easing.out(Easing.quad) }), withSpring(0, settle)),
    );
    receive.value = withDelay(
      RECEIVE_AT,
      withSequence(withTiming(-12, { duration: 160, easing: Easing.out(Easing.quad) }), withSpring(0, settle)),
    );
    lockup.value = withDelay(LOCKUP_AT, withTiming(1, { duration: LOCKUP_MS, easing: smooth }));
    const timer = setTimeout(() => setIntroDone(true), INTRO_MS);
    return () => clearTimeout(timer);
    // Shared values are stable: the storyboard runs once.
  }, [reducedMotion]);

  // The curtain rises once the intro is over and the first screen is ready.
  useEffect(() => {
    if (!introDone || !ready) {
      return;
    }
    setLeaving(true);
    const duration = reducedMotion ? REDUCED_EXIT_MS : EXIT_MS;
    const done = () => finish.current();
    exit.value = withTiming(1, { duration, easing: curtain, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished) {
        scheduleOnRN(done);
      }
    });
  }, [introDone, ready, reducedMotion, exit]);

  const overlayStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: 1 - exit.value }
      : {
          transform: [{ translateY: -exit.value * height }],
          borderBottomLeftRadius: exit.value * 48,
          borderBottomRightRadius: exit.value * 48,
        },
  );
  // The logo moves up slower than the curtain, and fades: a short parallax.
  const contentStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - exit.value * 1.4),
    transform: [{ translateY: reducedMotion ? 0 : exit.value * height * 0.35 }],
  }));
  const markStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: lockup.value * MARK_SHIFT },
      { scale: 1 + lockup.value * (FINAL_MARK / MARK - 1) },
    ],
  }));
  const archStyle = useAnimatedStyle(() => ({ transform: [{ translateY: arch.value }] }));
  const actionStyle = useAnimatedStyle(() => ({
    // Squash: the block gets wider as it gets shorter.
    transform: [{ scaleX: 1 + (1 - press.value) * 0.3 }, { scaleY: press.value }],
  }));
  const reactionStyle = useAnimatedStyle(() => ({ transform: [{ translateY: receive.value }] }));
  const bandProps = useAnimatedProps(() => ({ strokeDashoffset: band.value }));

  return (
    <Animated.View
      testID={STARTUP_TEST_ID}
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onShown}
    >
      <Animated.View style={[styles.center, contentStyle]}>
        <Animated.View style={[styles.mark, markStyle]}>
          <Animated.View style={[styles.arch, archStyle]}>
            <Svg width={MARK} height={ARCH_HEIGHT} viewBox="10 10 100 50">
              <Path d={ARCH_PATH} fill={colors.yellow} />
              <AnimatedPath
                d={ARCH_LINE}
                stroke={colors.onPrimary}
                strokeOpacity={0.6}
                strokeWidth={36}
                strokeDasharray={[BAND, ARCH_LINE_LENGTH + BAND]}
                fill="none"
                animatedProps={bandProps}
              />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.leg, styles.action, actionStyle]} />
          <Animated.View style={[styles.leg, styles.reaction, reactionStyle]} />
        </Animated.View>
        <View style={styles.word}>
          {LETTERS.map((letter, index) => (
            <Letter
              key={letter.x}
              letter={letter}
              delay={reducedMotion ? null : LETTERS_AT + index * LETTER_STAGGER}
            />
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

type LetterProps = {
  letter: (typeof LETTERS)[number];
  /** When the letter rises, in ms; null keeps it hidden. */
  delay: number | null;
};

/**
 * One letter of the wordmark, rising from behind its own clip box.
 *
 * @returns The clipped letter.
 */
function Letter({ letter, delay }: LetterProps) {
  const hidden = useSharedValue(1);
  useEffect(() => {
    if (delay !== null) {
      hidden.value = withDelay(delay, withSpring(0, rise));
    }
  }, [delay, hidden]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - hidden.value,
    transform: [{ translateY: hidden.value * WORD_HEIGHT * 1.05 }],
  }));
  const width = letter.width * WORD_UNIT;
  return (
    <View style={[styles.letter, { left: letter.x * WORD_UNIT, width }]}>
      <Animated.View style={style}>
        <Svg width={width} height={WORD_HEIGHT} viewBox={`0 0 ${letter.width} 100`}>
          {letter.paths.map((d) => (
            <Path key={d} d={d} fill={colors.onPrimary} fillRule="evenodd" />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: colors.ink, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mark: { width: MARK, height: MARK },
  arch: { position: 'absolute', left: 0, top: 0 },
  leg: {
    position: 'absolute',
    top: LEG_TOP,
    width: LEG_WIDTH,
    height: LEG_HEIGHT,
    borderRadius: LEG_RADIUS,
    transformOrigin: 'bottom',
  },
  action: { left: 0, backgroundColor: colors.violet },
  reaction: { left: 64 * UNIT, backgroundColor: colors.mint },
  word: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 372 * WORD_UNIT,
    height: WORD_HEIGHT,
    marginLeft: WORD_LEFT,
    marginTop: -WORD_HEIGHT / 2,
  },
  letter: { position: 'absolute', top: 0, height: WORD_HEIGHT, overflow: 'hidden' },
});
