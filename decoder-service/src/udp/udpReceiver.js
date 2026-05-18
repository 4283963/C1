import dgram from 'dgram';

class UDPReceiver {
  constructor(config, decoder) {
    this.config = config;
    this.decoder = decoder;
    this.socket = null;
    this.messageCount = 0;
  }

  start() {
    this.socket = dgram.createSocket('udp4');

    this.socket.on('message', (msg, rinfo) => {
      this.messageCount++;
      if (this.messageCount % 100 === 0) {
        console.log(`[UDP] Received ${this.messageCount} messages`);
      }
      this.decoder.decode(msg, rinfo);
    });

    this.socket.on('error', (error) => {
      console.error('[UDP] Socket error:', error);
    });

    this.socket.bind(this.config.port, this.config.host);
  }

  stop() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}

export default UDPReceiver;
