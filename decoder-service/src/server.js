import config from './config.js';
import UDPReceiver from './udp/udpReceiver.js';
import ADSBDecoder from './decoder/adsbDecoder.js';
import RedisStore from './storage/redisStore.js';
import WebSocketServer from './websocket/wsServer.js';
import AircraftManager from './models/aircraftManager.js';

console.log('========================================');
console.log('  ADS-B Decoder Service Starting...');
console.log('========================================');

const redisStore = new RedisStore(config.redis);
const aircraftManager = new AircraftManager(redisStore, config.aircraft);
const decoder = new ADSBDecoder(aircraftManager);
const udpReceiver = new UDPReceiver(config.udp, decoder);
const wsServer = new WebSocketServer(config.websocket, aircraftManager);

async function start() {
  try {
    await redisStore.connect();
    console.log(`[Redis] Connected to ${config.redis.host}:${config.redis.port}`);

    await aircraftManager.restoreFromRedis();
    console.log(`[AircraftManager] Restored ${aircraftManager.getAircraftCount()} aircraft from Redis`);

    udpReceiver.start();
    console.log(`[UDP] Listening on ${config.udp.host}:${config.udp.port}`);

    wsServer.start();
    console.log(`[WebSocket] Server listening on port ${config.websocket.port}`);

    aircraftManager.startCleanup();
    console.log('[AircraftManager] Stale aircraft cleanup started');

    console.log('========================================');
    console.log('  All services started successfully');
    console.log('========================================');
  } catch (error) {
    console.error('Failed to start services:', error);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  udpReceiver.stop();
  wsServer.stop();
  aircraftManager.stopCleanup();
  await redisStore.disconnect();
  console.log('Goodbye!');
  process.exit(0);
});

start();
