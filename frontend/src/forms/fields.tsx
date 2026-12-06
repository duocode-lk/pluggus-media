import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { UseFormRegisterReturn } from 'react-hook-form';

export interface A11yProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
}

/** A labelled control with its hint and error, wired for screen readers. */
export function Field({
  id,
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: (a11y: A11yProps) => ReactNode;
}) {
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })}
      {hint && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** Pill checkboxes in a fieldset. */
export function CheckGroup({
  legend,
  options,
  register,
  error,
  name,
  required,
}: {
  legend: string;
  options: Record<string, string>;
  register: UseFormRegisterReturn;
  error?: string;
  name: string;
  required?: boolean;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend>
        {legend}
        {required && (
          <span className="req" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </legend>
      <div className="checks">
        {Object.entries(options).map(([value, label]) => (
          <label key={value}>
            <input type="checkbox" value={value} {...register} />
            {label}
          </label>
        ))}
      </div>
      {error && (
        <span className="field-error" id={`${name}-error`} role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}

/** The required privacy consent checkbox, plus any extra pill checkboxes beside it. */
export function Consent({
  register,
  error,
  children,
}: {
  register: UseFormRegisterReturn;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <div>
      <div className="checks">
        {children}
        <label>
          <input
            type="checkbox"
            {...register}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${register.name}-error` : undefined}
          />
          <span>
            I agree to the{' '}
            <Link to="/privacy" target="_blank">
              privacy notice
            </Link>
            <span className="req" aria-hidden="true">
              {' '}
              *
            </span>
          </span>
        </label>
      </div>
      {error && (
        <span className="field-error" id={`${register.name}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** The success panel that replaces a form after sending. */
export function Sent({
  title,
  children,
  onAgain,
  againLabel = 'Send another',
}: {
  title: string;
  children: ReactNode;
  onAgain?: () => void;
  againLabel?: string;
}) {
  return (
    <div className="ok" role="status" style={{ display: 'grid', gap: 10, padding: 22 }}>
      <b style={{ fontSize: 18 }}>{title}</b>
      <span style={{ fontWeight: 500 }}>{children}</span>
      {onAgain && (
        <button
          className="btn"
          type="button"
          onClick={onAgain}
          style={{ justifySelf: 'start', marginTop: 4 }}
        >
          {againLabel}
        </button>
      )}
    </div>
  );
}
