import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatPhone } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { COMPANY_KINDS } from '../../shared/admin';
import { useAuth } from '../useAuth';
import { type Page, qs, useAdminQuery, useListParams } from '../ui/api';
import { FilterSelect, Loaded, PageHead, Pager, SearchBox } from '../ui/parts';
import ui from '../ui/ui.module.css';
import { CompanyDialog } from './CompanyForms';
import type { CompanyRow } from './types';

export function CompaniesPage() {
  useSeo({ title: 'Companies' });
  const { can } = useAuth();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const { values, page, set } = useListParams(['q', 'kind'] as const);
  const query = useAdminQuery<Page<CompanyRow>>(`/companies${qs({ ...values, page })}`);

  return (
    <>
      <PageHead
        title="Companies"
        sub="Employers we recruit for and clients we run promotions and events for."
      >
        {can('companies.manage') && (
          <button className="btn pri" type="button" onClick={() => setAdding(true)}>
            Add company
          </button>
        )}
      </PageHead>
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder="Search name, industry or contact"
        />
        <FilterSelect
          label="Relationship"
          value={values.kind}
          options={COMPANY_KINDS}
          onChange={(kind) => set({ kind })}
        />
      </div>
      <Loaded query={query} what="companies">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No companies match.</p>
          ) : (
            <>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Relationship</th>
                    <th>Main contact</th>
                    <th className={ui.num}>Open jobs</th>
                    <th className={ui.num}>All jobs</th>
                    <th className={ui.num}>Requests</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((c) => (
                    <tr key={c.id}>
                      <td data-label="">
                        <Link to={`/admin/companies/${c.id}`}>{c.name}</Link>
                        <div className={ui.muted}>
                          {[c.industry, c.district].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td data-label="Relationship">{COMPANY_KINDS[c.kind]}</td>
                      <td data-label="Main contact">
                        {c.mainContact ? (
                          <>
                            {c.mainContact.name}
                            <div className={ui.muted}>{formatPhone(c.mainContact.phone)}</div>
                          </>
                        ) : (
                          <span className={ui.muted}>None</span>
                        )}
                      </td>
                      <td data-label="Open jobs" className={ui.num}>
                        {c.openJobs}
                      </td>
                      <td data-label="All jobs" className={ui.num}>
                        {c.jobs}
                      </td>
                      <td data-label="Requests" className={ui.num}>
                        {c.requests}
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
      <CompanyDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(id) => void navigate(`/admin/companies/${id}`)}
      />
    </>
  );
}
