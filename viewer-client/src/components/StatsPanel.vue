<template>
  <div class="stats-panel">
    <div class="panel-header">
      <h1>✈ ADS-B 追踪系统</h1>
      <div class="connection-status" :class="{ connected: isConnected }">
        <span class="status-dot"></span>
        {{ isConnected ? '已连接' : '未连接' }}
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-item">
        <span class="stat-value">{{ aircraftCount }}</span>
        <span class="stat-label">追踪飞机</span>
      </div>
      <div class="stat-item">
        <span class="stat-value">{{ messageCount.toLocaleString() }}</span>
        <span class="stat-label">接收消息</span>
      </div>
    </div>

    <div class="aircraft-list">
      <h3>飞机列表</h3>
      <div class="list-container">
        <div
          v-for="aircraft in sortedAircrafts"
          :key="aircraft.icao24"
          class="aircraft-item"
        >
          <div class="aircraft-header">
            <span class="callsign">{{ aircraft.callsign || aircraft.icao24 }}</span>
            <span
              class="altitude-indicator"
              :style="{ backgroundColor: getAltitudeColor(aircraft.alt) }"
            ></span>
          </div>
          <div class="aircraft-details">
            <div class="detail-item">
              <span class="detail-icon">📍</span>
              <span>{{ formatLatLon(aircraft.lat, aircraft.lon) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-icon">📏</span>
              <span>{{ formatAltitude(aircraft.alt) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-icon">🧭</span>
              <span>{{ formatHeading(aircraft.hdg) }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-icon">⚡</span>
              <span>{{ formatSpeed(aircraft.spd) }}</span>
            </div>
          </div>
        </div>
        <div v-if="aircraftCount === 0" class="no-data">
          等待飞机数据...
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { altitudeToHexColor } from '../utils/colorUtils.js';

const props = defineProps({
  aircrafts: {
    type: Map,
    default: () => new Map()
  },
  isConnected: {
    type: Boolean,
    default: false
  },
  messageCount: {
    type: Number,
    default: 0
  }
});

const aircraftCount = computed(() => props.aircrafts.size);

const sortedAircrafts = computed(() => {
  return Array.from(props.aircrafts.values())
    .filter(ac => ac.lat !== null && ac.lon !== null)
    .sort((a, b) => (b.alt || 0) - (a.alt || 0));
});

function getAltitudeColor(alt) {
  return altitudeToHexColor(alt || 0);
}

function formatLatLon(lat, lon) {
  if (lat === null || lon === null) return 'N/A';
  return `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`;
}

function formatAltitude(alt) {
  if (alt === null || alt === undefined) return 'N/A';
  return `${alt.toLocaleString()} ft`;
}

function formatHeading(hdg) {
  if (hdg === null || hdg === undefined) return 'N/A';
  return `${Math.round(hdg)}°`;
}

function formatSpeed(spd) {
  if (spd === null || spd === undefined) return 'N/A';
  return `${spd} kt`;
}
</script>

<style scoped>
.stats-panel {
  position: absolute;
  top: 20px;
  left: 20px;
  width: 320px;
  max-height: calc(100vh - 40px);
  background: rgba(10, 15, 30, 0.9);
  border: 1px solid rgba(100, 150, 255, 0.3);
  border-radius: 12px;
  padding: 16px;
  color: white;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  backdrop-filter: blur(10px);
  overflow-y: auto;
  z-index: 100;
}

.stats-panel::-webkit-scrollbar {
  width: 6px;
}

.stats-panel::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}

.stats-panel::-webkit-scrollbar-thumb {
  background: rgba(100, 150, 255, 0.5);
  border-radius: 3px;
}

.panel-header {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(100, 150, 255, 0.3);
}

.panel-header h1 {
  font-size: 18px;
  margin: 0 0 8px 0;
  background: linear-gradient(135deg, #64b5f6, #42a5f5);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #ff6b6b;
}

.connection-status.connected {
  color: #51cf66;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff6b6b;
  animation: pulse 2s infinite;
}

.connection-status.connected .status-dot {
  background: #51cf66;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.stats-row {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.stat-item {
  flex: 1;
  text-align: center;
  padding: 12px;
  background: rgba(100, 150, 255, 0.1);
  border-radius: 8px;
}

.stat-value {
  display: block;
  font-size: 24px;
  font-weight: bold;
  color: #64b5f6;
}

.stat-label {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.6);
}

.aircraft-list h3 {
  font-size: 14px;
  margin: 0 0 12px 0;
  color: rgba(255, 255, 255, 0.8);
}

.list-container {
  max-height: 400px;
  overflow-y: auto;
}

.aircraft-item {
  background: rgba(100, 150, 255, 0.08);
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
  border-left: 3px solid transparent;
  transition: all 0.2s;
}

.aircraft-item:hover {
  background: rgba(100, 150, 255, 0.15);
  transform: translateX(2px);
}

.aircraft-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.callsign {
  font-weight: 600;
  font-size: 14px;
  color: #fff;
}

.altitude-indicator {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  box-shadow: 0 0 8px currentColor;
}

.aircraft-details {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.7);
}

.detail-icon {
  font-size: 12px;
}

.no-data {
  text-align: center;
  padding: 30px;
  color: rgba(255, 255, 255, 0.4);
  font-size: 13px;
}
</style>
