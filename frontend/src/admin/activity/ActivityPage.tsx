import { dateTime } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { type Page, qs, useAdminQuery, useListParams, useStaffOptions } from '../ui/api';
import { FilterSelect, Loaded, PageHead, Pager } from '../ui/parts';
import ui from '../ui/ui.module.css';
import styles from './Activity.module.css';
import { changes, describe, entityName } from './changes';

interface Entry {
  id: string;
  at: string;
  staff: string | null;
  entity: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
  ip: string | null;
}

const entityLabel = (e: string) => {
  const n = entityName(e);
  return n.charAt(0).toUpperCase() + n.slice(1);
};

/** Who changed what and when. */
export function ActivityPage() {
  useSeo({ title: 'Activity' });
  const { values, page, set } = useListParams(['staffId', 'entity', 'from', 'to'] as const);
  const staff = useStaffOptions();
  const entities = useAdminQuery<string[]>('/activity/entities');
  const query = useAdminQuery<Page<Entry>>(`/activity${qs({ ...values, page, pageSize: 25 })}`);
  return (
    <>
      <PageHead title="Activity" sub="Every change made in the dashboard, newest first." />
      <div className={ui.toolbar}>
        <FilterSelect
          label="By"
          value={values.staffId}
          options={{
            ...Object.fromEntries((staff.data ?? []).map((s) => [s.id, s.name])),
            none: 'Website or supervisor link',
          }}
          onChange={(staffId) => set({ staffId })}
          all="Anyone"
        />
        <FilterSelect
          label="Record"
          value={values.entity}
          options={Object.fromEntries((entities.data ?? []).map((e) => [e, entityLabel(e)]))}
          onChange={(entity) => set({ entity })}
          all="Any"
        />
        <label className={ui.filter}>
          <span>From</span>
          <input type="date" value={values.from} onChange={(e) => set({ from: e.target.value })} />
        </label>
        <label className={ui.filter}>
          <span>To</span>
          <input type="date" value={values.to} onChange={(e) => set({ to: e.target.value })} />
        </label>
      </div>
      <Loaded query={query} what="activity">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">Nothing matches these filters.</p>
          ) : (
            <>
              <ol className={styles.log}>
                {res.data.map((e) => {
                  const diff = changes(e.before, e.after);
                  return (
                    <li key={e.id}>
                      <div className={styles.line}>
                        <span>
                          <b>{e.staff ?? 'Website or supervisor'}</b> ·{' '}
                          {describe(e.action, e.entity)}
                        </span>
                        <time className={ui.muted} dateTime={e.at}>
                          {dateTime(e.at)}
                        </time>
                      </div>
                      {diff.length > 0 && (
                        <details className={styles.details}>
                          <summary>
                            {diff.length} change{diff.length === 1 ? '' : 's'}
                          </summary>
                          <table>
                            <tbody>
                              {diff.map((c) => (
                                <tr key={c.field}>
                                  <th scope="row">{c.field}</th>
                                  <td>
                                    <s>{c.before}</s>
                                  </td>
                                  <td>{c.after}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ol>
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
