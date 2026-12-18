import { DEFAULT_ICON, getSvgDef } from '../data/icons';
import type { Category, IconSpec } from '../types/finance';

export function resolveIconSpec(
  custom: IconSpec | undefined,
  category: Category | undefined,
): IconSpec {
  return custom ?? category?.icon ?? DEFAULT_ICON;
}

export function SvgGlyph({ id, size = 22 }: { id: string; size?: number }) {
  const def = getSvgDef(id);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {def.paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
}

export function IconBadge({
  icon,
  size = 44,
  label,
}: {
  icon: IconSpec;
  size?: number;
  label?: string;
}) {
  const color = icon.color || DEFAULT_ICON.color;
  const bg = `${color}20`;
  const radius = Math.round(size * 0.28);

  if (icon.kind === 'photo') {
    return (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: `${radius}px`,
          overflow: 'hidden',
          border: `2px solid ${color}`,
          flexShrink: 0,
          background: bg,
        }}
      >
        <img
          src={icon.value}
          alt={label || 'Custom icon'}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
    );
  }

  if (icon.kind === 'emoji') {
    return (
      <div
        aria-hidden={!label}
        aria-label={label}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: `${radius}px`,
          background: bg,
          display: 'grid',
          placeItems: 'center',
          fontSize: `${Math.round(size * 0.52)}px`,
          lineHeight: 1,
          flexShrink: 0,
        }}
      >
        {icon.value}
      </div>
    );
  }

  return (
    <div
      aria-hidden={!label}
      aria-label={label}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${radius}px`,
        background: bg,
        color,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      <SvgGlyph id={icon.value} size={Math.round(size * 0.52)} />
    </div>
  );
}
