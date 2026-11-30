import { useState } from 'react';
import {
  ArborVortexCanvas,
  type ArborCanvasHandle,
  type GeneratorParams,
} from './ArborVortexCanvas';
import type { RefObject } from 'react';

interface ArborFooterProps {
  canvasRef: RefObject<ArborCanvasHandle | null>;
  params: GeneratorParams;
}

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: ['Knowledge Graph', 'AI Search', 'Connectors', 'Workspaces', 'API'],
  },
  {
    heading: 'Company',
    links: ['About Us', 'Customers', 'Careers', 'Contact'],
  },
  {
    heading: 'Resources',
    links: ['Docs', 'Blog', 'Changelog'],
  },
] as const;

function ArborMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="14" cy="14" r="13.5" fill="#FFFFFF" />
      <path
        d="M14 23.2V6.8M14 18.2L8.4 13.8M14 18.2L19.6 13.8M14 14.5L9.4 10.4M14 14.5L18.6 10.4M14 11.1L11.2 8.1M14 11.1L16.8 8.1M11 15.8L7.8 16.5M17 15.8L20.2 16.5"
        stroke="#000000"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const SOCIAL_ITEMS = [
  {
    label: 'Instagram',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: 'LinkedIn',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M5.4 8.6H2.2V19.6H5.4V8.6ZM3.8 3.6C2.7 3.6 1.9 4.4 1.9 5.4C1.9 6.4 2.7 7.2 3.8 7.2C4.9 7.2 5.7 6.4 5.7 5.4C5.7 4.4 4.9 3.6 3.8 3.6ZM20.8 19.6H17.6V14.2C17.6 12.9 17.5 11.2 15.8 11.2C14 11.2 13.7 12.6 13.7 14.1V19.6H10.5V8.6H13.5V10.1H13.6C14 9.3 15.1 8.4 16.7 8.4C19.9 8.4 20.8 10.5 20.8 13.3V19.6Z" />
      </svg>
    ),
  },
  {
    label: 'X',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    label: 'YouTube',
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21.8 8.001a2.75 2.75 0 0 0-1.936-1.948C18.155 5.6 12 5.6 12 5.6s-6.155 0-7.864.453A2.75 2.75 0 0 0 2.2 8.001C1.75 9.722 1.75 12 1.75 12s0 2.278.45 3.999a2.75 2.75 0 0 0 1.936 1.948C5.845 18.4 12 18.4 12 18.4s6.155 0 7.864-.453a2.75 2.75 0 0 0 1.936-1.948C22.25 14.278 22.25 12 22.25 12s0-2.278-.45-3.999ZM10.1 14.85V9.15L15.1 12l-5 2.85Z" />
      </svg>
    ),
  },
  {
    label: 'TikTok',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
      </svg>
    ),
  },
];

export function ArborFooter({ canvasRef, params }: ArborFooterProps) {
  const [activeNotice, setActiveNotice] = useState<string | null>(null);

  const handleLinkClick = (label: string) => {
    setActiveNotice(label);
    window.setTimeout(() => {
      setActiveNotice((prev) => (prev === label ? null : prev));
    }, 2400);
  };

  return (
    <footer className="relative w-full min-h-screen bg-black text-white flex flex-col justify-between overflow-hidden">
      {/* Upper Footer Navigation & Brand Block */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pt-12 sm:pt-14 pb-8">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-12 lg:gap-16">
          {/* Left: Brand Lockup, Tagline, Socials */}
          <div className="flex flex-col max-w-[340px]">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick('Arbor Home');
              }}
              className="inline-flex items-center gap-2.5 w-fit group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
            >
              <ArborMark />
              <span className="font-serif text-[25px] leading-none font-medium tracking-[-0.02em] text-white">
                Arbor
              </span>
            </a>

            <p className="mt-6 text-[15px] leading-[1.6] text-white/60 tracking-[0.005em]">
              Arbor connects everything your company knows,
              <br className="hidden sm:inline" /> so answers take seconds.
            </p>

            <div className="mt-9 flex items-center gap-5">
              {SOCIAL_ITEMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-label={item.label}
                  onClick={() => handleLinkClick(item.label)}
                  className="text-white/90 hover:text-white transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded p-0.5 cursor-pointer"
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>

          {/* Right: 3 Navigation Columns */}
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 sm:grid-cols-3 gap-x-12 sm:gap-x-16 lg:gap-x-28 gap-y-8"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading} className="min-w-[100px]">
                <h2 className="font-serif text-[16px] font-medium text-white tracking-[-0.01em] mb-5">
                  {col.heading}
                </h2>
                <ul className="space-y-3.5">
                  {col.links.map((label) => (
                    <li key={label}>
                      <button
                        type="button"
                        onClick={() => handleLinkClick(label)}
                        className="text-[14px] text-white/58 hover:text-white transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded text-left whitespace-nowrap cursor-pointer"
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Hairline Divider & Credit / Copyright Sub-bar */}
        <div className="mt-10 sm:mt-12 pt-5 border-t border-white/[0.12] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[13px] text-white/55">
          <p>Designed by Yasir</p>
          <p className="tabular-nums">Arbor ©2026. All Rights Reserved</p>
        </div>
      </div>

      {/* Subtle transient feedback when clicking footer links (no dead clicks) */}
      {activeNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-6 z-40 rounded-lg border border-white/15 bg-[#0c0d10]/95 px-3.5 py-2 text-[12px] text-white/85"
        >
          Preview link · {activeNotice}
        </div>
      )}

      {/* Full-Bleed Generative WebGL Tree + Concentric Orbital Light-Trail Canvas */}
      <div className="relative w-full flex-1 min-h-[470px] sm:min-h-[540px] lg:min-h-[600px] -mt-6 sm:-mt-8">
        <ArborVortexCanvas ref={canvasRef} params={params} />
      </div>
    </footer>
  );
}
