import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Side of an icon (dp), as in the mockup. */
const SIZE = 22;

export type TabIconProps = {
  /** Color of the strokes. */
  color: string;
};

/**
 * Workflows icon: three lines of different lengths and a small ring. Paths copied from the
 * mockup (`C-TabBar`), on a 24-unit grid.
 *
 * @param props.color Color of the strokes.
 * @returns A 22 dp icon.
 */
export function WorkflowsIcon({ color }: TabIconProps) {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Path d="M4 6h10M4 12h16M4 18h7" />
      <Circle cx={18} cy={6} r={2} />
    </Svg>
  );
}

/**
 * Services icon: four rounded squares in a grid. Shapes copied from the mockup (`C-TabBar`),
 * on a 24-unit grid.
 *
 * @param props.color Color of the strokes.
 * @returns A 22 dp icon.
 */
export function ServicesIcon({ color }: TabIconProps) {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Rect x={4} y={4} width={7} height={7} rx={2} />
      <Rect x={13} y={4} width={7} height={7} rx={2} />
      <Rect x={4} y={13} width={7} height={7} rx={2} />
      <Rect x={13} y={13} width={7} height={7} rx={2} />
    </Svg>
  );
}

/**
 * Settings icon: a symmetric gear with 8 teeth and a ring in the center. Path copied from the
 * mockup (`C-TabBar`), on a 24-unit grid.
 *
 * @param props.color Color of the strokes.
 * @returns A 22 dp icon.
 */
export function SettingsIcon({ color }: TabIconProps) {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
      <Path
        strokeLinejoin="round"
        d="M10.11 4.43L10.33 1.94L13.67 1.94L13.89 4.43L16.02 5.31L17.93 3.70L20.30 6.07L18.69 7.98L19.57 10.11L22.06 10.33L22.06 13.67L19.57 13.89L18.69 16.02L20.30 17.93L17.93 20.30L16.02 18.69L13.89 19.57L13.67 22.06L10.33 22.06L10.11 19.57L7.98 18.69L6.07 20.30L3.70 17.93L5.31 16.02L4.43 13.89L1.94 13.67L1.94 10.33L4.43 10.11L5.31 7.98L3.70 6.07L6.07 3.70L7.98 5.31Z"
      />
      <Circle cx={12} cy={12} r={3.2} />
    </Svg>
  );
}
