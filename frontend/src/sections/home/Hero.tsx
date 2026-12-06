import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../../components/Icon';
import { payLabel } from '../../lib/format';
import type { PublicJob } from '../../lib/types';
import { DISTRICTS, JOB_TYPES } from '../../shared/constants';
import { Compass } from './Compass';
import styles from './Hero.module.css';

const QUICK: { label: string; params: Record<string, string> }[] = [
  { label: 'Promotion jobs', params: { type: 'PROMOTION' } },
  { label: 'Weekend work', params: { q: 'weekend' } },
  { label: 'Event staff', params: { type: 'EVENT' } },
  { label: 'Permanent roles', params: { type: 'PERMANENT' } },
];

const toJobs = (params: Record<string, string>) =>
  `/jobs?${new URLSearchParams(params).toString()}`;

export function Hero({ chips }: { chips: PublicJob[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [district, setDistrict] = useState('');

  const search = (e: FormEvent) => {
    e.preventDefault();
    const params: Record<string, string> = {};
    if (q.trim()) params.q = q.trim();
    if (type) params.type = type;
    if (district) params.district = district;
    navigate(toJobs(params));
  };

  return (
    <section className={styles.hero} id="home" aria-labelledby="hero-title">
      <div className={`wrap ${styles.grid}`}>
        <div className={styles.copy}>
          <span className={styles.pill}>
            <b>Sri Lanka</b> Recruitment · Promotions · Events · Advertising
          </span>
          <h1 id="hero-title">
            <span>Opportunities.</span>
            <span>People.</span>
            <span>Connections.</span>
          </h1>
          <p className={`lede ${styles.lede}`}>
            Total media solutions. We connect talented people with part-time and permanent work, and
            give brands the promoters, events and advertising they need to grow.
          </p>
          <form className={styles.finder} role="search" onSubmit={search}>
            <input
              aria-label="Search jobs"
              placeholder="Job title, brand or skill"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select aria-label="Job type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Any type</option>
              {Object.entries(JOB_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select
              aria-label="Location"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            >
              <option value="">Anywhere</option>
              {DISTRICTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <button className="btn pri" type="submit">
              Find jobs
            </button>
          </form>
          <div className={styles.quick}>
            {QUICK.map((c) => (
              <Link key={c.label} to={toJobs(c.params)}>
                {c.label}
              </Link>
            ))}
          </div>
        </div>
        <div className={styles.dial}>
          <Compass />
          {chips.slice(0, 3).map((job, i) => (
            <Link
              key={job.slug}
              className={`${styles.chip} ${styles[`chip${i}`]}`}
              to={`/jobs/${job.slug}`}
            >
              <i>
                <Icon name="bag" size={18} />
              </i>
              <span>
                <b>{job.title.split(',')[0]}</b>
                <span>
                  {job.district} · {payLabel(job)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
