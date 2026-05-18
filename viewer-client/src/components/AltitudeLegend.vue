<template>
  <div class="altitude-legend">
    <h4>高度色标</h4>
    <div class="legend-bar">
      <div class="gradient"></div>
      <div class="labels">
        <span v-for="stop in colorStops" :key="stop.alt" class="label">
          <span class="dot" :style="{ backgroundColor: stop.color }"></span>
          {{ stop.label }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { getAltitudeColorStops } from '../utils/colorUtils.js';

const colorStops = getAltitudeColorStops();
</script>

<style scoped>
.altitude-legend {
  position: absolute;
  bottom: 20px;
  right: 20px;
  background: rgba(10, 15, 30, 0.9);
  border: 1px solid rgba(100, 150, 255, 0.3);
  border-radius: 12px;
  padding: 16px;
  color: white;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  backdrop-filter: blur(10px);
  z-index: 100;
}

.altitude-legend h4 {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.8);
}

.legend-bar {
  width: 200px;
}

.gradient {
  height: 12px;
  border-radius: 6px;
  background: linear-gradient(
    to right,
    #0064FF 0%,
    #00FFFF 20%,
    #00C864 40%,
    #FF6400 60%,
    #FF0000 80%,
    #FFFFFF 100%
  );
  margin-bottom: 8px;
}

.labels {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: rgba(255, 255, 255, 0.7);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
</style>
