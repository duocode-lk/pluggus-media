import { useEffect } from 'react';

const SITE = 'Pluggus Media';
const DEFAULT_DESCRIPTION =
  'Part-time, promotional, event and permanent jobs in Sri Lanka, plus promoters, events and advertising for brands.';

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Sets the page title, description and Open Graph tags. */
export function useSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  type = 'website',
}: {
  title?: string;
  description?: string;
  type?: string;
}) {
  useEffect(() => {
    const full = title ? `${title} · ${SITE}` : `${SITE} · Total Media Solutions`;
    document.title = full;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:url', window.location.href);
    setMeta('property', 'og:site_name', SITE);
  }, [title, description, type]);
}
