import { verifyCRC24 } from './crc.js';
import { decodeCPR } from './cprDecoder.js';

const DOWNLINK_FORMAT = {
  DF17: 17
};

const TYPE_CODE = {
  IDENTIFICATION: 1,
  SURFACE_POSITION: 5,
  AIRBORNE_POSITION: 9,
  VELOCITY: 19
};

class ADSBDecoder {
  constructor(aircraftManager) {
    this.aircraftManager = aircraftManager;
  }

  decode(data, rinfo) {
    try {
      if (data.length < 14) {
        return;
      }

      if (!verifyCRC24(data)) {
        return;
      }

      const df = (data[0] >> 3) & 0x1F;
      if (df !== DOWNLINK_FORMAT.DF17) {
        return;
      }

      const icao24 = this.extractICAO24(data);
      const tc = (data[4] >> 3) & 0x1F;

      switch (tc) {
        case TYPE_CODE.IDENTIFICATION:
          this.decodeIdentification(icao24, data);
          break;
        case TYPE_CODE.AIRBORNE_POSITION:
          this.decodeAirbornePosition(icao24, data);
          break;
        case TYPE_CODE.VELOCITY:
          this.decodeVelocity(icao24, data);
          break;
      }
    } catch (error) {
      console.error('[Decoder] Error decoding message:', error);
    }
  }

  extractICAO24(data) {
    return Buffer.from(data.slice(1, 4)).toString('hex').toUpperCase();
  }

  decodeIdentification(icao24, data) {
    const emitterCategory = data[4] & 0x07;
    const callsignChars = [];

    for (let i = 0; i < 8; i++) {
      let charCode;
      if (i % 2 === 0) {
        charCode = ((data[5 + i / 2] >> 2) & 0x3F);
      } else {
        charCode = (((data[4 + (i + 1) / 2] << 4) & 0x30) | ((data[5 + (i + 1) / 2] >> 4) & 0x0F));
      }
      callsignChars.push(this.adsbCharToAscii(charCode));
    }

    const callsign = callsignChars.join('').trim();

    this.aircraftManager.updateAircraft(icao24, {
      callsign,
      emitterCategory,
      lastUpdate: Date.now()
    });
  }

  adsbCharToAscii(code) {
    if (code === 0x20) return ' ';
    if (code >= 1 && code <= 26) return String.fromCharCode(code + 64);
    if (code >= 48 && code <= 57) return String.fromCharCode(code + 48 - 48);
    return ' ';
  }

  decodeAirbornePosition(icao24, data) {
    const altEncoded = ((data[5] << 4) | ((data[6] >> 4) & 0x0F)) & 0x1FFF;
    const altitude = altEncoded * 25;

    const surveillanceStatus = (data[6] >> 5) & 0x03;
    const singleAntenna = (data[6] >> 4) & 0x01;
    const tFlag = (data[6] >> 3) & 0x01;
    const fFlag = (data[6] >> 2) & 0x01;

    const latCpr = ((data[6] & 0x03) << 15) | (data[7] << 7) | ((data[8] >> 1) & 0x7F);
    const lonCpr = ((data[8] & 0x01) << 16) | (data[9] << 8) | data[10];

    const latCprNorm = latCpr / 131072.0;
    const lonCprNorm = lonCpr / 131072.0;

    const frame = {
      latCpr: latCprNorm,
      lonCpr: lonCprNorm,
      altitude,
      isEven: fFlag === 0,
      time: Date.now()
    };

    this.aircraftManager.addPositionFrame(icao24, frame);
  }

  decodeVelocity(icao24, data) {
    const subtype = data[4] & 0x07;

    if (subtype === 1 || subtype === 2) {
      const ewSign = (data[5] >> 7) & 0x01;
      const ewVel = ((data[5] & 0x7F) << 3) | ((data[6] >> 5) & 0x07);
      const nsSign = (data[6] >> 4) & 0x01;
      const nsVel = ((data[6] & 0x0F) << 6) | ((data[7] >> 2) & 0x3F);

      const vrSign = (data[8] >> 7) & 0x01;
      const vrSrc = (data[8] >> 6) & 0x01;
      const verticalRate = ((data[8] & 0x3F) << 4) | ((data[9] >> 4) & 0x0F);

      const ew = ewSign === 0 ? ewVel - 1 : -(ewVel - 1);
      const ns = nsSign === 0 ? nsVel - 1 : -(nsVel - 1);
      const vr = vrSign === 0 ? (verticalRate - 1) * 64 : -(verticalRate - 1) * 64;

      const speed = Math.sqrt(ew * ew + ns * ns);
      const heading = (Math.atan2(ew, ns) * 180 / Math.PI + 360) % 360;

      this.aircraftManager.updateAircraft(icao24, {
        speed: Math.round(speed),
        heading: Math.round(heading * 10) / 10,
        verticalRate: vr,
        lastUpdate: Date.now()
      });
    }
  }
}

export default ADSBDecoder;
