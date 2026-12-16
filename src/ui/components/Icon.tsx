/** Ikon garis sederhana (SVG sendiri, bukan emoji). */
const PATHS = {
  play: 'M7 4.5v15l12.5-7.5z',
  pause: 'M7 4.5h3.5v15H7zM13.5 4.5H17v15h-3.5z',
  restart: 'M5 12a7 7 0 1 0 2.05-4.95M5 4v4h4',
  stage: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  exit: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  prev: 'M5 5h2.5v14H5zM19 5l-10 7 10 7z',
  next: 'M16.5 5H19v14h-2.5zM5 5l10 7-10 7z',
  tap: 'M12 3v3M5.6 5.6l2.1 2.1M18.4 5.6l-2.1 2.1M12 10.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM4 20h16',
} as const;

export type IconName = keyof typeof PATHS;

const FILLED: ReadonlySet<IconName> = new Set(['play', 'pause', 'prev', 'next']);

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const filled = FILLED.has(name);
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
