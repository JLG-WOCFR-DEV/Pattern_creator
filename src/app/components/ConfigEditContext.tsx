import { createContext, useContext } from 'react';
import type { ConfigEditLifecycle } from '../config-edit-transaction.js';

const NOOP_LIFECYCLE: ConfigEditLifecycle = {
  begin: () => null,
  cancel: () => null,
  complete: () => null,
};

const ConfigEditContext = createContext<ConfigEditLifecycle>(NOOP_LIFECYCLE);

export function ConfigEditProvider({
  children,
  lifecycle,
}: {
  children: React.ReactNode;
  lifecycle: ConfigEditLifecycle;
}) {
  return <ConfigEditContext.Provider value={lifecycle}>{children}</ConfigEditContext.Provider>;
}

export function useConfigEditLifecycle(): ConfigEditLifecycle {
  return useContext(ConfigEditContext);
}
