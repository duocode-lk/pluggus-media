import { shortDate } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { waLink } from '../../lib/whatsapp';
import { MESSAGE_STATUSES, type MessageStatus } from '../../shared/admin';
import { SENDER_TYPES } from '../../shared/constants';
import { normalisePhone } from '../../shared/phone';
import { useAuth } from '../useAuth';
import { type Page, qs, send, useAdminMutation, useAdminQuery, useListParams } from '../ui/api';
import { Badge, FilterSelect, Loaded, PageHead, Pager, SearchBox } from '../ui/parts';
import { MESSAGE_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import styles from './Inbox.module.css';
import type { Message } from './types';

/** A reply link for the contact the sender gave: WhatsApp for a phone, email otherwise. */
function replyLink(m: Message) {
  const phone = normalisePhone(m.contact);
  if (phone)
    return {
      href: waLink(phone, `Hi ${m.name}, this is Pluggus Media replying to your message.`),
      label: 'Reply on WhatsApp',
    };
  if (m.contact.includes('@'))
    return {
      href: `mailto:${m.contact}?subject=Your message to Pluggus Media`,
      label: 'Reply by email',
    };
  return null;
}

export function MessagesPage() {
  useSeo({ title: 'Messages' });
  const { can } = useAuth();
  const { values, page, set } = useListParams(['q', 'status', 'senderType'] as const);
  const query = useAdminQuery<Page<Message>>(`/messages${qs({ ...values, page })}`);
  const update = useAdminMutation(
    (v: { id: string; status: MessageStatus }) =>
      send(`/messages/${v.id}`, 'PATCH', { status: v.status }),
    'Message updated',
  );

  return (
    <>
      <PageHead title="Messages" sub="From the contact form on the website." />
      <div className={ui.toolbar}>
        <SearchBox
          value={values.q}
          onSearch={(q) => set({ q })}
          placeholder="Search name, contact or text"
        />
        <FilterSelect
          label="Status"
          value={values.status}
          options={MESSAGE_STATUSES}
          onChange={(status) => set({ status })}
        />
        <FilterSelect
          label="From"
          value={values.senderType}
          options={SENDER_TYPES}
          all="Anyone"
          onChange={(senderType) => set({ senderType })}
        />
      </div>
      <Loaded query={query} what="messages">
        {(res) =>
          res.data.length === 0 ? (
            <p className="empty">No messages here.</p>
          ) : (
            <>
              <ul className={styles.messages}>
                {res.data.map((m) => {
                  const reply = replyLink(m);
                  return (
                    <li key={m.id} className={ui.panel}>
                      <div className={styles.msgHead}>
                        <span>
                          <b>{m.name}</b>{' '}
                          <span className={ui.muted}>
                            · {SENDER_TYPES[m.senderType]} · {m.contact}
                          </span>
                        </span>
                        <span className={ui.inline}>
                          <span className={ui.muted}>{shortDate(m.createdAt.slice(0, 10))}</span>
                          <Badge status={m.status} labels={MESSAGE_STATUSES} tones={MESSAGE_TONE} />
                        </span>
                      </div>
                      <p className={ui.prose}>{m.body}</p>
                      <div className={ui.inline}>
                        {reply && (
                          <a
                            className={`btn ${ui.small}`}
                            href={reply.href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {reply.label}
                          </a>
                        )}
                        {can('requests.manage') && (
                          <select
                            aria-label={`Status of the message from ${m.name}`}
                            className={ui.compact}
                            value={m.status}
                            onChange={(e) =>
                              update.mutate({ id: m.id, status: e.target.value as MessageStatus })
                            }
                          >
                            {Object.entries(MESSAGE_STATUSES).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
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
