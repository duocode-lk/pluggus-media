import { apiFetch } from '../../lib/api';

/**
 * Opens a candidate's CV or photo in a new tab through a one-minute signed link. The tab is opened
 * before the request so pop-up blockers allow it.
 */
export async function openCandidateFile(candidateId: string, kind: 'cv' | 'photo') {
  const tab = window.open('about:blank', '_blank');
  try {
    const { url } = await apiFetch<{ url: string }>(
      `/admin/candidates/${candidateId}/files/${kind}`,
    );
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}
