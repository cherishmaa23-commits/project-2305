import http from 'http';
import { config } from './configuration/env.js';
import { createApp } from './app.js';
import { initWebSocket } from './services/websocket.js';
import { logger } from './utilities/logger.js';

const app = createApp();
const server = http.createServer(app);
initWebSocket(server);

server.listen(config.port, () => {
  logger.info('AEGIS-GRID Backend listening', {
    port: config.port,
    env: config.nodeEnv,
  });
});
