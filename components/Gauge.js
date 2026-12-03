// Semicircle of segments, like a speedometer. Filled part shows progress.
export default function Gauge({ value, goal, caption }) {
  const N = 40;
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  const filled = Math.round(ratio * N);
  const cx = 200, cy = 190, r1 = 118, r2 = 172;
  const segs = Array.from({ length: N }, (_, i) => {
    const a = Math.PI - (i + 0.5) * (Math.PI / N);
    return {
      x1: cx + r1 * Math.cos(a), y1: cy - r1 * Math.sin(a),
      x2: cx + r2 * Math.cos(a), y2: cy - r2 * Math.sin(a),
      on: i < filled
    };
  });
  return (
    <svg viewBox="0 0 400 210" width="100%" role="img" aria-label={`${value} з ${goal}: ${caption}`}>
      {segs.map((s, i) => (
        <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.on ? '#d9d9d9' : '#3a3a3e'} strokeWidth="9" />
      ))}
      <text x={cx} y={cy - 12} textAnchor="middle" fontFamily="var(--sans)" fontWeight="500" fontSize="44" letterSpacing="-3" fill="#fefefe">
        {value}<tspan fill="#585858">/{goal}</tspan>
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontSize="10" fill="#585858">{caption.toUpperCase()}</text>
    </svg>
  );
}
