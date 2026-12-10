import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../configuration/config.js';

const WebSocketContext = createContext(null);

export function WebSocketProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);
  const listenersRef = useRef(new Set());

  useEffect(() => {
    let ws;
    let reconnectTimer;
    let unmounted = false;

    function connect() {
      try {
        ws = new WebSocket(APP_CONFIG.wsUrl);
        ws.onopen = () => {
          if (!unmounted) setConnected(true);
        };
        ws.onclose = () => {
          if (!unmounted) {
            setConnected(false);
            reconnectTimer = setTimeout(connect, 4000);
          }
        };
        ws.onerror = () => {
          if (!unmounted) setConnected(false);
        };
        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            setLastEvent(parsed);
            listenersRef.current.forEach((fn) => fn(parsed));
          } catch {
            // ignore malformed frame
          }
        };
      } catch {
        setConnected(false);
      }
    }

    connect();
    return () => {
      unmounted = true;
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  function subscribe(callback) {
    listenersRef.current.add(callback);
    return () => listenersRef.current.delete(callback);
  }

  return (
    <WebSocketContext.Provider value={{ connected, lastEvent, subscribe }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  return useContext(WebSocketContext);
}
