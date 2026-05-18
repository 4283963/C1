class Aircraft {
  constructor(icao24) {
    this.icao24 = icao24;
    this.callsign = null;
    this.latitude = null;
    this.longitude = null;
    this.altitude = null;
    this.heading = null;
    this.speed = null;
    this.verticalRate = null;
    this.emitterCategory = null;
    this.trail = [];
    this.maxTrailLength = 100;
    this.lastUpdate = Date.now();

    this.evenFrame = null;
    this.oddFrame = null;
  }

  update(data) {
    if (data.callsign !== undefined) this.callsign = data.callsign;
    if (data.emitterCategory !== undefined) this.emitterCategory = data.emitterCategory;
    if (data.heading !== undefined && isFinite(data.heading)) {
      this.heading = ((data.heading % 360) + 360) % 360;
    }
    if (data.speed !== undefined && isFinite(data.speed)) {
      this.speed = Math.max(0, Math.min(1000, data.speed));
    }
    if (data.verticalRate !== undefined && isFinite(data.verticalRate)) {
      this.verticalRate = Math.max(-10000, Math.min(10000, data.verticalRate));
    }
    this.lastUpdate = data.lastUpdate || Date.now();
  }

  addPosition(frame, position) {
    if (frame && frame.altitude !== undefined && isFinite(frame.altitude)) {
      this.altitude = Math.max(0, Math.min(60000, frame.altitude));
    }
    if (position && isFinite(position.lat) && isFinite(position.lon)) {
      this.latitude = Math.max(-90, Math.min(90, position.lat));
      this.longitude = Math.max(-180, Math.min(180, position.lon));
    }
    this.lastUpdate = frame ? frame.time : Date.now();

    this.trail.push({
      lat: position.lat,
      lon: position.lon,
      alt: frame.altitude,
      time: frame.time
    });

    if (this.trail.length > this.maxTrailLength) {
      this.trail.shift();
    }
  }

  toJSON() {
    return {
      icao24: this.icao24,
      callsign: this.callsign,
      latitude: this.latitude,
      longitude: this.longitude,
      altitude: this.altitude,
      heading: this.heading,
      speed: this.speed,
      verticalRate: this.verticalRate,
      emitterCategory: this.emitterCategory,
      trail: this.trail,
      lastUpdate: this.lastUpdate
    };
  }

  toSimpleJSON() {
    return {
      icao24: this.icao24,
      callsign: this.callsign,
      lat: this.latitude,
      lon: this.longitude,
      alt: this.altitude,
      hdg: this.heading,
      spd: this.speed,
      vr: this.verticalRate,
      t: this.lastUpdate
    };
  }
}

export default Aircraft;
