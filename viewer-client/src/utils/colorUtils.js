export function altitudeToColor(altitude) {
  const minAlt = 0;
  const maxAlt = 45000;

  const normalized = Math.max(0, Math.min(1, (altitude - minAlt) / (maxAlt - minAlt)));

  let r, g, b;

  if (normalized < 0.2) {
    const t = normalized / 0.2;
    r = Math.round(0 + t * 0);
    g = Math.round(100 + t * 155);
    b = Math.round(255);
  } else if (normalized < 0.4) {
    const t = (normalized - 0.2) / 0.2;
    r = Math.round(0 + t * 0);
    g = Math.round(255 - t * 55);
    b = Math.round(255 - t * 155);
  } else if (normalized < 0.6) {
    const t = (normalized - 0.4) / 0.2;
    r = Math.round(0 + t * 255);
    g = Math.round(200 - t * 100);
    b = Math.round(100 - t * 100);
  } else if (normalized < 0.8) {
    const t = (normalized - 0.6) / 0.2;
    r = 255;
    g = Math.round(100 - t * 100);
    b = 0;
  } else {
    const t = (normalized - 0.8) / 0.2;
    r = 255;
    g = Math.round(0 + t * 255);
    b = Math.round(0 + t * 255);
  }

  return { r: r / 255, g: g / 255, b: b / 255 };
}

export function altitudeToHexColor(altitude) {
  const color = altitudeToColor(altitude);
  const r = Math.round(color.r * 255).toString(16).padStart(2, '0');
  const g = Math.round(color.g * 255).toString(16).padStart(2, '0');
  const b = Math.round(color.b * 255).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

export function getAltitudeColorStops() {
  return [
    { alt: 0, color: '#0064FF', label: '0 ft' },
    { alt: 9000, color: '#00FFFF', label: '9,000 ft' },
    { alt: 18000, color: '#00C864', label: '18,000 ft' },
    { alt: 27000, color: '#FF6400', label: '27,000 ft' },
    { alt: 36000, color: '#FF0000', label: '36,000 ft' },
    { alt: 45000, color: '#FFFFFF', label: '45,000 ft' }
  ];
}
