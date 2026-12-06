import { useEffect, useState } from 'react';

/** The id of the section currently in the middle of the screen (home page nav highlight). */
export function useActiveSection(ids: readonly string[], enabled: boolean): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    // Sections render after data loads; look again shortly after mount.
    const observe = () =>
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    observe();
    const t = window.setTimeout(observe, 500);
    return () => {
      window.clearTimeout(t);
      observer.disconnect();
    };
  }, [ids, enabled]);
  return enabled ? active : null;
}
