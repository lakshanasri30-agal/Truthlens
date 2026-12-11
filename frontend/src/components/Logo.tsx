import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
}

export function Logo({ to = '/', size = 'md', dark = false }: LogoProps) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-9 w-9' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${iconSize} rounded-lg bg-accent flex items-center justify-center shadow-subtle text-white`}
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-4.5 w-4.5" stroke="currentColor" strokeWidth="2.1">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          <path d="M8.5 11.2l1.8 1.8 3.6-3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={`font-semibold tracking-tight ${textSize} ${dark ? 'text-white' : 'text-navy'}`}>
        Truth<span className="text-accent">Lens</span>
      </span>
    </span>
  );

  if (!to) return content;
  return <Link to={to}>{content}</Link>;
}
