import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

function getDefaultWsUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

const WS_URL = import.meta.env.VITE_WS_URL ?? getDefaultWsUrl();

type WsEventType =
  | "match_created"
  | "match_updated"
  | "match_deleted"
  | "bracket_updated"
  | "score_updated"
  | "timer_updated"
  | "player_created"
  | "player_updated"
  | "player_deleted"
  | "overlay_config_updated"
  | "dota_gsi_update";

type WsMessage = {
  type: WsEventType | string;
  channel: string;
  data: unknown;
};

type WsEventListener = (message: WsMessage) => void;

type WebSocketContextValue = {
  isConnected: boolean;
  subscribe: (channel: string) => void;
  unsubscribe: (channel: string) => void;
  addListener: (eventType: string, listener: WsEventListener) => void;
  removeListener: (eventType: string, listener: WsEventListener) => void;
};

const WebSocketContext = createContext<WebSocketContextValue | undefined>(
  undefined
);

const RECONNECT_DELAY_MS = 3000;

export function WebSocketProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Map<string, Set<WsEventListener>>>(new Map());
  const subscriptionsRef = useRef<Set<string>>(new Set());
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current) {
      return;
    }

    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      setIsConnected(true);

      // Re-subscribe to all channels that were previously subscribed
      for (const channel of subscriptionsRef.current) {
        ws.send(JSON.stringify({ action: "subscribe", channel }));
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      wsRef.current = null;

      reconnectTimerRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => {
      ws.close();
    };

    ws.onmessage = (event) => {
      try {
        const message: WsMessage = JSON.parse(event.data as string);

        const eventTypeListeners = listenersRef.current.get(message.type);
        if (eventTypeListeners) {
          for (const listener of eventTypeListeners) {
            listener(message);
          }
        }

        const globalListeners = listenersRef.current.get("*");
        if (globalListeners) {
          for (const listener of globalListeners) {
            listener(message);
          }
        }
      } catch {
        // ignore malformed messages
      }
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const subscribe = useCallback((channel: string) => {
    subscriptionsRef.current.add(channel);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ action: "subscribe", channel })
      );
    }
  }, []);

  const unsubscribe = useCallback((channel: string) => {
    subscriptionsRef.current.delete(channel);

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ action: "unsubscribe", channel })
      );
    }
  }, []);

  const addListener = useCallback(
    (eventType: string, listener: WsEventListener) => {
      if (!listenersRef.current.has(eventType)) {
        listenersRef.current.set(eventType, new Set());
      }
      listenersRef.current.get(eventType)!.add(listener);
    },
    []
  );

  const removeListener = useCallback(
    (eventType: string, listener: WsEventListener) => {
      const set = listenersRef.current.get(eventType);
      if (set) {
        set.delete(listener);
        if (set.size === 0) {
          listenersRef.current.delete(eventType);
        }
      }
    },
    []
  );

  const value = useMemo<WebSocketContextValue>(
    () => ({
      isConnected,
      subscribe,
      unsubscribe,
      addListener,
      removeListener,
    }),
    [isConnected, subscribe, unsubscribe, addListener, removeListener]
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);

  if (!context) {
    throw new Error("useWebSocket must be used inside WebSocketProvider");
  }

  return context;
}
