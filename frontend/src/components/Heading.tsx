import type { ReactNode } from 'react';

/** A section title that is the page's h1 on its own route and an h2 on the home page. */
export function Heading({
  level = 2,
  id,
  children,
  className,
}: {
  level?: 1 | 2;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  const Tag = level === 1 ? 'h1' : 'h2';
  return (
    <Tag
      id={id}
      className={className}
      style={level === 1 ? { fontSize: 'clamp(32px, 4.4vw, 52px)' } : undefined}
    >
      {children}
    </Tag>
  );
}
