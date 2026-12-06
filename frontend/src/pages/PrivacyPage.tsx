import type { ReactNode } from 'react';
import { PageHero } from '../components/PageHero';
import { useSettings } from '../lib/queries';
import { useSeo } from '../lib/seo';
import styles from './InfoPages.module.css';

/**
 * Renders the privacy notice from Settings. Supports "## heading", paragraphs, and _italic_ lines.
 * Builds React elements (never raw HTML), so text edited in the dashboard can't inject markup.
 */
function renderNotice(text: string): ReactNode[] {
  return text.split(/\n{2,}/).map((block, i) => {
    const t = block.trim();
    if (t.startsWith('## ')) return <h2 key={i}>{t.slice(3)}</h2>;
    if (/^_.*_$/.test(t))
      return (
        <p key={i}>
          <em>{t.slice(1, -1)}</em>
        </p>
      );
    return <p key={i}>{t}</p>;
  });
}

export function PrivacyPage() {
  useSeo({
    title: 'Privacy notice',
    description: 'How Pluggus Media collects, uses and protects your personal data.',
  });
  const { data, isPending, isError } = useSettings();
  return (
    <>
      <PageHero eyebrow="Your data" title="Privacy notice">
        {data?.privacyNotice.updated
          ? `Last updated ${data.privacyNotice.updated}.`
          : 'How we use and protect your personal data.'}
      </PageHero>
      <section className="band">
        <div className={`wrap ${styles.prose}`}>
          {isPending && <p>Loading…</p>}
          {isError && (
            <p className="err" role="alert">
              The privacy notice could not be loaded. Please try again shortly.
            </p>
          )}
          {data && renderNotice(data.privacyNotice.text)}
        </div>
      </section>
    </>
  );
}
