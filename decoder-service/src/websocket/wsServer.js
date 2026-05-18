import { WebSocketServer } from 'ws';

class WSServer {
  constructor(config, aircraftManager) {
    this.config = config;
    this.aircraftManager = aircraftManager;
    this.server = null;
    this.clients = new Set();
  }

  start() {
    this.server = new WebSocketServer({ port: this.config.port });

    this.server.on('connection', (ws) => {
      console.log(`[WebSocket] New client connected. Total: ${this.clients.size + 1}`);
      this.clients.add(ws);

      this.sendInitialState(ws);

      this.aircraftManager.addListener((data) => {
        this.safeSend(ws, { type: 'update', data });
      });

      ws.on('message', (message) => {
        try {
          const msg = JSON.parse(message.toString());
          this.handleMessage(ws, msg);
        } catch (error) {
          console.error('[WebSocket] Invalid message:', error);
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        console.log(`[WebSocket] Client disconnected. Total: ${this.clients.size}`);
      });

      ws.on('error', (error) => {
        console.error('[WebSocket] Client error:', error);
        this.clients.delete(ws);
      });
    });

    this.server.on('error', (error) => {
      console.error('[WebSocket] Server error:', error);
    });
  }

  handleMessage(ws, msg) {
    switch (msg.type) {
      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', time: Date.now() }));
        break;
      case 'getAll':
        this.sendInitialState(ws);
        break;
      default:
        console.log('[WebSocket] Unknown message type:', msg.type);
    }
  }

  safeSend(ws, message) {
    try {
      if (ws.readyState !== ws.OPEN) return;

      const jsonStr = JSON.stringify(message);
      JSON.parse(jsonStr);

      ws.send(jsonStr);
    } catch (error) {
      console.error('[WebSocket] Failed to send message:', error.message);
    }
  }

  sendInitialState(ws) {
    try {
      const allAircraft = this.aircraftManager.getAllAircraftJSON();
      this.safeSend(ws, {
        type: 'init',
        data: allAircraft
      });
    } catch (error) {
      console.error('[WebSocket] Failed to send initial state:', error.message);
    }
  }

  broadcast(message) {
    try {
      const jsonStr = JSON.stringify(message);
      JSON.parse(jsonStr);

      for (const client of this.clients) {
        if (client.readyState === client.OPEN) {
          try {
            client.send(jsonStr);
          } catch (e) {
            console.debug('[WebSocket] Failed to send to client:', e.message);
          }
        }
      }
    } catch (error) {
      console.error('[WebSocket] Failed to broadcast:', error.message);
    }
  }

  stop() {
    if (this.server) {
      for (const client of this.clients) {
        client.close();
      }
      this.clients.clear();
      this.server.close();
      this.server = null;
    }
  }
}

export default WSServer;
