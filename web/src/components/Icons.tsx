interface IconProps {
  size?: number;
  className?: string;
}

const s = (size = 18) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' });
const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const Logo = ({ size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M12 3 L21 20 L3 20 Z" fill="#fff" opacity="0.95" />
    <path d="M12 9 L16.5 18 L7.5 18 Z" fill="#5b8cff" />
  </svg>
);

export const IconDashboard = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <rect x="3" y="3" width="7.5" height="9" rx="1.5" {...stroke} />
    <rect x="3" y="15" width="7.5" height="6" rx="1.5" {...stroke} />
    <rect x="13.5" y="3" width="7.5" height="6" rx="1.5" {...stroke} />
    <rect x="13.5" y="12" width="7.5" height="9" rx="1.5" {...stroke} />
  </svg>
);

export const IconTrades = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <path d="M3 17 L9 11 L13 15 L21 7" {...stroke} />
    <path d="M15 7 H21 V13" {...stroke} />
  </svg>
);

export const IconWallets = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <rect x="3" y="6" width="18" height="13" rx="2.5" {...stroke} />
    <path d="M3 9 H18 A2 2 0 0 1 20 11 V14 A2 2 0 0 1 18 16 H16" {...stroke} />
    <circle cx="16.5" cy="12.5" r="1.2" fill="currentColor" />
  </svg>
);

export const IconFeed = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <path d="M4 6 H20 M4 12 H20 M4 18 H14" {...stroke} />
  </svg>
);

export const IconArrowUp = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <path d="M12 19 V5 M6 11 L12 5 L18 11" {...stroke} />
  </svg>
);

export const IconBolt = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <path d="M13 2 L4 14 H11 L10 22 L20 9 H13 Z" {...stroke} />
  </svg>
);

export const IconSearch = ({ size, className }: IconProps) => (
  <svg {...s(size)} className={className}>
    <circle cx="11" cy="11" r="7" {...stroke} />
    <path d="M20 20 L16 16" {...stroke} />
  </svg>
);
