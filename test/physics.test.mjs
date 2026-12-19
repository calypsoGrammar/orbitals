import test from 'node:test';
import assert from 'node:assert/strict';

import { IDEAL_MARS_PHASE_DEG } from '../src/sim/constants.js';
import {
  computeBodyStatesAtTime,
  remainingDeltaV,
  stepSpacecraftVerlet,
} from '../src/sim/integrator.js';
import {
  computeOrbitalElements,
  computePhaseAngleDegrees,
  findDominantBody,
} from '../src/sim/orbitalElements.js';
import { createSpacecraftForMission, getMissionById } from '../src/sim/missions.js';
import { Simulation } from '../src/sim/simulation.js';
import { predictTrajectory } from '../src/sim/trajectory.js';
import { loadProgress, recordMissionComplete, recordRud } from '../src/ui/storage.js';

test('circular Low Earth Orbit remains stable over a full orbit under Velocity Verlet', () => {
  const mission = getMissionById('mars-race');
  let craft = createSpacecraftForMission(mission);
  let t = 0;

  const initialBodies = computeBodyStatesAtTime(0, mission.initialAngles);
  const initialEarth = initialBodies.find((b) => b.id === 'earth');
  const initialElements = computeOrbitalElements(craft, initialEarth);

  assert.equal(initialElements.isBound, true);
  assert.ok(initialElements.eccentricity < 0.01, `expected near-circular orbit, got e=${initialElements.eccentricity}`);

  // Integrate for ~18 sim seconds (more than one full LEO period).
  const dt = 0.02;
  let bodies = initialBodies;
  for (let i = 0; i < 900; i++) {
    const next = stepSpacecraftVerlet(craft, t, dt, mission.initialAngles);
    craft = next.spacecraft;
    bodies = next.bodies;
    t = next.timeSeconds;
  }

  const earth = bodies.find((b) => b.id === 'earth');
  const finalElements = computeOrbitalElements(craft, earth);
  assert.equal(finalElements.isBound, true);
  assert.ok(
    Math.abs(finalElements.distance - initialElements.distance) < 4.5,
    `orbit radius drifted too far: ${initialElements.distance} -> ${finalElements.distance}`
  );
});

test('rocket burn obeys Tsiolkovsky delta-v and never consumes below zero fuel', () => {
  const mission = getMissionById('mars-race');
  let craft = createSpacecraftForMission(mission);
  const initialDv = remainingDeltaV(craft);
  assert.ok(initialDv > 25, `expected generous Mars transfer delta-v, got ${initialDv}`);

  craft.throttle = 1;
  const result = stepSpacecraftVerlet(craft, 0, 0.5, mission.initialAngles);
  assert.ok(result.spacecraft.fuelMass < craft.fuelMass);
  assert.ok(result.spacecraft.fuelMass >= 0);
  assert.equal(result.spacecraft.burning, true);

  const afterDv = remainingDeltaV(result.spacecraft);
  assert.ok(afterDv < initialDv);
});

test('Mars mission initializes at the ideal Hohmann phase angle and detects Earth SOI', () => {
  const mission = getMissionById('mars-race');
  const bodies = computeBodyStatesAtTime(0, mission.initialAngles);
  const earth = bodies.find((b) => b.id === 'earth');
  const mars = bodies.find((b) => b.id === 'mars');

  const phase = computePhaseAngleDegrees(earth, mars);
  assert.ok(Math.abs(phase - IDEAL_MARS_PHASE_DEG) < 0.01);

  const craft = createSpacecraftForMission(mission);
  const dominant = findDominantBody(craft.x, craft.y, bodies);
  assert.equal(dominant.id, 'earth');
});

test('trajectory predictor produces forward points and detects closest approach to target', () => {
  const mission = getMissionById('lunar-orbit');
  const craft = createSpacecraftForMission(mission);
  const prediction = predictTrajectory(craft, 0, {
    steps: 120,
    dt: 0.2,
    targetBodyId: 'moon',
    initialAngles: mission.initialAngles,
  });

  assert.ok(prediction.points.length > 10);
  assert.ok(prediction.closestApproach !== null);
  assert.ok(Number.isFinite(prediction.closestApproach.distance));
});

test('Simulation records RUD failure when spacecraft impacts a celestial body', () => {
  const sim = new Simulation('earth-orbit');
  const earth = sim.bodies.find((b) => b.id === 'earth');
  // Place craft just above Earth heading directly downward.
  sim.spacecraft.x = earth.x + earth.radius + 1;
  sim.spacecraft.y = earth.y;
  sim.spacecraft.vx = earth.vx - 40;
  sim.spacecraft.vy = earth.vy;

  sim.update(0.05);
  assert.equal(sim.status, 'failed');
  assert.match(sim.statusMessage, /RUD on Earth/);
});

test('localStorage progress helper persists RUD count and best mission days', () => {
  const backing = new Map();
  const mockStorage = {
    getItem: (key) => backing.get(key) ?? null,
    setItem: (key, value) => backing.set(key, value),
  };

  let progress = loadProgress(mockStorage);
  assert.equal(progress.rudCount, 0);

  progress = recordRud(progress, mockStorage);
  progress = recordMissionComplete(progress, 'mars-race', 262.4, mockStorage);
  progress = recordMissionComplete(progress, 'mars-race', 248.1, mockStorage);

  const reloaded = loadProgress(mockStorage);
  assert.equal(reloaded.rudCount, 1);
  assert.equal(reloaded.completedMissions['mars-race'].bestDays, 248.1);
  assert.equal(reloaded.completedMissions['mars-race'].completions, 2);
});
