import { type ComponentType, lazy, Suspense } from 'react';

/**
 * The public forms (and the validation library they use) load on their own, so pages show
 * before the form code arrives. The placeholder keeps the space so nothing jumps.
 */
function lazyForm<P extends object>(load: () => Promise<ComponentType<P>>, height: number) {
  const Lazy = lazy(() =>
    load().then((Component) => ({ default: Component })),
  ) as unknown as ComponentType<P>;
  return function LazyForm(props: P) {
    return (
      <Suspense
        fallback={
          <div className="form-loading" style={{ minHeight: height }} aria-busy="true">
            Loading the form…
          </div>
        }
      >
        <Lazy {...props} />
      </Suspense>
    );
  };
}

export const ApplyForm = lazyForm(() => import('./ApplyForm').then((m) => m.ApplyForm), 420);
export const JoinForm = lazyForm(() => import('./JoinForm').then((m) => m.JoinForm), 900);
export const MessageForm = lazyForm(() => import('./MessageForm').then((m) => m.MessageForm), 420);
export const CompanyRequestForm = lazyForm(
  () => import('./CompanyRequestForm').then((m) => m.CompanyRequestForm),
  760,
);
