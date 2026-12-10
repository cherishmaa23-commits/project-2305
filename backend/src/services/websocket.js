import { WebSocketServer } from 'ws';
import { logger } from '../utilities/logger.js';

let wss = null;
let heartbeatTimer = null;

export function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('error', (err) => {
    logger.error('WebSocket server error', { error: err.message });
  });

  wss.on('connection', (socket, req) => {
    socket.isAlive = true;
    logger.info('WebSocket client connected', { ip: req.socket.remoteAddress });

    socket.on('pong', () => {
      socket.isAlive = true;
    });

    socket.on('error', (err) => {
      logger.warn('WebSocket client error', { error: err.message });
    });

    if (socket.readyState === 1) {
      try {
        socket.send(
          JSON.stringify({
            type: 'CONNECTED',
            timestamp: new Date().toISOString(),
            message: 'Connected to AEGIS-GRID Live Coordination Stream',
          })
        );
      } catch (err) {
        logger.warn('Failed to send initial WebSocket greeting', { error: err.message });
      }
    }
  });

  heartbeatTimer = setInterval(() => {
    if (!wss) return;
    for (const client of wss.clients) {
      if (client.isAlive === false) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, 30000);

  wss.on('close', () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  });

  return wss;
}

export function closeWebSocket() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (wss) {
    for (const client of wss.clients) {
      client.terminate();
    }
    wss.close();
    wss = null;
  }
}

export function broadcast(eventType, payload) {
  if (!wss) return;
  const message = JSON.stringify({
    type: eventType,
    timestamp: new Date().toISOString(),
    payload,
  });

  for (const client of wss.clients) {
    if (client.readyState === 1) {
      try {
        client.send(message);
      } catch (err) {
        logger.warn('WebSocket broadcast send failed', { error: err.message });
      }
    }
  }
}

export function getConnectedClientsCount() {
  if (!wss) return 0;
  let count = 0;
  for (const client of wss.clients) {
    if (client.readyState === 1) count += 1;
  }
  return count;
}
