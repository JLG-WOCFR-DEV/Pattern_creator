import { createContext, useContext, type ReactNode } from 'react';
import type {
  WorkspaceConfigValue,
  WorkspaceExportsValue,
  WorkspacePlaybackCommandsValue,
  WorkspacePlaybackValue,
} from './types.js';

const WorkspaceConfigContext = createContext<WorkspaceConfigValue | null>(null);
const WorkspacePlaybackContext = createContext<WorkspacePlaybackValue | null>(null);
const WorkspacePlaybackCommandsContext = createContext<WorkspacePlaybackCommandsValue | null>(null);
const WorkspaceExportsContext = createContext<WorkspaceExportsValue | null>(null);

export function WorkspaceConfigProvider({ children, value }: { children: ReactNode; value: WorkspaceConfigValue }) {
  return <WorkspaceConfigContext.Provider value={value}>{children}</WorkspaceConfigContext.Provider>;
}

export function WorkspacePlaybackProvider({ children, value }: { children: ReactNode; value: WorkspacePlaybackValue }) {
  return <WorkspacePlaybackContext.Provider value={value}>{children}</WorkspacePlaybackContext.Provider>;
}

export function WorkspacePlaybackCommandsProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: WorkspacePlaybackCommandsValue;
}) {
  return (
    <WorkspacePlaybackCommandsContext.Provider value={value}>{children}</WorkspacePlaybackCommandsContext.Provider>
  );
}

export function WorkspaceExportsProvider({ children, value }: { children: ReactNode; value: WorkspaceExportsValue }) {
  return <WorkspaceExportsContext.Provider value={value}>{children}</WorkspaceExportsContext.Provider>;
}

export function useWorkspaceConfig(): WorkspaceConfigValue {
  const value = useContext(WorkspaceConfigContext);
  if (!value) throw new Error('useWorkspaceConfig requires WorkspaceConfigProvider');
  return value;
}

export function useWorkspacePlayback(): WorkspacePlaybackValue {
  const value = useContext(WorkspacePlaybackContext);
  if (!value) throw new Error('useWorkspacePlayback requires WorkspacePlaybackProvider');
  return value;
}

export function useWorkspacePlaybackCommands(): WorkspacePlaybackCommandsValue {
  const value = useContext(WorkspacePlaybackCommandsContext);
  if (!value) throw new Error('useWorkspacePlaybackCommands requires WorkspacePlaybackCommandsProvider');
  return value;
}

export function useWorkspaceExports(): WorkspaceExportsValue {
  const value = useContext(WorkspaceExportsContext);
  if (!value) throw new Error('useWorkspaceExports requires WorkspaceExportsProvider');
  return value;
}
