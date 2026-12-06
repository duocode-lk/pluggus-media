import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { shortDate } from '../../lib/format';
import { type ShiftUpdate, shiftUpdate } from '../../shared/admin';
import { send, useAdminMutation } from '../ui/api';
import ui from '../ui/ui.module.css';
import type { ScheduleShift } from './types';

/** Times, head count and notes of one shift, changed by hand. */
export function ShiftDialog({ shift, onClose }: { shift: ScheduleShift; onClose: () => void }) {
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<
    ShiftUpdate,
    unknown,
    z.output<typeof shiftUpdate>
  >({
    resolver: zodResolver(shiftUpdate),
    defaultValues: {
      start: shift.start,
      end: shift.end,
      peopleNeeded: shift.peopleNeeded,
      notes: shift.notes ?? '',
    },
  });
  const { errors, isSubmitting } = formState;
  const save = useAdminMutation(
    (v: z.output<typeof shiftUpdate>) => send(`/shifts/${shift.id}`, 'PATCH', v),
    'Shift saved',
  );
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      await save.mutateAsync(v);
      onClose();
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Shift on ${shortDate(shift.date)}`}
      subtitle={`${shift.coverage.confirmed} of ${shift.coverage.needed} confirmed. Changes here stay when the job's dates change.`}
    >
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <div className="g2">
          <Field id="sh-start" label="Starts" error={errors.start?.message}>
            {(a) => <input {...a} type="time" {...register('start')} />}
          </Field>
          <Field id="sh-end" label="Ends" error={errors.end?.message}>
            {(a) => <input {...a} type="time" {...register('end')} />}
          </Field>
        </div>
        <Field id="sh-people" label="People needed" error={errors.peopleNeeded?.message}>
          {(a) => (
            <input {...a} type="number" min={0} inputMode="numeric" {...register('peopleNeeded')} />
          )}
        </Field>
        <Field id="sh-notes" label="Notes for the team" error={errors.notes?.message}>
          {(a) => <input {...a} {...register('notes')} />}
        </Field>
        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        <div className={ui.dialogActions}>
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
