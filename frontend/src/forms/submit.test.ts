import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../lib/api';
import { handleSubmitError } from './submit';

describe('handleSubmitError', () => {
  it('puts server field errors on the inputs', () => {
    const setError = vi.fn();
    const msg = handleSubmitError(
      new ApiError(400, 'VALIDATION', 'x', { phone: 'Enter a Sri Lankan number' }),
      setError,
    );
    expect(setError).toHaveBeenCalledWith('phone', { message: 'Enter a Sri Lankan number' });
    expect(msg).toBe('Please check the highlighted fields.');
  });

  it('shows messages meant for people, and a friendly line for outages', () => {
    const setError = vi.fn();
    const closed = new ApiError(409, 'JOB_CLOSED', 'This job is no longer taking applications.');
    expect(handleSubmitError(closed, setError)).toBe(closed.message);
    const gone = new ApiError(404, 'JOB_NOT_FOUND', 'This job is no longer on the board.');
    expect(handleSubmitError(gone, setError)).toBe(gone.message);
    expect(handleSubmitError(new ApiError(404, 'NOT_FOUND', 'No route'), setError)).toMatch(
      /couldn't send/,
    );
    expect(handleSubmitError(new ApiError(500, 'INTERNAL', 'boom'), setError)).toMatch(
      /couldn't send/,
    );
  });
});
