import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  apiRequest,
  LiveStreamController,
  type LiveEvent,
  type LiveStreamSnapshot,
} from '../../shared/api/index.ts';
import { useAuth } from './AuthProvider.tsx';
import { useCenter } from './CenterProvider.tsx';

/**
 * One live stream per tab for the selected center (FR-038, IMP-012), shared by the header status
 * strip (freshness on every staff screen, DOC-010 §8) and by feature screens (Today, stations),
 * so screens never open a second SSE connection.
 *
 *   useLiveSnapshot()             freshness / transport / last update
 *   useLiveEvents(handler)        every non-heartbeat event for the selected center
 *   useLiveResync(refetch)        refetch after reconnect, and every 5 s while polling (fallback)
 *
 * The stream is opened only for users with 'today.view' (the server's permission for it).
 */
type EventHandler = (event: LiveEvent) => void;
type ResyncHandler = (signal?: AbortSignal) => void | Promise<void>;

interface LiveContextValue {
  snapshot: LiveStreamSnapshot;
  enabled: boolean;
  subscribeEvents: (h: EventHandler) => () => void;
  subscribeResync: (h: ResyncHandler) => () => void;
}

const IDLE: LiveStreamSnapshot = {
  freshness: 'live',
  transport: 'idle',
  lastUpdatedAt: null,
  lastEventId: null,
};
const LiveContext = createContext<LiveContextValue | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const { hasPermission } = useAuth();
  const { center } = useCenter();
  const enabled = hasPermission('today.view') && center !== null;
  const centerId = enabled ? center.center_id : null;
  const [snapshot, setSnapshot] = useState<LiveStreamSnapshot>(IDLE);
  const eventHandlers = useRef(new Set<EventHandler>());
  const resyncHandlers = useRef(new Set<ResyncHandler>());

  useEffect(() => {
    if (!centerId) {
      setSnapshot(IDLE);
      return undefined;
    }
    const runResync = async (signal?: AbortSignal) => {
      await Promise.all([...resyncHandlers.current].map(async (h) => h(signal)));
    };
    const controller = new LiveStreamController(centerId, {
      onEvent: (e) => {
        for (const h of eventHandlers.current) h(e);
      },
      onResync: () => {
        void runResync();
      },
      poll: async (signal) => {
        if (resyncHandlers.current.size > 0) {
          await runResync(signal);
        } else {
          // Nobody on screen needs data: a cheap reachability check keeps freshness honest.
          await apiRequest(`/centers/${encodeURIComponent(centerId)}/present`, {
            signal,
            retries: 0,
          });
        }
      },
    });
    const unsubscribe = controller.subscribe(setSnapshot);
    controller.start();
    setSnapshot(controller.getSnapshot());
    return () => {
      unsubscribe();
      controller.stop();
    };
  }, [centerId]);

  const subscribeEvents = useCallback((h: EventHandler) => {
    eventHandlers.current.add(h);
    return () => {
      eventHandlers.current.delete(h);
    };
  }, []);
  const subscribeResync = useCallback((h: ResyncHandler) => {
    resyncHandlers.current.add(h);
    return () => {
      resyncHandlers.current.delete(h);
    };
  }, []);

  const value = useMemo<LiveContextValue>(
    () => ({ snapshot, enabled, subscribeEvents, subscribeResync }),
    [snapshot, enabled, subscribeEvents, subscribeResync],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

function useLiveContext(): LiveContextValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('Live hooks must be used inside <LiveProvider>');
  return ctx;
}

export function useLiveSnapshot(): LiveStreamSnapshot & { enabled: boolean } {
  const { snapshot, enabled } = useLiveContext();
  return { ...snapshot, enabled };
}

/** Receive live events for the selected center. The handler may change between renders. */
export function useLiveEvents(handler: EventHandler): void {
  const { subscribeEvents } = useLiveContext();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => subscribeEvents((e) => ref.current(e)), [subscribeEvents]);
}

/**
 * Register the screen's refetch: called after a reconnect and every 5 s during polling fallback.
 * Resolve the promise only when the data was actually refreshed (it confirms freshness).
 */
export function useLiveResync(refetch: ResyncHandler): void {
  const { subscribeResync } = useLiveContext();
  const ref = useRef(refetch);
  ref.current = refetch;
  useEffect(() => subscribeResync((signal) => ref.current(signal)), [subscribeResync]);
}
