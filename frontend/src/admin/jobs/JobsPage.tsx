import { Link } from 'react-router';
import { dateRange, formatLKR } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { JOB_STATUSES } from '../../shared/admin';
import { JOB_TYPES, PAY_SUFFIX } from '../../shared/constants';
import { type Page, qs, useAdminQuery, useListParams } from '../ui/api';
import { Badge, FilterSelect, Loaded, PageHead, Pager, SearchBox } from '../ui/parts';
import { JOB_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import type { AdminJobRow } from './types';

const SORTS = {
  newest: 'Newest first',
  start: 'Start date',
  closing: 'Closing date',
  title: 'Title',
};

export function JobsPage() {
  useSeo({ title: 'Jobs' });
  const { values, page, set } = useListParams(['q', 'status', 'type', 'ownerId', 'sort'] as const);
  const query = useAdminQuery<Page<AdminJobRow>>(`/jobs${qs({ ...values, page })}`);

  return (
    <>
      <PageHead title="Jobs" sub="Vacancies and client jobs, from draft to completed.">
        <Link className="btn pri" to="/admin/jobs/new">
          New job
        </Link>
      </PageHead>
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder="Search title, client or district"
        />
        <FilterSelect
          label="Status"
          value={values.status}
          options={JOB_STATUSES}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label="Type"
          value={values.type}
          options={JOB_TYPES}
          onChange={(type) => set({ type })}
        />
        <FilterSelect
          label="Owner"
          value={values.ownerId}
          options={{ me: 'My jobs' }}
          all="Everyone"
          onChange={(ownerId) => set({ ownerId })}
        />
        <FilterSelect
          label="Sort"
          value={values.sort}
          options={SORTS}
          all="Newest first"
          onChange={(sort) => set({ sort: sort === 'newest' ? '' : sort })}
        />
      </div>
      <Loaded query={query} what="jobs">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No jobs match these filters.</p>
          ) : (
            <>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Status</th>
                    <th>Dates</th>
                    <th className={ui.num}>Pay</th>
                    <th className={ui.num}>Applications</th>
                    <th>Owner</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((j) => (
                    <tr key={j.id}>
                      <td data-label="">
                        <Link to={`/admin/jobs/${j.id}`}>{j.title}</Link>
                        <div className={ui.muted}>
                          {JOB_TYPES[j.type]} · {j.company?.name ?? 'Pluggus Media'} · {j.district}
                        </div>
                      </td>
                      <td data-label="Status">
                        <Badge status={j.status} labels={JOB_STATUSES} tones={JOB_TONE} />
                      </td>
                      <td data-label="Dates">
                        {j.startDate ? (
                          dateRange(j.startDate, j.endDate)
                        ) : (
                          <span className={ui.muted}>Not set</span>
                        )}
                      </td>
                      <td data-label="Pay" className={ui.num}>
                        {formatLKR(j.payRate)}{' '}
                        <span className={ui.muted}>{PAY_SUFFIX[j.payBasis]}</span>
                      </td>
                      <td data-label="Applications" className={ui.num}>
                        {j.counts.applications}
                        {j.newApplications > 0 && (
                          <span className={ui.muted}> ({j.newApplications} new)</span>
                        )}
                      </td>
                      <td data-label="Owner">{j.owner?.name ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pager
                page={res.page}
                pageSize={res.pageSize}
                total={res.total}
                onPage={(p) => set({ page: p })}
              />
            </>
          )
        }
      </Loaded>
    </>
  );
}
