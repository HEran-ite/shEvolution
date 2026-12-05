/**
 * Mobile dock icons — bold, recognizable shapes.
 * Pass `filled` on the active tab for a solid look.
 */

type IconProps = { className?: string; filled?: boolean };

const svgProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  'aria-hidden': true as const,
};

export function NavIconHome({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <path d="M11.25 3.55a1.15 1.15 0 0 1 1.5 0l7.55 6.6c.48.42.17 1.2-.46 1.2H18.2V19c0 .83-.67 1.5-1.5 1.5h-3.1a.7.7 0 0 1-.7-.7V15.4h-2.8v4.4a.7.7 0 0 1-.7.7H7.3c-.83 0-1.5-.67-1.5-1.5v-7.65H4.16c-.63 0-.94-.78-.46-1.2l7.55-6.6z" />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.2 10.7 12 4.1l7.8 6.6" />
      <path d="M6.8 9.9V18.7c0 .4.33.75.75.75H10v-4.7h4v4.7h2.45c.42 0 .75-.35.75-.75V9.9" />
    </svg>
  );
}

export function NavIconAssistant({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <path d="M12 2.4c.4 0 .74.26.87.64l1.55 4.45 4.55 1.4a.92.92 0 0 1 0 1.76l-4.55 1.4-1.55 4.45a.92.92 0 0 1-1.74 0l-1.55-4.45-4.55-1.4a.92.92 0 0 1 0-1.76l4.55-1.4L11.13 3.04A.92.92 0 0 1 12 2.4z" />
        <circle cx="19.1" cy="17.6" r="1.55" />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.1 13.5 8.1 18.6 9.5 13.5 10.9 12 15.9 10.5 10.9 5.4 9.5 10.5 8.1 12 3.1z" />
      <circle cx="19.1" cy="17.6" r="1.35" />
    </svg>
  );
}

export function NavIconExposure({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4.75" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="1.85" />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="8.25" />
      <circle cx="12" cy="12" r="4.75" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function NavIconEvidence({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <path d="M7.2 3.4h6.9L18.6 8v11.1c0 .94-.76 1.7-1.7 1.7H7.2c-.94 0-1.7-.76-1.7-1.7V5.1c0-.94.76-1.7 1.7-1.7z" />
        <path
          d="M13.8 3.55V8h4.35"
          fill="none"
          stroke="#fff"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path
          d="M9.1 11.3h5.8M9.1 14.2h5.8M9.1 17.1h3.6"
          fill="none"
          stroke="#fff"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 4h6.2L18 7.8V19a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M14 4.15V8h3.85" />
      <path d="M9.4 11.4h5.2M9.4 14.3h5.2M9.4 17.2h3.2" />
    </svg>
  );
}

export function NavIconStopNcii({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <path d="M12 2.9 4.8 5.9v5.6c0 4.65 3.1 8.85 7.2 10.1 4.1-1.25 7.2-5.45 7.2-10.1V5.9L12 2.9z" />
        <path
          d="m9.2 12.1 1.95 1.95 3.7-3.8"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.2 5 6.1v5.4c0 4.4 2.95 8.35 7 9.55 4.05-1.2 7-5.15 7-9.55V6.1L12 3.2z" />
      <path d="m9.3 12 1.9 1.9 3.6-3.7" />
    </svg>
  );
}

export function NavIconSync({ className, filled }: IconProps) {
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 11a8 8 0 0 0-14.5-4.6L4 8" />
        <path d="M4 4v4h4" />
        <path d="M4 13a8 8 0 0 0 14.5 4.6L20 16" />
        <path d="M20 20v-4h-4" />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 11a8 8 0 0 0-14.5-4.6L4 8" />
      <path d="M4 4v4h4" />
      <path d="M4 13a8 8 0 0 0 14.5 4.6L20 16" />
      <path d="M20 20v-4h-4" />
    </svg>
  );
}

export function NavIconSettings({ className, filled }: IconProps) {
  /* Slider controls — cleaner than a tiny gear on phones */
  if (filled) {
    return (
      <svg {...svgProps} className={className} fill="currentColor">
        <path d="M4 7.1h9.2a2.35 2.35 0 0 0 4.6 0H20a1.1 1.1 0 1 0 0-2.2h-2.2a2.35 2.35 0 0 0-4.6 0H4A1.1 1.1 0 0 0 4 7.1z" />
        <path d="M4 12.9h2.4a2.35 2.35 0 0 0 4.6 0H20a1.1 1.1 0 1 0 0-2.2H11a2.35 2.35 0 0 0-4.6 0H4a1.1 1.1 0 1 0 0 2.2z" />
        <path d="M4 18.7h7.8a2.35 2.35 0 0 0 4.6 0H20a1.1 1.1 0 1 0 0-2.2h-3.6a2.35 2.35 0 0 0-4.6 0H4a1.1 1.1 0 1 0 0 2.2z" />
      </svg>
    );
  }
  return (
    <svg
      {...svgProps}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 6h9.5M17.2 6H20" />
      <circle cx="15.2" cy="6" r="2.1" />
      <path d="M4 12h3.2M10.8 12H20" />
      <circle cx="8" cy="12" r="2.1" />
      <path d="M4 18h8.2M15.8 18H20" />
      <circle cx="13.8" cy="18" r="2.1" />
    </svg>
  );
}
