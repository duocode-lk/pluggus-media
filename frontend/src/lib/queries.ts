import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch, type ApiError } from './api';
import type { Page, PublicJob, PublicJobDetail, PublicSettings } from './types';

export type JobQuery = Partial<
  Record<
    'q' | 'type' | 'duration' | 'district' | 'payBasis' | 'sort' | 'page' | 'pageSize' | 'featured',
    string
  >
>;

const toSearch = (params: JobQuery) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) s.set(k, v);
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const useJobs = (params: JobQuery) =>
  useQuery<Page<PublicJob>, ApiError>({
    queryKey: ['jobs', params],
    queryFn: () => apiFetch(`/jobs${toSearch(params)}`),
    placeholderData: keepPreviousData,
  });

export const useJob = (slug: string) =>
  useQuery<{ job: PublicJobDetail; related: PublicJob[] }, ApiError>({
    queryKey: ['job', slug],
    queryFn: () => apiFetch(`/jobs/${encodeURIComponent(slug)}`),
    retry: (count, err) => err.status !== 404 && count < 2,
  });

export const useSettings = () =>
  useQuery<PublicSettings, ApiError>({
    queryKey: ['settings'],
    queryFn: () => apiFetch('/settings/public'),
    staleTime: 5 * 60_000,
  });
