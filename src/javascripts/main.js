import { Camera } from '../render/camera.js';
import { CanvasRenderer } from '../render/canvasRenderer.js';
import { Simulation } from '../sim/simulation.js';
import { HudController } from '../ui/hud.js';
import { loadProgress, recordMissionComplete, recordRud } from '../ui/storage.js';

function createProgressStore() {
  let state = loadProgress();
  return {
    get: () => state,
    recordRud: () => {
      state = recordRud(state);
      return state;
    },
    recordSuccess: (missionId, missionDays) => {
      state = recordMissionComplete(state, missionId, missionDays);
      return state;
    },
  };
}

function bindCanvasNavigation(canvas, camera) {
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener('mousedown', (event) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
  });

  window.addEventListener('mousemove', (event) => {
    if (!dragging) {
      return;
    }
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    camera.panByScreenDelta(dx, dy);
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
  });

  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.16 : 1 / 1.16;
      camera.zoomByFactor(factor);
    },
    { passive: false }
  );
}

function bindKeyboardControls(simulation, camera, hud) {
  const isFormElement = (target) =>
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');

  window.addEventListener('keydown', (event) => {
    if (isFormElement(event.target)) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === 'w' || event.key === 'ArrowUp') {
      event.preventDefault();
      simulation.controls.thrustHeld = true;
    } else if (key === 'a' || event.key === 'ArrowLeft') {
      event.preventDefault();
      simulation.controls.rotateLeft = true;
    } else if (key === 'd' || event.key === 'ArrowRight') {
      event.preventDefault();
      simulation.controls.rotateRight = true;
    } else if (event.code === 'Space') {
      event.preventDefault();
      simulation.togglePaused();
    } else if (key === '.' || key === '=') {
      simulation.stepWarp(1);
    } else if (key === ',' || key === '-') {
      simulation.stepWarp(-1);
    } else if (key === 'p') {
      simulation.setSasMode('prograde');
    } else if (key === 'o') {
      simulation.setSasMode('retrograde');
    } else if (key === 'm') {
      simulation.setSasMode('manual');
    } else if (key === 'r') {
      hud.startMission(simulation.mission.id);
    } else if (key === '1') {
      camera.setFocus('craft', 1.8);
      hud.updateFocusButtons();
    } else if (key === '2') {
      camera.setFocus('earth', 1.2);
      hud.updateFocusButtons();
    } else if (key === '3') {
      camera.setFocus('mars', 1.2);
      hud.updateFocusButtons();
    } else if (key === '4') {
      camera.setFocus('system', 0.055);
      hud.updateFocusButtons();
    } else if (key === '?') {
      hud.toggleGuide();
    } else if (event.key === 'Escape') {
      hud.closeGuide();
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    if (key === 'w' || event.key === 'ArrowUp') {
      simulation.controls.thrustHeld = false;
    } else if (key === 'a' || event.key === 'ArrowLeft') {
      simulation.controls.rotateLeft = false;
    } else if (key === 'd' || event.key === 'ArrowRight') {
      simulation.controls.rotateRight = false;
    }
  });
}

function bootstrap() {
  const canvas = document.getElementById('gameCanvas');
  if (!canvas) {
    return;
  }

  const simulation = new Simulation('earth-orbit');
  const camera = new Camera();
  const renderer = new CanvasRenderer(canvas);
  const progressStore = createProgressStore();
  const hud = new HudController(simulation, camera, progressStore);

  camera.setFocus(simulation.mission.defaultFocusId, simulation.mission.defaultZoom);
  hud.updateFocusButtons();

  renderer.resize();
  window.addEventListener('resize', () => renderer.resize());

  bindCanvasNavigation(canvas, camera);
  bindKeyboardControls(simulation, camera, hud);

  let lastFrameMs = performance.now();

  function frame(nowMs) {
    const dtSeconds = Math.max(0, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;

    simulation.update(dtSeconds);
    camera.updateFromSimulation(simulation);
    renderer.render(simulation, camera);
    hud.render(simulation.getTelemetry());

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', bootstrap);
