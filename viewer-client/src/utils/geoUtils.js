const EARTH_RADIUS = 6371;
const EARTH_RADIUS_FEET = 20925524.9;
const KNOTS_TO_FEET_PER_SECOND = 1.68781;

export function deadReckonPosition(lat, lon, altitude, speedKnots, headingDeg, verticalRateFpm, deltaTimeSeconds) {
  if (!isFinite(lat) || !isFinite(lon) || !isFinite(speedKnots) || !isFinite(headingDeg)) {
    return { lat, lon, alt: altitude };
  }

  const speedFps = speedKnots * KNOTS_TO_FEET_PER_SECOND;
  const distanceFeet = speedFps * deltaTimeSeconds;
  const distanceRadians = distanceFeet / EARTH_RADIUS_FEET;

  const headingRad = headingDeg * Math.PI / 180;
  const latRad = lat * Math.PI / 180;
  const lonRad = lon * Math.PI / 180;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinDist = Math.sin(distanceRadians);
  const cosDist = Math.cos(distanceRadians);
  const sinHeading = Math.sin(headingRad);
  const cosHeading = Math.cos(headingRad);

  const newSinLat = sinLat * cosDist + cosLat * sinDist * cosHeading;
  const newLatRad = Math.asin(Math.max(-1, Math.min(1, newSinLat)));

  const y = sinHeading * sinDist * cosLat;
  const x = cosDist - sinLat * newSinLat;
  let newLonRad = lonRad + Math.atan2(y, x);

  const newLat = newLatRad * 180 / Math.PI;
  let newLon = newLonRad * 180 / Math.PI;

  if (newLon > 180) newLon -= 360;
  if (newLon < -180) newLon += 360;

  let newAlt = altitude;
  if (isFinite(verticalRateFpm) && isFinite(deltaTimeSeconds)) {
    newAlt = altitude + (verticalRateFpm * deltaTimeSeconds / 60);
    newAlt = Math.max(0, Math.min(60000, newAlt));
  }

  return {
    lat: newLat,
    lon: newLon,
    alt: newAlt
  };
}

export function interpolatePosition(fromLat, fromLon, fromAlt, toLat, toLon, toAlt, alpha) {
  const clampedAlpha = Math.max(0, Math.min(1, alpha));

  let deltaLon = toLon - fromLon;
  if (deltaLon > 180) deltaLon -= 360;
  if (deltaLon < -180) deltaLon += 360;

  return {
    lat: fromLat + (toLat - fromLat) * clampedAlpha,
    lon: fromLon + deltaLon * clampedAlpha,
    alt: fromAlt + (toAlt - fromAlt) * clampedAlpha
  };
}

export function latLonToVector3(lat, lon, altitude = 0) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  const radius = EARTH_RADIUS + (altitude * 0.0003048);

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return { x, y, z };
}

export function latLonToXYZ(lat, lon, radius = 1) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return { x, y, z };
}

export function getRotationFromHeading(heading, lat, lon) {
  const pitch = 0;
  const roll = 0;
  const yaw = (heading * Math.PI / 180) - Math.PI / 2;

  const latRad = lat * Math.PI / 180;
  const lonRad = lon * Math.PI / 180;

  const cosLat = Math.cos(latRad);
  const sinLat = Math.sin(latRad);
  const cosLon = Math.cos(lonRad);
  const sinLon = Math.sin(lonRad);

  const rotY = Math.atan2(sinLon, cosLon) - Math.PI / 2;
  const rotZ = Math.asin(sinLat);

  return {
    x: roll,
    y: rotY + yaw,
    z: -rotZ + pitch
  };
}

export function formatAltitude(altitude) {
  if (altitude === null || altitude === undefined) return 'N/A';
  return `${altitude.toLocaleString()} ft`;
}

export function formatSpeed(speed) {
  if (speed === null || speed === undefined) return 'N/A';
  return `${speed} kt`;
}

export function formatHeading(heading) {
  if (heading === null || heading === undefined) return 'N/A';
  return `${Math.round(heading)}°`;
}

export function formatVerticalRate(vr) {
  if (vr === null || vr === undefined) return 'N/A';
  const sign = vr > 0 ? '+' : '';
  return `${sign}${vr} ft/min`;
}
