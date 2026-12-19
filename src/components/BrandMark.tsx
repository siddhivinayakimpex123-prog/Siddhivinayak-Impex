import React from 'react';

interface BrandMarkProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ inverted = false, size = 'md' }) => {
  const boxSize = size === 'lg' ? 56 : size === 'sm' ? 28 : 34;

  return (
    <svg
      width={boxSize}
      height={boxSize}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="6" fill="#FF6B00" />
      <path
        d="M11 13.5L20 8.5L29 13.5V26.5L20 31.5L11 26.5V13.5Z"
        stroke={inverted ? '#0A0A0A' : '#FFFFFF'}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 21.5L20 14L24.5 21.5H15.5Z"
        fill={inverted ? '#0A0A0A' : '#FFFFFF'}
      />
      <rect
        x="15.5"
        y="24"
        width="9"
        height="2.4"
        rx="0.5"
        fill={inverted ? '#0A0A0A' : '#FFFFFF'}
      />
    </svg>
  );
};
