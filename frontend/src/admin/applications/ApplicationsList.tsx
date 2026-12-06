import { useState } from 'react';
import { Link } from 'react-router';
import { formatPhone, shortDate } from '../../lib/format';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../../shared/admin';
import {
  type Page,
  qs,
  send,
  useAdminMutation,
  useAdminQuery,
  useListParams,
  useStaffOptions,
} from '../ui/api';
import { openCandidateFile } from '../ui/files';
import { FilterSelect, Loaded, Pager, SearchBox } from '../ui/parts';
import { useToast } from '../ui/toastContext';
import ui from '../ui/ui.module.css';
import type { ApplicationRow } from './types';

type Res = Page<ApplicationRow> & { counts: Partial<Record<ApplicationStatus, number>> };

/** The applications pipeline: status tabs, search, bulk status change. Used on its own and on a job. */
export function ApplicationsList({ jobId }: { jobId?: string }) {
  const { values, page, set } = useListParams(['q', 'status', 'assignedToId'] as const);
  const query = useAdminQuery<Res>(`/applications${qs({ ...values, jobId, page })}`);
  const staff = useStaffOptions();
  const toast = useToast();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<ApplicationStatus>('CONTACTED');

  const update = useAdminMutation(
    (v: { id: string; status?: ApplicationStatus; assignedToId?: string | null }) =>
      send(`/applications/${v.id}`, 'PATCH', { status: v.status, assignedToId: v.assignedToId }),
    'Application updated',
  );
  const bulk = useAdminMutation(
    (v: { ids: string[]; status: ApplicationStatus }) =>
      send<{ updated: number }>('/applications/bulk', 'POST', v),
    (r) => `${r.updated} application${r.updated === 1 ? '' : 's'} updated`,
  );

  const counts = query.data?.counts ?? {};
  const all = Object.values(counts).reduce((n, c) => n + (c ?? 0), 0);
  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <>
      <div className={ui.tabs} role="group" aria-label="Status">
        <button type="button" aria-pressed={!values.status} onClick={() => set({ status: '' })}>
          All <small>{all}</small>
        </button>
        {Object.entries(APPLICATION_STATUSES).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={values.status === k}
            onClick={() => set({ status: k })}
          >
            {label} <small>{counts[k as ApplicationStatus] ?? 0}</small>
          </button>
        ))}
      </div>
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder={jobId ? 'Search name or phone' : 'Search name, phone or job'}
        />
        <FilterSelect
          label="Handled by"
          value={values.assignedToId}
          options={{
            me: 'Me',
            none: 'Nobody yet',
            ...Object.fromEntries((staff.data ?? []).map((s) => [s.id, s.name])),
          }}
          all="Anyone"
          onChange={(assignedToId) => set({ assignedToId })}
        />
        {picked.size > 0 && (
          <div className={ui.inline} style={{ marginLeft: 'auto' }}>
            <span>{picked.size} selected</span>
            <select
              aria-label="New status for the selected applications"
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as ApplicationStatus)}
            >
              {Object.entries(APPLICATION_STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              className="btn pri"
              type="button"
              disabled={bulk.isPending}
              onClick={() =>
                bulk.mutate(
                  { ids: [...picked], status: bulkStatus },
                  { onSuccess: () => setPicked(new Set()) },
                )
              }
            >
              Apply
            </button>
          </div>
        )}
      </div>
      <Loaded query={query} what="applications">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No applications here.</p>
          ) : (
            <>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th className={ui.check}>
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        checked={res.data.every((a) => picked.has(a.id))}
                        onChange={(e) =>
                          setPicked(
                            e.target.checked ? new Set(res.data.map((a) => a.id)) : new Set(),
                          )
                        }
                      />
                    </th>
                    <th>Candidate</th>
                    {!jobId && <th>Job</th>}
                    <th>Received</th>
                    <th>Status</th>
                    <th>Handled by</th>
                    <th>CV</th>
                  </tr>
                </thead>
                <tbody>
                  {res.data.map((a) => (
                    <tr key={a.id}>
                      <td data-label="Select" className={ui.check}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${a.candidate.name}`}
                          checked={picked.has(a.id)}
                          onChange={() => toggle(a.id)}
                        />
                      </td>
                      <td data-label="">
                        <Link to={`/admin/candidates/${a.candidate.id}`}>{a.candidate.name}</Link>
                        <div className={ui.muted}>
                          {formatPhone(a.candidate.phone)} · {a.candidate.district}
                        </div>
                        {a.message && <div className={ui.muted}>“{a.message}”</div>}
                      </td>
                      {!jobId && (
                        <td data-label="Job">
                          <Link to={`/admin/jobs/${a.job.id}`}>{a.job.title}</Link>
                        </td>
                      )}
                      <td data-label="Received">{shortDate(a.createdAt.slice(0, 10))}</td>
                      <td data-label="Status">
                        <select
                          aria-label={`Status for ${a.candidate.name}`}
                          className={ui.compact}
                          value={a.status}
                          onChange={(e) =>
                            update.mutate({ id: a.id, status: e.target.value as ApplicationStatus })
                          }
                        >
                          {Object.entries(APPLICATION_STATUSES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td data-label="Handled by">
                        <select
                          aria-label={`Who handles ${a.candidate.name}`}
                          className={ui.compact}
                          value={a.assignedTo?.id ?? ''}
                          onChange={(e) =>
                            update.mutate({ id: a.id, assignedToId: e.target.value || null })
                          }
                        >
                          <option value="">Nobody</option>
                          {staff.data?.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td data-label="CV">
                        {a.candidate.hasCv ? (
                          <button
                            className={ui.linkBtn}
                            type="button"
                            onClick={() =>
                              openCandidateFile(a.candidate.id, 'cv').catch((e: Error) =>
                                toast(e.message, 'error'),
                              )
                            }
                          >
                            Open CV
                          </button>
                        ) : (
                          <span className={ui.muted}>None</span>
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
    </>
  );
}
