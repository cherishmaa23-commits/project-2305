export const logger = {
  info(message, meta = {}) {
    console.log(JSON.stringify({ ts: new Date().toISOString(), level: 'INFO', message, ...meta }));
  },
  warn(message, meta = {}) {
    console.warn(JSON.stringify({ ts: new Date().toISOString(), level: 'WARN', message, ...meta }));
  },
  error(message, meta = {}) {
    console.error(JSON.stringify({ ts: new Date().toISOString(), level: 'ERROR', message, ...meta }));
  },
};
