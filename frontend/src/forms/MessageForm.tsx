import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { SENDER_TYPES } from '../shared/constants';
import { messageSchema } from '../shared/schemas';
import { Consent, Field, Sent } from './fields';
import { handleSubmitError, postForm } from './submit';

type In = z.input<typeof messageSchema>;
type Out = z.output<typeof messageSchema>;

export function MessageForm() {
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, reset, formState } = useForm<In, unknown, Out>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      name: '',
      contact: '',
      senderType: 'JOB_SEEKER',
      body: '',
      consent: false as unknown as true,
    },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      await postForm('/messages', values);
      setSent(true);
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });

  return (
    <div className="panel bordered" role="region" aria-labelledby="msg-title">
      <h3 id="msg-title">Send us a message</h3>
      {sent ? (
        <Sent
          title="Message sent"
          onAgain={() => {
            reset();
            setSent(false);
          }}
        >
          We&apos;ll get back to you soon.
        </Sent>
      ) : (
        <form onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 16 }}>
          <div className="g2">
            <Field id="m-name" label="Your name" required error={errors.name?.message}>
              {(a) => <input {...a} autoComplete="name" {...register('name')} />}
            </Field>
            <Field id="m-contact" label="Phone or email" required error={errors.contact?.message}>
              {(a) => <input {...a} {...register('contact')} />}
            </Field>
          </div>
          <Field id="m-type" label="I am a" error={errors.senderType?.message}>
            {(a) => (
              <select {...a} {...register('senderType')}>
                {Object.entries(SENDER_TYPES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field id="m-msg" label="Message" required error={errors.body?.message}>
            {(a) => <textarea {...a} {...register('body')} />}
          </Field>
          <Consent register={register('consent')} error={errors.consent?.message} />
          {banner && (
            <p className="err" role="alert">
              {banner}
            </p>
          )}
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send message'}
          </button>
        </form>
      )}
    </div>
  );
}
