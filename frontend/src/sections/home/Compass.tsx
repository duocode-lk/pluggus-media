import styles from './Hero.module.css';

/** 72 tick marks around the dial, every 5°; every 9th is long. */
const TICKS = Array.from({ length: 72 }, (_, i) => {
  const a = (i * 5 * Math.PI) / 180;
  const big = i % 9 === 0;
  const r1 = big ? 190 : 198;
  const r2 = 212;
  return {
    x1: 260 + r1 * Math.sin(a),
    y1: 260 - r1 * Math.cos(a),
    x2: 260 + r2 * Math.sin(a),
    y2: 260 - r2 * Math.cos(a),
    big,
  };
});

/** The orange compass from the logo, with a gently swaying needle. */
export function Compass() {
  return (
    <svg className={styles.compass} viewBox="0 0 520 520" aria-hidden="true">
      <defs>
        <radialGradient id="dg" cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor="#ffab6e" />
          <stop offset=".55" stopColor="#f47a2a" />
          <stop offset="1" stopColor="#d4520c" />
        </radialGradient>
        <radialGradient id="fg" cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#ffd2ae" />
          <stop offset="1" stopColor="#f7954f" />
        </radialGradient>
      </defs>
      <circle cx="260" cy="260" r="250" fill="#ffffff0d" />
      <circle cx="260" cy="260" r="226" fill="url(#dg)" />
      <circle cx="260" cy="260" r="226" fill="none" stroke="#ffffff55" strokeWidth="2" />
      <circle cx="260" cy="260" r="178" fill="url(#fg)" stroke="#ffffffaa" strokeWidth="3" />
      <g stroke="#fff" strokeLinecap="round">
        {TICKS.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            strokeWidth={t.big ? 4 : 2}
            strokeOpacity={t.big ? 1 : 0.7}
          />
        ))}
      </g>
      <g opacity=".95">
        <path d="M260 92L281 239L260 260L239 239Z" fill="#fff" />
        <path d="M260 92L281 239L260 260Z" fill="#fde2cc" />
        <path d="M260 428L281 281L260 260L239 281Z" fill="#fff" />
        <path d="M260 428L239 281L260 260Z" fill="#fde2cc" />
        <path d="M92 260L239 239L260 260L239 281Z" fill="#fff" />
        <path d="M92 260L239 281L260 260Z" fill="#fde2cc" />
        <path d="M428 260L281 239L260 260L281 281Z" fill="#fff" />
        <path d="M428 260L281 281L260 260Z" fill="#fde2cc" />
        <g transform="rotate(45 260 260)" fill="#ffffffb0">
          <path d="M260 150L272 248L260 260L248 248Z" />
          <path d="M260 370L272 272L260 260L248 272Z" />
          <path d="M150 260L248 248L260 260L248 272Z" />
          <path d="M370 260L272 248L260 260L272 272Z" />
        </g>
      </g>
      <g className={styles.needle}>
        <path d="M260 128L274 260L260 272L246 260Z" fill="#161b5e" />
        <path d="M260 392L274 260L260 248L246 260Z" fill="#1f5fbf" />
        <path d="M260 128L260 272L246 260Z" fill="#2a3290" />
      </g>
      <circle cx="260" cy="260" r="16" fill="#fff" />
      <circle cx="260" cy="260" r="7" fill="#f26b1f" />
    </svg>
  );
}
