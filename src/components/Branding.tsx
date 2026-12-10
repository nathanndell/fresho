/** Fresho logo mark — from the approved generated brand artwork (public/brand/). */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/fresho-icon.png"
      alt=""
      aria-hidden="true"
      width={708}
      height={688}
      style={{ width: size, height: "auto", display: "block", flex: "none" }}
    />
  );
}

/** Full horizontal lockup (icon + Fresho wordmark) from the approved brand artwork. */
export function Brand({ height = 32 }: { height?: number }) {
  return (
    <span className="brand">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="brand-lockup"
        src="/brand/fresho-lockup.png"
        alt="Fresho"
        width={2406}
        height={672}
        style={{ height, width: "auto", display: "block" }}
      />
      <span className="brand-fallback" aria-hidden="true">
        <Logo size={height} />
        Fresho
      </span>
    </span>
  );
}

/** Warm textured shape artwork from the prototype (empty states / upsell). */
export function Artwork() {
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="art">
      <defs>
        <filter id="fresho-grain">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" />
          <feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 -.1" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <g opacity=".95">
        <path d="M40 20 140 8l50 40-10 90-60 40-45-40z" fill="#FFB444" />
        <ellipse cx="215" cy="50" rx="60" ry="36" fill="#EF5350" opacity=".9" />
        <path d="M130 190c20-60 90-70 160-60 50 10 90 40 90 60l-60 40H150z" fill="#0F4A8A" opacity=".95" />
        <path d="M230 235c10-35 40-50 80-46 30 4 50 20 50 46z" fill="#3BAA63" opacity=".95" />
      </g>
      <rect width="400" height="240" fill="#fff" filter="url(#fresho-grain)" opacity=".5" />
    </svg>
  );
}

export const Icons = {
  check: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12l5 5L20 6" /></svg>
  ),
  stock: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h10" /></svg>
  ),
  bell: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 17V11a6 6 0 1 1 12 0v6l2 2H4zM10 21h4" /></svg>
  ),
  gear: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3.2" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" /></svg>
  ),
  plus: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
  ),
  barcode: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M11 8v8M15 8v8M18 8v8" /></svg>
  ),
  pencil: (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5l4 4L8 20l-5 1 1-5z" /></svg>
  ),
};
