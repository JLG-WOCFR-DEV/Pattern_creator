import { createElement, use, type ComponentType } from 'react';

/**
 * A lazily loaded surface whose import can be retried. `React.lazy` keeps a
 * failed import forever (a dropped connection, a redeploy); here `retry()`
 * forgets it so the boundary's "Try again" really loads the chunk again.
 */
export function retryableLazy<P extends object>(load: () => Promise<ComponentType<P>>) {
  let pending: Promise<ComponentType<P>> | null = null;
  let loaded: ComponentType<P> | null = null;
  const component = () =>
    (pending ??= load().then((ready) => {
      loaded = ready;
      return ready;
    }));
  function RetryableSurface(props: P) {
    // A preloaded surface renders at once, without flashing its loading state.
    return createElement(loaded ?? use(component()), props);
  }
  const retry = () => {
    pending = null;
  };
  return {
    Surface: RetryableSurface,
    retry,
    isLoaded: () => loaded !== null,
    /** Resolves to whether the surface is ready. A failure is forgotten: opening the surface asks again. */
    preload: () =>
      component().then(
        () => true,
        () => {
          retry();
          return false;
        },
      ),
  };
}
