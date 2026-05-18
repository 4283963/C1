import { ref, shallowRef } from 'vue';
import { deadReckonPosition, interpolatePosition } from '../utils/geoUtils.js';

const DEAD_RECKONING_THRESHOLD = 3000;
const MAX_DEAD_RECKONING_TIME = 30000;
const INTERPOLATION_DURATION = 1000;
const MAX_PREDICTION_AGE = 60000;

export function useDeadReckoning() {
  const aircraftStates = shallowRef(new Map());
  const predictedAircrafts = shallowRef(new Map());
  const isPredicting = ref(false);
  let lastUpdateTime = Date.now();
  let rafId = null;

  function updateAircraftState(icao24, data) {
    if (!data || data.lat === null || data.lon === null) return;

    const now = Date.now();
    const existingState = aircraftStates.value.get(icao24);

    const newState = {
      icao24,
      lat: data.lat,
      lon: data.lon,
      alt: data.alt || 0,
      hdg: data.hdg || 0,
      spd: data.spd || 0,
      vr: data.vr || 0,
      callsign: data.callsign,
      lastReceivedTime: now,
      lastServerTime: data.t || now
    };

    if (existingState) {
      newState.interpolating = true;
      newState.interpolationStart = now;
      newState.interpolationEnd = now + INTERPOLATION_DURATION;
      newState.fromLat = existingState.displayLat ?? existingState.lat;
      newState.fromLon = existingState.displayLon ?? existingState.lon;
      newState.fromAlt = existingState.displayAlt ?? existingState.alt;
      newState.toLat = data.lat;
      newState.toLon = data.lon;
      newState.toAlt = data.alt || 0;
    }

    newState.displayLat = data.lat;
    newState.displayLon = data.lon;
    newState.displayAlt = data.alt || 0;
    newState.isPredicted = false;

    aircraftStates.value.set(icao24, newState);
    updatePredictedAircraft(icao24, newState);
  }

  function updatePredictedAircraft(icao24, state) {
    predictedAircrafts.value.set(icao24, {
      icao24: state.icao24,
      callsign: state.callsign,
      lat: state.displayLat,
      lon: state.displayLon,
      alt: state.displayAlt,
      hdg: state.hdg,
      spd: state.spd,
      vr: state.vr,
      t: state.lastReceivedTime,
      isPredicted: state.isPredicted || false
    });
  }

  function updateDisplayPositions() {
    const now = Date.now();
    let hasPredictions = false;

    for (const [icao24, state] of aircraftStates.value) {
      const timeSinceLastUpdate = now - state.lastReceivedTime;

      if (state.interpolating && state.interpolationEnd > now) {
        const interpolationProgress = (now - state.interpolationStart) / INTERPOLATION_DURATION;
        const smoothAlpha = easeInOutCubic(interpolationProgress);

        const interpolated = interpolatePosition(
          state.fromLat, state.fromLon, state.fromAlt,
          state.toLat, state.toLon, state.toAlt,
          smoothAlpha
        );

        state.displayLat = interpolated.lat;
        state.displayLon = interpolated.lon;
        state.displayAlt = interpolated.alt;
        state.isPredicted = false;
      } else {
        state.interpolating = false;

        if (timeSinceLastUpdate > DEAD_RECKONING_THRESHOLD) {
          const predictionTime = Math.min(timeSinceLastUpdate, MAX_DEAD_RECKONING_TIME) / 1000;

          if (timeSinceLastUpdate < MAX_PREDICTION_AGE) {
            const predicted = deadReckonPosition(
              state.lat, state.lon, state.alt,
              state.spd, state.hdg, state.vr,
              predictionTime
            );

            state.displayLat = predicted.lat;
            state.displayLon = predicted.lon;
            state.displayAlt = predicted.alt;
            state.isPredicted = true;
            hasPredictions = true;
          }
        } else {
          state.displayLat = state.lat;
          state.displayLon = state.lon;
          state.displayAlt = state.alt;
          state.isPredicted = false;
        }
      }

      updatePredictedAircraft(icao24, state);
    }

    removeStaleAircraft(now);

    isPredicting.value = hasPredictions;
    lastUpdateTime = now;
  }

  function removeStaleAircraft(now) {
    for (const [icao24, state] of aircraftStates.value) {
      if (now - state.lastReceivedTime > MAX_PREDICTION_AGE) {
        aircraftStates.value.delete(icao24);
        predictedAircrafts.value.delete(icao24);
      }
    }
  }

  function syncWithProps(aircraftsMap) {
    const existingIcaos = new Set(aircraftStates.value.keys());
    const propsIcaos = new Set(aircraftsMap.keys());

    for (const [icao24, data] of aircraftsMap) {
      updateAircraftState(icao24, data);
    }

    for (const icao24 of existingIcaos) {
      if (!propsIcaos.has(icao24)) {
        const state = aircraftStates.value.get(icao24);
        if (state) {
          state.isPredicted = true;
        }
      }
    }
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function start() {
    function loop() {
      updateDisplayPositions();
      rafId = requestAnimationFrame(loop);
    }
    loop();
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function getPredictedAircraft(icao24) {
    return predictedAircrafts.value.get(icao24);
  }

  function getAllPredictedAircraft() {
    return predictedAircrafts.value;
  }

  function isAircraftPredicted(icao24) {
    const state = aircraftStates.value.get(icao24);
    return state ? state.isPredicted : false;
  }

  function clearAll() {
    aircraftStates.value.clear();
    predictedAircrafts.value.clear();
  }

  return {
    aircraftStates,
    predictedAircrafts,
    isPredicting,
    start,
    stop,
    syncWithProps,
    getPredictedAircraft,
    getAllPredictedAircraft,
    isAircraftPredicted,
    clearAll
  };
}
