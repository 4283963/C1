const config = {
  udp: {
    port: parseInt(process.env.UDP_PORT) || 30001,
    host: process.env.UDP_HOST || '0.0.0.0'
  },
  websocket: {
    port: parseInt(process.env.WS_PORT) || 30002
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
    keyPrefix: 'adsb:'
  },
  aircraft: {
    staleTimeout: 60000,
    cleanupInterval: 10000
  }
};

export default config;
