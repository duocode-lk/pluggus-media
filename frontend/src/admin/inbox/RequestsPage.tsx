import { Link, useSearchParams } from 'react-router';
import { shortDate } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { REQUEST_STATUSES } from '../../shared/admin';
import { SERVICE_NEEDS } from '../../shared/constants';
import { type Page, qs, useAdminQuery, useListParams } from '../ui/api';
import { Badge, FilterSelect, Loaded, PageHead, Pager, SearchBox } from '../ui/parts';
import { REQUEST_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import { RequestDialog } from './RequestDialog';
import type { ServiceRequest } from './types';

export function RequestsPage() {
  useSeo({ title: 'Company requests' });
  const { values, page, set } = useListParams(['q', 'status', 'need', 'assignedToId'] as const);
  const [search, setSearch] = useSearchParams();
  const openId = search.get('open');
  const query = useAdminQuery<Page<ServiceRequest>>(`/requests${qs({ ...values, page })}`);
  const open = (id: string | null) => {
    const next = new URLSearchParams(search);
    if (id) next.set('open', id);
    else next.delete('open');
    setSearch(next, { replace: !id });
  };

  return (
    <>
      <PageHead
        title="Company requests"
        sub="Staffing, promotion, event and advertising enquiries from the website."
      />
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder="Search company or contact"
        />
        <FilterSelect
          label="Status"
          value={values.status}
          options={REQUEST_STATUSES}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label="Need"
          value={values.need}
          options={SERVICE_NEEDS}
          onChange={(need) => set({ need })}
        />
        <FilterSelect
          label="Handled by"
          value={values.assignedToId}
          options={{ me: 'Me' }}
          all="Anyone"
          onChange={(assignedToId) => set({ assignedToId })}
        />
      </div>
      <Loaded query={query} what="requests">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No requests match.</p>
          ) : (
            <>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Need</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th>Handled by</th>
                    <th>Job</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((r) => (
                    <tr key={r.id}>
                      <td data-label="">
                        <button className={ui.linkBtn} type="button" onClick={() => open(r.id)}>
                          {r.companyName}
                        </button>
                        <div className={ui.muted}>
                          {r.contactName} · {r.district}
                        </div>
                      </td>
                      <td data-label="Need">{SERVICE_NEEDS[r.need]}</td>
                      <td data-label="Received">{shortDate(r.createdAt.slice(0, 10))}</td>
                      <td data-label="Status">
                        <Badge status={r.status} labels={REQUEST_STATUSES} tones={REQUEST_TONE} />
                      </td>
                      <td data-label="Handled by">
                        {r.assignedTo?.name ?? <span className={ui.muted}>Nobody</span>}
                      </td>
                      <td data-label="Job">
                        {r.job ? (
                          <Link to={`/admin/jobs/${r.job.id}`}>{r.job.title}</Link>
                        ) : (
                          <span className={ui.muted}>—</span>
                        )}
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
      <RequestDialog id={openId} onClose={() => open(null)} />
    </>
  );
}
