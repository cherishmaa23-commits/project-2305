import http from 'http';
import { config } from './configuration/env.js';
import { createApp } from './app.js';
import { closeWebSocket, initWebSocket } from './services/websocket.js';
import { logger } from './utilities/logger.js';

const app = createApp();
const server = http.createServer(app);
initWebSocket(server);

server.on('clientError', (err, socket) => {
  if (err.code === 'ECONNRESET' || !socket.writable) {
    return;
  }
  socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(`Port ${config.port} is already in use. Stop the existing backend instance before starting another.`, {
      port: config.port,
    });
    process.exit(1);
  }
  logger.error('HTTP server error', { error: err.message, code: err.code });
});

server.listen(config.port, () => {
  logger.info('AEGIS-GRID Backend listening', {
    port: config.port,
    env: config.nodeEnv,
  });
});

function shutdown(signal) {
  logger.info('Shutting down backend server', { signal });
  closeWebSocket();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
