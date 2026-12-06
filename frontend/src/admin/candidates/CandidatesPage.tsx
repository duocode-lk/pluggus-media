import { Link } from 'react-router';
import { formatPhone } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { CANDIDATE_STATUSES, SOURCES } from '../../shared/admin';
import { AVAILABILITY, DISTRICTS, INTERESTS, LANGUAGES } from '../../shared/constants';
import { useAuth } from '../useAuth';
import { type Page, qs, useAdminQuery, useListParams } from '../ui/api';
import { Badge, FilterSelect, Loaded, PageHead, Pager, SearchBox } from '../ui/parts';
import { CANDIDATE_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import { stars } from './stars';
import type { CandidateRow } from './types';

const KEYS = [
  'q',
  'district',
  'interest',
  'availability',
  'language',
  'status',
  'source',
  'kind',
  'minRating',
  'minReliability',
  'sort',
] as const;

export function CandidatesPage() {
  useSeo({ title: 'Candidates' });
  const { can } = useAuth();
  const { values, page, set } = useListParams(KEYS);
  const query = useAdminQuery<Page<CandidateRow>>(`/candidates${qs({ ...values, page })}`);

  return (
    <>
      <PageHead
        title="Candidates"
        sub="Job seekers and promoters, from the website and added by staff."
      >
        {can('candidates.edit') && (
          <Link className="btn pri" to="/admin/candidates/new">
            Add candidate
          </Link>
        )}
      </PageHead>
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder="Search name, phone or email"
        />
        <FilterSelect
          label="District"
          value={values.district}
          options={DISTRICTS}
          onChange={(district) => set({ district })}
        />
        <FilterSelect
          label="Kind"
          value={values.kind}
          options={{ promoter: 'Promoters', jobSeeker: 'Job seekers' }}
          onChange={(kind) => set({ kind })}
        />
        <FilterSelect
          label="Interested in"
          value={values.interest}
          options={INTERESTS}
          onChange={(interest) => set({ interest })}
        />
        <FilterSelect
          label="Available"
          value={values.availability}
          options={AVAILABILITY}
          all="Any time"
          onChange={(availability) => set({ availability })}
        />
        <FilterSelect
          label="Speaks"
          value={values.language}
          options={LANGUAGES}
          all="Any"
          onChange={(language) => set({ language })}
        />
        <FilterSelect
          label="Status"
          value={values.status}
          options={CANDIDATE_STATUSES}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label="Source"
          value={values.source}
          options={SOURCES}
          onChange={(source) => set({ source })}
        />
        <FilterSelect
          label="Rating"
          value={values.minRating}
          options={{ 3: '3★ and up', 4: '4★ and up', 5: '5★' }}
          all="Any"
          onChange={(minRating) => set({ minRating })}
        />
        <FilterSelect
          label="Reliability"
          value={values.minReliability}
          options={{ 50: '50% and up', 75: '75% and up', 90: '90% and up' }}
          all="Any"
          onChange={(minReliability) => set({ minReliability })}
        />
        <FilterSelect
          label="Sort"
          value={values.sort}
          options={{ name: 'Name', rating: 'Rating' }}
          all="Newest first"
          onChange={(sort) => set({ sort })}
        />
      </div>
      <Loaded query={query} what="candidates">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No candidates match these filters.</p>
          ) : (
            <>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>District</th>
                    <th>Kind</th>
                    <th>Rating</th>
                    <th className={ui.num}>Reliability</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((c) => (
                    <tr key={c.id}>
                      <td data-label="">
                        <Link to={`/admin/candidates/${c.id}`}>{c.name}</Link>
                        <div className={ui.muted}>{SOURCES[c.source]}</div>
                      </td>
                      <td data-label="Phone">{formatPhone(c.phone)}</td>
                      <td data-label="District">{c.district}</td>
                      <td data-label="Kind">
                        {[c.isPromoter && 'Promoter', c.isJobSeeker && 'Job seeker']
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td
                        data-label="Rating"
                        aria-label={c.rating ? `${c.rating} out of 5` : 'Not rated'}
                      >
                        {stars(c.rating)}
                      </td>
                      <td data-label="Reliability" className={ui.num}>
                        {c.reliability === null ? (
                          <span className={ui.muted}>No shifts yet</span>
                        ) : (
                          `${c.reliability}%`
                        )}
                      </td>
                      <td data-label="Status">
                        <Badge
                          status={c.status}
                          labels={CANDIDATE_STATUSES}
                          tones={CANDIDATE_TONE}
                        />
                      </td>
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
