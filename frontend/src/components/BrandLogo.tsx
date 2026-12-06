interface BrandLogoProps {
  size?: 'sm' | 'md';
  showTagline?: boolean;
  dark?: boolean;
}

export function BrandLogo({ size = 'md', showTagline = false, dark = false }: BrandLogoProps) {
  const iconDim = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-[14px]' : 'text-[15px]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        className={`${iconDim} shrink-0`}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="7"
          fill={dark ? '#F7F6F2' : '#173B34'}
        />
        <path
          d="M8.5 11.2H23.5"
          stroke={dark ? '#173B34' : '#F7F6F2'}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M8.5 16H18.5"
          stroke={dark ? '#173B34' : '#F7F6F2'}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M8.5 20.8H14.5"
          stroke={dark ? '#173B34' : '#F7F6F2'}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <circle cx="22.3" cy="20.8" r="2.3" fill="#D4843E" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`${textSize} font-bold tracking-[0.06em] uppercase ${
            dark ? 'text-[#F7F6F2]' : 'text-[#15171A]'
          }`}
        >
          ECHOSENSE
        </span>
        {showTagline && (
          <span
            className={`text-[10.5px] font-normal tracking-normal mt-0.5 ${
              dark ? 'text-[#C8CEC9]' : 'text-[#6A6F75]'
            }`}
          >
            Beyond Conversations.
          </span>
        )}
      </span>
    </span>
  );
}
