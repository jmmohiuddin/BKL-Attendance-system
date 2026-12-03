import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Me } from '@bkl/contracts';
import { prefCenterKey, readPreference, writePreference } from '../../shared/storage/index.ts';
import { useMe } from './AuthProvider.tsx';

/**
 * Center switcher state (FR-070): users assigned to more than one center pick one; every view and
 * export stays scoped to the selected center, and the scope is always visible in the header
 * (DOC-010 §19). The choice is remembered per user on this browser. The server still enforces
 * center scope on every request (IMP-008); this is only the UI selection.
 */
export type MeCenter = Me['centers'][number];

interface CenterContextValue {
  centers: readonly MeCenter[];
  center: MeCenter | null;
  selectCenter: (centerId: string) => void;
}

const CenterContext = createContext<CenterContextValue | null>(null);

export function pickInitialCenter(
  centers: readonly MeCenter[],
  stored: string | null,
): MeCenter | null {
  if (centers.length === 0) return null;
  return centers.find((c) => c.center_id === stored) ?? centers[0] ?? null;
}

export function CenterProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const storageKey = prefCenterKey(me.user_id);
  const [selectedId, setSelectedId] = useState<string | null>(() => readPreference(storageKey));

  // Keep the selection valid when the user's centers change (role change, new Me).
  const center = useMemo(() => pickInitialCenter(me.centers, selectedId), [me.centers, selectedId]);
  useEffect(() => {
    if (center && center.center_id !== selectedId) setSelectedId(center.center_id);
  }, [center, selectedId]);

  const selectCenter = useCallback(
    (centerId: string) => {
      if (!me.centers.some((c) => c.center_id === centerId)) return;
      writePreference(storageKey, centerId);
      setSelectedId(centerId);
    },
    [me.centers, storageKey],
  );

  const value = useMemo(
    () => ({ centers: me.centers, center, selectCenter }),
    [me.centers, center, selectCenter],
  );
  return <CenterContext.Provider value={value}>{children}</CenterContext.Provider>;
}

export function useCenter(): CenterContextValue {
  const ctx = useContext(CenterContext);
  if (!ctx) throw new Error('useCenter must be used inside <CenterProvider>');
  return ctx;
}

/** Time zone of the selected center (default Asia/Dhaka). */
export function useCenterTimeZone(): string {
  return useCenter().center?.time_zone ?? 'Asia/Dhaka';
}
