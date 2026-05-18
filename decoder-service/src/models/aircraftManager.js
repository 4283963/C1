import Aircraft from './aircraft.js';
import { decodeCPR, decodeSingleFrame } from '../decoder/cprDecoder.js';

class AircraftManager {
  constructor(redisStore, config) {
    this.redisStore = redisStore;
    this.config = config;
    this.aircrafts = new Map();
    this.cleanupInterval = null;
    this.listeners = new Set();
  }

  getAircraft(icao24) {
    if (!this.aircrafts.has(icao24)) {
      this.aircrafts.set(icao24, new Aircraft(icao24));
    }
    return this.aircrafts.get(icao24);
  }

  updateAircraft(icao24, data) {
    const aircraft = this.getAircraft(icao24);
    aircraft.update(data);

    if (this.isValidPosition(aircraft)) {
      this.notifyListeners(aircraft);
    }
    this.persistToRedis(aircraft);
  }

  addPositionFrame(icao24, frame) {
    const aircraft = this.getAircraft(icao24);

    if (frame.isEven) {
      aircraft.evenFrame = frame;
    } else {
      aircraft.oddFrame = frame;
    }

    let position = null;
    let decoded = false;

    if (aircraft.evenFrame && aircraft.oddFrame) {
      const timeDiff = Math.abs(aircraft.evenFrame.time - aircraft.oddFrame.time);
      if (timeDiff < 10000) {
        try {
          const referenceLat = aircraft.latitude;
          const referenceLon = aircraft.longitude;
          position = decodeCPR(
            aircraft.evenFrame,
            aircraft.oddFrame,
            referenceLat,
            referenceLon
          );

          if (this.isValidPositionData(position)) {
            aircraft.addPosition(frame, position);
            decoded = true;
          }
        } catch (error) {
          console.debug(`[CPR] Global decode failed for ${icao24}: ${error.message}, trying single frame`);
        }
      }
    }

    if (!decoded) {
      try {
        const referenceLat = aircraft.latitude;
        const referenceLon = aircraft.longitude;
        position = decodeSingleFrame(frame, frame.isEven, referenceLat, referenceLon);

        if (this.isValidPositionData(position)) {
          aircraft.addPosition(frame, position);
          decoded = true;
        }
      } catch (error) {
        console.debug(`[CPR] Single frame decode failed for ${icao24}: ${error.message}`);
      }
    }

    if (decoded && this.isValidPosition(aircraft)) {
      this.notifyListeners(aircraft);
      this.persistToRedis(aircraft);
    }
  }

  isValidPositionData(position) {
    if (!position) return false;
    if (!isFinite(position.lat) || !isFinite(position.lon)) return false;
    if (position.lat < -90 || position.lat > 90) return false;
    if (position.lon < -180 || position.lon > 180) return false;
    return true;
  }

  isValidPosition(aircraft) {
    if (!aircraft) return false;
    if (aircraft.latitude === null || aircraft.longitude === null) return false;
    if (!isFinite(aircraft.latitude) || !isFinite(aircraft.longitude)) return false;
    if (aircraft.latitude < -90 || aircraft.latitude > 90) return false;
    if (aircraft.longitude < -180 || aircraft.longitude > 180) return false;
    return true;
  }

  sanitizeAircraftData(aircraft) {
    const data = aircraft.toSimpleJSON();

    Object.keys(data).forEach(key => {
      if (typeof data[key] === 'number' && !isFinite(data[key])) {
        data[key] = null;
      }
    });

    return data;
  }

  getAircraftCount() {
    return this.aircrafts.size;
  }

  getAllAircraft() {
    return Array.from(this.aircrafts.values());
  }

  getAllAircraftJSON() {
    return this.getAllAircraft()
      .filter(a => this.isValidPosition(a))
      .map(a => this.sanitizeAircraftData(a));
  }

  addListener(callback) {
    this.listeners.add(callback);
  }

  removeListener(callback) {
    this.listeners.delete(callback);
  }

  notifyListeners(aircraft) {
    if (!this.isValidPosition(aircraft)) return;

    const data = this.sanitizeAircraftData(aircraft);
    const jsonStr = JSON.stringify(data);

    try {
      JSON.parse(jsonStr);
    } catch (e) {
      console.error(`[AircraftManager] Invalid JSON for ${aircraft.icao24}:`, e.message);
      return;
    }

    for (const listener of this.listeners) {
      try {
        listener(data);
      } catch (error) {
        console.error('[Listener] Error:', error);
      }
    }
  }

  async persistToRedis(aircraft) {
    try {
      const key = `aircraft:${aircraft.icao24}`;
      const jsonData = aircraft.toJSON();

      Object.keys(jsonData).forEach(key => {
        if (typeof jsonData[key] === 'number' && !isFinite(jsonData[key])) {
          jsonData[key] = null;
        }
      });

      if (Array.isArray(jsonData.trail)) {
        jsonData.trail = jsonData.trail.filter(p =>
          isFinite(p.lat) && isFinite(p.lon) &&
          p.lat >= -90 && p.lat <= 90 &&
          p.lon >= -180 && p.lon <= 180
        );
      }

      const data = JSON.stringify(jsonData);
      JSON.parse(data);

      await this.redisStore.set(key, data, this.config.staleTimeout / 1000);
    } catch (error) {
      console.error('[Redis] Failed to persist aircraft:', error.message);
    }
  }

  async restoreFromRedis() {
    try {
      const keys = await this.redisStore.keys('aircraft:*');
      for (const key of keys) {
        try {
          const data = await this.redisStore.get(key);
          if (data) {
            const aircraftData = JSON.parse(data);
            if (aircraftData && aircraftData.icao24) {
              const aircraft = new Aircraft(aircraftData.icao24);
              Object.assign(aircraft, aircraftData);

              if (!this.isValidPosition(aircraft)) {
                aircraft.latitude = null;
                aircraft.longitude = null;
              }

              if (Array.isArray(aircraft.trail)) {
                aircraft.trail = aircraft.trail.filter(p =>
                  isFinite(p.lat) && isFinite(p.lon) &&
                  p.lat >= -90 && p.lat <= 90 &&
                  p.lon >= -180 && p.lon <= 180
                );
              }

              this.aircrafts.set(aircraft.icao24, aircraft);
            }
          }
        } catch (e) {
          console.error(`[Redis] Failed to restore ${key}:`, e.message);
        }
      }
    } catch (error) {
      console.error('[Redis] Failed to restore aircraft:', error.message);
    }
  }

  startCleanup() {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      const staleIds = [];

      for (const [icao24, aircraft] of this.aircrafts) {
        if (now - aircraft.lastUpdate > this.config.staleTimeout) {
          staleIds.push(icao24);
        }
      }

      for (const icao24 of staleIds) {
        this.aircrafts.delete(icao24);
        console.log(`[Cleanup] Removed stale aircraft: ${icao24}`);
      }
    }, this.config.cleanupInterval);
  }

  stopCleanup() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

export default AircraftManager;
