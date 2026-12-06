import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { type ApiError, apiDownload } from '../../lib/api';
import { useToast } from './toastContext';

/** Button that downloads a CSV export from the staff API. */
export function DownloadButton({
  path,
  filename,
  label = 'Download CSV',
  className = 'btn',
}: {
  path: string;
  filename: string;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <button
      className={className}
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        apiDownload(`/admin${path}`, filename)
          .catch((e: ApiError) => toast(e.message, 'error'))
          .finally(() => setBusy(false));
      }}
    >
      <Icon name="download" size={18} /> {busy ? 'Preparing…' : label}
    </button>
  );
}
