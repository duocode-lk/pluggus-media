import type { ReactNode } from 'react';
import styles from './PageHero.module.css';

/** The navy band at the top of inner pages, a smaller version of the home hero. */
export function PageHero({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={styles.hero}>
      <div className="wrap">
        {eyebrow && <span className={styles.pill}>{eyebrow}</span>}
        <h1>{title}</h1>
        {children && <div className={styles.lede}>{children}</div>}
      </div>
    </section>
  );
}
