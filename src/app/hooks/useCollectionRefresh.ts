import { useEffect, useEffectEvent } from 'react';
import { COLLECTION_CHANGED_EVENT, type StoredCollection } from '../storage-sync.js';

/** Reloads a list when another tab changes its collection, so this tab never writes a stale copy back. */
export function useCollectionRefresh(collection: StoredCollection, refresh: () => void) {
  const onChange = useEffectEvent(refresh);
  useEffect(() => {
    const listener = (event: Event) => {
      if ((event as CustomEvent<StoredCollection>).detail === collection) onChange();
    };
    window.addEventListener(COLLECTION_CHANGED_EVENT, listener);
    return () => window.removeEventListener(COLLECTION_CHANGED_EVENT, listener);
  }, [collection]);
}
