import Redis from 'ioredis';

class RedisStore {
  constructor(config) {
    this.config = config;
    this.client = null;
  }

  async connect() {
    this.client = new Redis({
      host: this.config.host,
      port: this.config.port,
      keyPrefix: this.config.keyPrefix,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      maxRetriesPerRequest: 3
    });

    return new Promise((resolve, reject) => {
      this.client.on('ready', resolve);
      this.client.on('error', reject);
    });
  }

  async disconnect() {
    if (this.client) {
      await this.client.quit();
      this.client = null;
    }
  }

  async set(key, value, ttl) {
    if (ttl) {
      return this.client.set(key, value, 'EX', ttl);
    }
    return this.client.set(key, value);
  }

  async get(key) {
    return this.client.get(key);
  }

  async del(key) {
    return this.client.del(key);
  }

  async keys(pattern) {
    return this.client.keys(pattern);
  }

  async hset(key, field, value) {
    return this.client.hset(key, field, value);
  }

  async hget(key, field) {
    return this.client.hget(key, field);
  }

  async hgetall(key) {
    return this.client.hgetall(key);
  }

  getClient() {
    return this.client;
  }
}

export default RedisStore;
