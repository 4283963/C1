const NB = 17;
const CPR_MAX = 1 << NB;

function NL(lat) {
  if (!isFinite(lat)) return 1;

  const latAbs = Math.abs(lat);
  if (latAbs >= 87.0) return 1;
  if (latAbs >= 84.0) return 2;
  if (latAbs >= 80.0) return 3;
  if (latAbs >= 76.0) return 4;
  if (latAbs >= 72.0) return 5;
  if (latAbs >= 68.0) return 6;
  if (latAbs >= 64.0) return 7;
  if (latAbs >= 60.0) return 8;
  if (latAbs >= 56.0) return 9;
  if (latAbs >= 52.0) return 10;
  if (latAbs >= 48.0) return 11;
  if (latAbs >= 44.0) return 12;
  if (latAbs >= 40.0) return 13;
  if (latAbs >= 36.0) return 14;
  if (latAbs >= 32.0) return 15;
  if (latAbs >= 28.0) return 16;
  if (latAbs >= 24.0) return 17;
  if (latAbs >= 20.0) return 18;
  if (latAbs >= 16.0) return 19;
  if (latAbs >= 12.0) return 20;
  if (latAbs >= 8.0) return 21;
  if (latAbs >= 4.0) return 22;
  return 23;
}

function modPositive(x, y) {
  if (!isFinite(x) || !isFinite(y) || y === 0) return 0;
  let result = x % y;
  if (result < 0) result += y;
  return result;
}

function wrapLongitude(lon) {
  if (!isFinite(lon)) return 0;
  let wrapped = ((lon + 180) % 360) - 180;
  if (wrapped === -180) wrapped = 180;
  return wrapped;
}

function wrapLatitude(lat) {
  if (!isFinite(lat)) return 0;
  if (lat > 90) return 90;
  if (lat < -90) return -90;
  return lat;
}

function isCPRValueValid(value) {
  return isFinite(value) && value >= 0 && value < 1;
}

export function decodeCPR(evenFrame, oddFrame, referenceLat, referenceLon) {
  if (!evenFrame || !oddFrame) {
    throw new Error('Both even and odd frames are required');
  }

  const evenLatCpr = evenFrame.latCpr;
  const evenLonCpr = evenFrame.lonCpr;
  const oddLatCpr = oddFrame.latCpr;
  const oddLonCpr = oddFrame.lonCpr;

  if (!isCPRValueValid(evenLatCpr) || !isCPRValueValid(evenLonCpr) ||
      !isCPRValueValid(oddLatCpr) || !isCPRValueValid(oddLonCpr)) {
    throw new Error('Invalid CPR coordinate values');
  }

  const dLatEven = 360.0 / 60.0;
  const dLatOdd = 360.0 / 59.0;

  const j = Math.floor(evenLatCpr * 59.0 - oddLatCpr * 60.0 + 0.5);

  let latEven = dLatEven * (modPositive(j, 60) + evenLatCpr);
  let latOdd = dLatOdd * (modPositive(j, 59) + oddLatCpr);

  if (latEven >= 270) latEven -= 360;
  if (latOdd >= 270) latOdd -= 360;
  if (latEven < -90) latEven += 360;
  if (latOdd < -90) latOdd += 360;

  let lat;
  if (referenceLat !== undefined && referenceLat !== null && isFinite(referenceLat)) {
    const dLatEvenRel = Math.abs(latEven - referenceLat);
    const dLatOddRel = Math.abs(latOdd - referenceLat);
    lat = dLatEvenRel < dLatOddRel ? latEven : latOdd;
  } else {
    lat = evenFrame.time > oddFrame.time ? latEven : latOdd;
  }

  lat = wrapLatitude(lat);

  const latestFrameIsEven = evenFrame.time > oddFrame.time;
  const nlLat = NL(lat);

  if (nlLat === 1) {
    const dLon = 360.0;
    const lonCpr = latestFrameIsEven ? evenLonCpr : oddLonCpr;
    const m = Math.floor(lonCpr * (nlLat - 1) - (latestFrameIsEven ? oddLonCpr : evenLonCpr) * nlLat + 0.5);
    let lon = dLon * (modPositive(m, 1) + lonCpr);
    lon = wrapLongitude(lon);
    return { lat, lon };
  }

  let lon;
  if (latestFrameIsEven) {
    const dLon = 360.0 / nlLat;
    const m = Math.floor(evenLonCpr * (nlLat - 1) - oddLonCpr * nlLat + 0.5);
    lon = dLon * (modPositive(m, nlLat) + evenLonCpr);
  } else {
    const nl = nlLat - 1;
    const dLon = 360.0 / Math.max(nl, 1);
    const m = Math.floor(evenLonCpr * nl - oddLonCpr * nlLat + 0.5);
    lon = dLon * (modPositive(m, Math.max(nl, 1)) + oddLonCpr);
  }

  if (referenceLon !== undefined && referenceLon !== null && isFinite(referenceLon)) {
    const lonCandidate = wrapLongitude(lon);
    const lonCandidate2 = wrapLongitude(lon + 360);
    const lonCandidate3 = wrapLongitude(lon - 360);

    const d1 = Math.abs(wrapLongitude(lonCandidate - referenceLon));
    const d2 = Math.abs(wrapLongitude(lonCandidate2 - referenceLon));
    const d3 = Math.abs(wrapLongitude(lonCandidate3 - referenceLon));

    const minD = Math.min(d1, d2, d3);
    if (minD === d2) lon = lonCandidate2;
    else if (minD === d3) lon = lonCandidate3;
    else lon = lonCandidate;
  }

  lon = wrapLongitude(lon);

  if (!isFinite(lat) || !isFinite(lon)) {
    throw new Error('Decoded position contains non-finite values');
  }

  return { lat, lon };
}

export function decodeSingleFrame(frame, isEven, referenceLat, referenceLon) {
  if (!frame) {
    throw new Error('Frame is required');
  }

  const latCpr = frame.latCpr;
  const lonCpr = frame.lonCpr;

  if (!isCPRValueValid(latCpr) || !isCPRValueValid(lonCpr)) {
    throw new Error('Invalid CPR coordinate values');
  }

  const dLat = isEven ? 360.0 / 60.0 : 360.0 / 59.0;

  let latZone = 0;
  if (referenceLat !== undefined && referenceLat !== null && isFinite(referenceLat)) {
    latZone = Math.floor(referenceLat / dLat);
  } else {
    latZone = Math.floor(45 / dLat);
  }

  let lat = latZone * dLat + latCpr * dLat;

  if (referenceLat !== undefined && referenceLat !== null && isFinite(referenceLat)) {
    while (lat - referenceLat > dLat / 2) lat -= dLat;
    while (lat - referenceLat < -dLat / 2) lat += dLat;
  }

  if (lat >= 270) lat -= 360;
  if (lat < -90) lat += 360;
  lat = wrapLatitude(lat);

  const nl = NL(lat);
  const nLon = isEven ? nl : Math.max(nl - 1, 1);
  const dLon = 360.0 / nLon;

  let lonZone = 0;
  if (referenceLon !== undefined && referenceLon !== null && isFinite(referenceLon)) {
    lonZone = Math.floor(referenceLon / dLon);
  } else {
    lonZone = Math.floor(90 / dLon);
  }

  let lon = lonZone * dLon + lonCpr * dLon;

  if (referenceLon !== undefined && referenceLon !== null && isFinite(referenceLon)) {
    const refLonWrapped = wrapLongitude(referenceLon);
    let lonCandidate = wrapLongitude(lon);
    let lonCandidate2 = wrapLongitude(lon + 360);
    let lonCandidate3 = wrapLongitude(lon - 360);

    const d1 = Math.abs(wrapLongitude(lonCandidate - refLonWrapped));
    const d2 = Math.abs(wrapLongitude(lonCandidate2 - refLonWrapped));
    const d3 = Math.abs(wrapLongitude(lonCandidate3 - refLonWrapped));

    const minD = Math.min(d1, d2, d3);
    if (minD === d2) lon = lonCandidate2;
    else if (minD === d3) lon = lonCandidate3;
    else lon = lonCandidate;
  }

  lon = wrapLongitude(lon);

  if (!isFinite(lat) || !isFinite(lon)) {
    throw new Error('Decoded position contains non-finite values');
  }

  return { lat, lon };
}
