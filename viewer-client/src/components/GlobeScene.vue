<template>
  <div ref="containerRef" class="globe-container">
    <div v-if="isPredicting" class="prediction-indicator">
      <span class="pulse"></span>
      航迹预测中
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, shallowRef } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { latLonToXYZ, getRotationFromHeading } from '../utils/geoUtils.js';
import { altitudeToColor } from '../utils/colorUtils.js';
import { useDeadReckoning } from '../composables/useDeadReckoning.js';

const props = defineProps({
  aircrafts: {
    type: Map,
    default: () => new Map()
  },
  isConnected: {
    type: Boolean,
    default: false
  }
});

const containerRef = ref(null);
const scene = shallowRef(null);
const camera = shallowRef(null);
const renderer = shallowRef(null);
const controls = shallowRef(null);
const animationId = ref(null);
const aircraftMeshes = shallowRef(new Map());
const trailMeshes = shallowRef(new Map());
const earthGroup = shallowRef(null);
const aircraftsGroup = shallowRef(null);

const {
  predictedAircrafts,
  isPredicting,
  start: startDR,
  stop: stopDR,
  syncWithProps,
  isAircraftPredicted
} = useDeadReckoning();

const EARTH_RADIUS = 5;

function initScene() {
  const container = containerRef.value;
  if (!container) return;

  scene.value = new THREE.Scene();
  scene.value.background = new THREE.Color(0x000011);

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.value = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.value.position.set(0, 0, 15);

  renderer.value = new THREE.WebGLRenderer({ antialias: true });
  renderer.value.setSize(width, height);
  renderer.value.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.value.domElement);

  controls.value = new OrbitControls(camera.value, renderer.value.domElement);
  controls.value.enableDamping = true;
  controls.value.dampingFactor = 0.05;
  controls.value.minDistance = 6;
  controls.value.maxDistance = 50;
  controls.value.rotateSpeed = 0.5;

  const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
  scene.value.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
  directionalLight.position.set(10, 5, 10);
  scene.value.add(directionalLight);

  earthGroup.value = new THREE.Group();
  scene.value.add(earthGroup.value);

  aircraftsGroup.value = new THREE.Group();
  scene.value.add(aircraftsGroup.value);

  createEarth();
  createStars();

  startDR();

  animate();
}

function createEarth() {
  const geometry = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64);
  const material = new THREE.MeshPhongMaterial({
    color: 0x1a5fb4,
    emissive: 0x0a2a5e,
    emissiveIntensity: 0.3,
    shininess: 10
  });

  const earth = new THREE.Mesh(geometry, material);
  earthGroup.value.add(earth);

  const wireGeometry = new THREE.SphereGeometry(EARTH_RADIUS + 0.01, 24, 24);
  const wireMaterial = new THREE.MeshBasicMaterial({
    color: 0x336699,
    wireframe: true,
    transparent: true,
    opacity: 0.3
  });
  const wireframe = new THREE.Mesh(wireGeometry, wireMaterial);
  earthGroup.value.add(wireframe);

  createGridLines();
}

function createGridLines() {
  const lineMaterial = new THREE.LineBasicMaterial({
    color: 0x336699,
    transparent: true,
    opacity: 0.3
  });

  for (let lat = -60; lat <= 60; lat += 30) {
    const points = [];
    for (let lon = 0; lon <= 360; lon += 5) {
      const pos = latLonToXYZ(lat, lon, EARTH_RADIUS + 0.02);
      points.push(new THREE.Vector3(pos.x, pos.y, pos.z));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, lineMaterial);
    earthGroup.value.add(line);
  }

  for (let lon = 0; lon < 360; lon += 30) {
    const points = [];
    for (let lat = -90; lat <= 90; lat += 5) {
      const pos = latLonToXYZ(lat, lon, EARTH_RADIUS + 0.02);
      points.push(new THREE.Vector3(pos.x, pos.y, pos.z));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, lineMaterial);
    earthGroup.value.add(line);
  }
}

function createStars() {
  const starsGeometry = new THREE.BufferGeometry();
  const starCount = 2000;
  const positions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount * 3; i += 3) {
    const radius = 100 + Math.random() * 100;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i + 2] = radius * Math.cos(phi);
  }

  starsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const starsMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.5,
    sizeAttenuation: true
  });

  const stars = new THREE.Points(starsGeometry, starsMaterial);
  scene.value.add(stars);
}

function createAircraftMesh(icao24) {
  const group = new THREE.Group();

  const bodyGeometry = new THREE.ConeGeometry(0.08, 0.4, 4);
  const bodyMaterial = new THREE.MeshPhongMaterial({
    color: 0xff0000,
    emissive: 0x330000,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 1
  });
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wingGeometry = new THREE.BoxGeometry(0.3, 0.02, 0.06);
  const wingMaterial = new THREE.MeshPhongMaterial({
    color: 0xcccccc,
    transparent: true,
    opacity: 1
  });
  const wings = new THREE.Mesh(wingGeometry, wingMaterial);
  wings.position.z = -0.05;
  group.add(wings);

  const tailGeometry = new THREE.BoxGeometry(0.1, 0.08, 0.02);
  const tail = new THREE.Mesh(tailGeometry, wingMaterial);
  tail.position.z = -0.2;
  tail.position.y = 0.04;
  group.add(tail);

  aircraftMeshes.value.set(icao24, group);
  aircraftsGroup.value.add(group);

  return group;
}

function updateAircraftMesh(icao24, data, isPredicted) {
  if (data.lat === null || data.lon === null) return;

  let mesh = aircraftMeshes.value.get(icao24);
  if (!mesh) {
    mesh = createAircraftMesh(icao24);
  }

  const altScaled = (data.alt || 0) * 0.00002;
  const pos = latLonToXYZ(data.lat, data.lon, EARTH_RADIUS + 0.1 + altScaled);
  mesh.position.set(pos.x, pos.y, pos.z);

  const rotation = getRotationFromHeading(data.hdg || 0, data.lat, data.lon);
  mesh.rotation.set(rotation.x, rotation.y, rotation.z);

  const color = altitudeToColor(data.alt || 0);

  mesh.traverse((child) => {
    if (child.isMesh && child.material) {
      if (child.material.emissive) {
        child.material.color.setRGB(color.r, color.g, color.b);
        child.material.emissive.setRGB(color.r * 0.3, color.g * 0.3, color.b * 0.3);
      }

      if (isPredicted) {
        const pulseOpacity = 0.4 + Math.sin(Date.now() * 0.005) * 0.2;
        child.material.opacity = pulseOpacity;
      } else {
        child.material.opacity = 1;
      }
    }
  });

  updateTrail(icao24, data);
}

function updateTrail(icao24, data) {
  const originalAircraft = props.aircrafts.get(icao24);
  const trail = originalAircraft?.trail;

  if (!trail || trail.length < 2) {
    const oldTrail = trailMeshes.value.get(icao24);
    if (oldTrail) {
      aircraftsGroup.value.remove(oldTrail);
      trailMeshes.value.delete(icao24);
    }
    return;
  }

  const displayPoints = trail.slice(-30).map(t => {
    const altScaled = (t.alt || 0) * 0.00002;
    const pos = latLonToXYZ(t.lat, t.lon, EARTH_RADIUS + 0.1 + altScaled);
    return new THREE.Vector3(pos.x, pos.y, pos.z);
  });

  if (data.lat !== null && data.lon !== null) {
    const altScaled = (data.alt || 0) * 0.00002;
    const currentPos = latLonToXYZ(data.lat, data.lon, EARTH_RADIUS + 0.1 + altScaled);
    displayPoints.push(new THREE.Vector3(currentPos.x, currentPos.y, currentPos.z));
  }

  const oldTrail = trailMeshes.value.get(icao24);
  if (oldTrail) {
    aircraftsGroup.value.remove(oldTrail);
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(displayPoints);
  const color = altitudeToColor(data.alt || 0);
  const isPredicted = isAircraftPredicted(icao24);
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(color.r, color.g, color.b),
    transparent: true,
    opacity: isPredicted ? 0.3 : 0.6
  });

  const line = new THREE.Line(geometry, material);
  trailMeshes.value.set(icao24, line);
  aircraftsGroup.value.add(line);
}

function removeStaleAircrafts(currentIcao24s) {
  for (const [icao24, mesh] of aircraftMeshes.value) {
    if (!currentIcao24s.has(icao24)) {
      aircraftsGroup.value.remove(mesh);
      aircraftMeshes.value.delete(icao24);

      const trail = trailMeshes.value.get(icao24);
      if (trail) {
        aircraftsGroup.value.remove(trail);
        trailMeshes.value.delete(icao24);
      }
    }
  }
}

function animate() {
  animationId.value = requestAnimationFrame(animate);

  const predicted = predictedAircrafts.value;
  const currentIcao24s = new Set();

  for (const [icao24, data] of predicted) {
    currentIcao24s.add(icao24);
    const predicted = isAircraftPredicted(icao24);
    updateAircraftMesh(icao24, data, predicted);
  }

  removeStaleAircrafts(currentIcao24s);

  if (controls.value) {
    controls.value.update();
  }

  if (renderer.value && scene.value && camera.value) {
    renderer.value.render(scene.value, camera.value);
  }
}

function handleResize() {
  const container = containerRef.value;
  if (!container || !camera.value || !renderer.value) return;

  const width = container.clientWidth;
  const height = container.clientHeight;

  camera.value.aspect = width / height;
  camera.value.updateProjectionMatrix();
  renderer.value.setSize(width, height);
}

watch(() => props.aircrafts, (newAircrafts) => {
  syncWithProps(newAircrafts);
}, { deep: true });

onMounted(() => {
  initScene();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);

  stopDR();

  if (animationId.value) {
    cancelAnimationFrame(animationId.value);
  }

  if (renderer.value) {
    renderer.value.dispose();
    if (renderer.value.domElement && renderer.value.domElement.parentNode) {
      renderer.value.domElement.parentNode.removeChild(renderer.value.domElement);
    }
  }
});
</script>

<style scoped>
.globe-container {
  width: 100%;
  height: 100%;
  background: radial-gradient(ellipse at center, #000022 0%, #000011 100%);
  position: relative;
}

.prediction-indicator {
  position: absolute;
  top: 20px;
  right: 20px;
  background: rgba(255, 152, 0, 0.9);
  color: white;
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 1000;
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(255, 152, 0, 0.3);
}

.pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #fff;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.2);
  }
}
</style>
