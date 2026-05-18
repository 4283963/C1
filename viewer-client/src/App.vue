<template>
  <div class="app-container">
    <GlobeScene :aircrafts="aircrafts" :is-connected="isConnected" />
    <StatsPanel :aircrafts="aircrafts" :is-connected="isConnected" :message-count="messageCount" />
    <AltitudeLegend />
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useWebSocket } from './composables/useWebSocket.js';
import GlobeScene from './components/GlobeScene.vue';
import StatsPanel from './components/StatsPanel.vue';
import AltitudeLegend from './components/AltitudeLegend.vue';

const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:30002';

const { isConnected, aircrafts, messageCount, error } = useWebSocket(wsUrl);

const aircraftList = computed(() => Array.from(aircrafts.value.values()));
</script>

<style scoped>
.app-container {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}
</style>
