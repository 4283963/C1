import { ref, onUnmounted, onMounted } from 'vue';

export function useWebSocket(url) {
  const ws = ref(null);
  const isConnected = ref(false);
  const aircrafts = ref(new Map());
  const messageCount = ref(0);
  const error = ref(null);

  let reconnectTimer = null;
  let reconnectAttempts = 0;
  const maxReconnectAttempts = 10;

  function connect() {
    try {
      ws.value = new WebSocket(url);

      ws.value.onopen = () => {
        console.log('[WebSocket] Connected');
        isConnected.value = true;
        error.value = null;
        reconnectAttempts = 0;
      };

      ws.value.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          messageCount.value++;

          if (msg.type === 'init') {
            aircrafts.value = new Map(
              msg.data.map(ac => [ac.icao24, ac])
            );
          } else if (msg.type === 'update') {
            aircrafts.value.set(msg.data.icao24, msg.data);
          }
        } catch (e) {
          console.error('[WebSocket] Parse error:', e);
        }
      };

      ws.value.onerror = (e) => {
        console.error('[WebSocket] Error:', e);
        error.value = 'WebSocket connection error';
      };

      ws.value.onclose = () => {
        console.log('[WebSocket] Disconnected');
        isConnected.value = false;
        scheduleReconnect();
      };
    } catch (e) {
      console.error('[WebSocket] Connection failed:', e);
      error.value = e.message;
      scheduleReconnect();
    }
  }

  function scheduleReconnect() {
    if (reconnectAttempts >= maxReconnectAttempts) {
      console.error('[WebSocket] Max reconnect attempts reached');
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
    reconnectAttempts++;

    console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${reconnectAttempts})`);

    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }

    reconnectTimer = setTimeout(() => {
      connect();
    }, delay);
  }

  function disconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    if (ws.value) {
      ws.value.close();
      ws.value = null;
    }

    isConnected.value = false;
  }

  onMounted(() => {
    connect();
  });

  onUnmounted(() => {
    disconnect();
  });

  return {
    ws,
    isConnected,
    aircrafts,
    messageCount,
    error,
    connect,
    disconnect
  };
}
