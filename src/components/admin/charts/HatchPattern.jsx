import { DS } from './chartTheme';

/** SVG <pattern> for hatched slices/bars. Render once inside each chart's <defs>. */
export default function HatchPattern({ id }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)">
      <rect width="4" height="4" fill={DS.border} />
      <line x1="0" y1="0" x2="0" y2="4" stroke={DS.text3} strokeWidth="1.5" />
    </pattern>
  );
}

