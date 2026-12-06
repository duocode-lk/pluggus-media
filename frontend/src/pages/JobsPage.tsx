import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { formatPhone } from '../lib/format';
import { PageHero } from '../components/PageHero';
import { JobGrid } from '../jobs/JobGrid';
import { Pagination } from '../jobs/Pagination';
import { useApplyDialog } from '../jobs/useApplyDialog';
import { type JobQuery, useJobs, useSettings } from '../lib/queries';
import { useSeo } from '../lib/seo';
import { DISTRICTS, DURATIONS, JOB_TYPES, PAY_BASES } from '../shared/constants';
import styles from './JobsPage.module.css';

const PAGE_SIZE = 12;
const FILTERS = ['q', 'type', 'duration', 'district', 'payBasis'] as const;

/** The job board. Every filter, the sort and the page live in the URL, so results can be shared. */
export function JobsPage() {
  useSeo({
    title: 'Find jobs',
    description:
      'Part-time, promotion, event and permanent jobs across Sri Lanka. Filter by type, duration, district and pay.',
  });
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const [keyword, setKeyword] = useState(get('q'));
  const { data: settings } = useSettings();
  const jobsPhone = settings?.contact.jobsPhone;
  const apply = useApplyDialog();

  const query: JobQuery = {
    sort: get('sort') || 'newest',
    page: get('page') || '1',
    pageSize: String(PAGE_SIZE),
  };
  for (const f of FILTERS) if (get(f)) query[f] = get(f);
  const jobs = useJobs(query);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Keyword search waits until typing pauses.
  useEffect(() => {
    if (keyword === get('q')) return;
    const t = window.setTimeout(() => update({ q: keyword.trim() }), 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);
  // Back/forward or a quick link can change q under us: follow it.
  const urlQ = get('q');
  const [seenQ, setSeenQ] = useState(urlQ);
  if (urlQ !== seenQ) {
    setSeenQ(urlQ);
    setKeyword(urlQ);
  }

  const active = FILTERS.some((f) => get(f));
  const total = jobs.data?.total ?? 0;
  const page = Number(get('page') || 1);

  return (
    <>
      <PageHero eyebrow="Job board" title="Find your next job">
        Shifts from one day to one month, promotions, events and permanent roles. Apply here, or ask
        about any job on WhatsApp
        {jobsPhone ? (
          <>
            {' '}
            or call <a href={`tel:${jobsPhone}`}>{formatPhone(jobsPhone)}</a>
          </>
        ) : null}
        .
      </PageHero>
      <section className="band" style={{ paddingTop: 'clamp(32px, 5vw, 56px)' }}>
        <div className={`wrap ${styles.board}`}>
          <aside className={styles.filters} aria-label="Filter jobs">
            <h2>Filter jobs</h2>
            <div className={styles.full}>
              <label htmlFor="f-q">Keyword</label>
              <input
                id="f-q"
                type="search"
                placeholder="Role, company or skill"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="f-type">Job type</label>
              <select
                id="f-type"
                value={get('type')}
                onChange={(e) => update({ type: e.target.value })}
              >
                <option value="">All types</option>
                {Object.entries(JOB_TYPES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-duration">Duration</label>
              <select
                id="f-duration"
                value={get('duration')}
                onChange={(e) => update({ duration: e.target.value })}
              >
                <option value="">Any length</option>
                {Object.entries(DURATIONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-district">Location</label>
              <select
                id="f-district"
                value={get('district')}
                onChange={(e) => update({ district: e.target.value })}
              >
                <option value="">All locations</option>
                {DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-pay">Pay</label>
              <select
                id="f-pay"
                value={get('payBasis')}
                onChange={(e) => update({ payBasis: e.target.value })}
              >
                <option value="">Any pay</option>
                {Object.entries(PAY_BASES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <button
              className={`btn ${styles.full}`}
              type="button"
              disabled={!active}
              onClick={() => {
                setKeyword('');
                update(Object.fromEntries(FILTERS.map((f) => [f, ''])));
              }}
            >
              Clear filters
            </button>
          </aside>
          <div>
            <div className={styles.count}>
              <span role="status" aria-live="polite">
                {jobs.isPending
                  ? 'Loading jobs…'
                  : `${total} ${total === 1 ? 'job' : 'jobs'} found`}
              </span>
              <label className={styles.sort}>
                <span>Sort</span>
                <select
                  value={get('sort') || 'newest'}
                  onChange={(e) =>
                    update({ sort: e.target.value === 'newest' ? '' : e.target.value })
                  }
                >
                  <option value="newest">Newest first</option>
                  <option value="closing">Closing soon</option>
                </select>
              </label>
            </div>
            <div style={{ opacity: jobs.isPlaceholderData ? 0.6 : 1, transition: 'opacity .15s' }}>
              <JobGrid
                jobs={jobs.data?.data}
                loading={jobs.isPending}
                error={jobs.isError}
                onRetry={() => void jobs.refetch()}
                whatsapp={settings?.contact.whatsapp}
                onApply={apply.open}
                empty={
                  <>
                    No jobs match these filters yet. Clear the filters, or{' '}
                    <Link to="/join">register</Link> to get alerts on WhatsApp.
                  </>
                }
              />
            </div>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              onChange={(p) => {
                update({ page: p > 1 ? String(p) : '' });
                window.scrollTo(0, 0);
              }}
            />
          </div>
        </div>
      </section>
      {apply.dialog}
    </>
  );
}
