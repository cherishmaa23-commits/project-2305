import { WebSocketServer } from 'ws';
import { logger } from '../utilities/logger.js';

let wss = null;

export function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket, req) => {
    logger.info('WebSocket client connected', { ip: req.socket.remoteAddress });
    socket.send(
      JSON.stringify({
        type: 'CONNECTED',
        timestamp: new Date().toISOString(),
        message: 'Connected to AEGIS-GRID Live Coordination Stream',
      })
    );

    socket.on('error', (err) => {
      logger.warn('WebSocket client error', { error: err.message });
    });
  });

  return wss;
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
      client.send(message);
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
