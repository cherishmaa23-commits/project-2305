import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../configuration/config.js';

const WebSocketContext = createContext(null);

export function WebSocketProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);
  const listenersRef = useRef(new Set());

  useEffect(() => {
    let ws = null;
    let connectTimer = null;
    let reconnectTimer = null;
    let unmounted = false;

    function scheduleReconnect() {
      if (unmounted) return;
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(connect, 4000);
    }

    function connect() {
      if (unmounted) return;
      try {
        const socket = new WebSocket(APP_CONFIG.wsUrl);
        ws = socket;

        socket.onopen = () => {
          if (unmounted) {
            // Defer closing until handshake finishes so the proxy does not hit write ECONNABORTED.
            socket.close(1000, 'Component unmounted');
            return;
          }
          setConnected(true);
        };

        socket.onclose = () => {
          if (!unmounted) {
            setConnected(false);
            scheduleReconnect();
          }
        };

        socket.onerror = () => {
          if (!unmounted) {
            setConnected(false);
          }
        };

        socket.onmessage = (event) => {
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
        scheduleReconnect();
      }
    }

    // Small delay prevents React StrictMode's immediate dev unmount from aborting a mid-handshake socket.
    connectTimer = setTimeout(connect, 50);

    return () => {
      unmounted = true;
      clearTimeout(connectTimer);
      clearTimeout(reconnectTimer);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close(1000, 'Component unmounted');
      }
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
