import type { SparkPoint } from '../lib/spark';

type VolumeSparkProps = {
  serie: readonly SparkPoint[];
  t0: string;
  variant: 'buzz' | 'tendance';
  className?: string;
};

/** Sparkline volume de recherche (maquette v23 / fc-spark). */
export function VolumeSpark({
  serie,
  t0,
  variant,
  className,
}: VolumeSparkProps) {
  const w = 200;
  const h = 30;
  const n = serie.length;
  if (n < 2) return null;

  const mx = Math.max(1, ...serie.map((p) => p[1]));
  const x = (i: number) => (i / (n - 1)) * w;
  const y = (v: number) => h - 3 - (v / mx) * (h - 6);
  const pts = serie.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`);
  const line = pts.join(' ');
  const area = `0,${h} ${line} ${w},${h}`;

  const t0key = t0.slice(0, 7);
  const it = serie.findIndex((p) => p[0] === t0key);
  const iw = it >= 0 ? Math.min(n - 1, it + 2) : -1;

  return (
    <span
      className={
        className
          ? `volume-spark volume-spark--${variant} ${className}`
          : `volume-spark volume-spark--${variant}`
      }
      aria-hidden="true"
    >
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        {it >= 0 ? (
          <>
            <rect
              x={x(it)}
              y={0}
              width={Math.max(2, x(iw) - x(it))}
              height={h}
              className="volume-spark__band"
            />
            <line
              x1={x(it)}
              x2={x(it)}
              y1={0}
              y2={h}
              className="volume-spark__mark"
            />
          </>
        ) : null}
        <polygon points={area} className="volume-spark__fill" />
        <polyline
          points={line}
          fill="none"
          strokeWidth={1.6}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="volume-spark__line"
        />
      </svg>
    </span>
  );
}
