import {
  DEFAULT_SPACECRAFT_SPEC,
  IDEAL_MARS_PHASE_DEG,
  KMS_PER_SIM_SPEED,
  SPACECRAFT_LEO_ALTITUDE,
} from './constants.js';
import { computeBodyStatesAtTime } from './integrator.js';

export const MISSIONS = [
  {
    id: 'earth-orbit',
    code: 'M-01',
    name: 'Circularise Earth Orbit',
    targetBodyId: 'earth',
    defaultFocusId: 'earth',
    defaultZoom: 2.2,
    predictionDt: 0.14,
    predictionSteps: 220,
    briefing:
      'A single orbital launch costs tens of millions. You have a browser tab and £0.00. Your periapsis is skimming Earth — burn prograde near apoapsis to circularise cleanly.',
    objectiveText: 'Hold a bound Earth orbit with periapsis ≥ 25, apoapsis ≤ 150, and eccentricity ≤ 0.12.',
    initialAngles: null,
    spawnMode: 'eccentric-leo',
    fuelMass: 12,
    holdSecondsRequired: 2.5,
    checkSuccess(elements) {
      return (
        elements.referenceBody.id === 'earth' &&
        elements.isBound &&
        elements.periapsisAltitude >= 25 &&
        elements.apoapsisAltitude <= 150 &&
        elements.eccentricity <= 0.12
      );
    },
  },
  {
    id: 'lunar-orbit',
    code: 'M-02',
    name: 'Lunar Intercept & Capture',
    targetBodyId: 'moon',
    defaultFocusId: 'earth',
    defaultZoom: 1.25,
    predictionDt: 0.25,
    predictionSteps: 260,
    briefing:
      'Crewed lunar programmes cost billions. Burn prograde from Low Earth Orbit to reach the Moon, then burn retrograde inside lunar SOI to capture.',
    objectiveText: 'Enter Lunar SOI and capture into a bound Moon orbit (periapsis ≥ 4 above surface).',
    initialAngles: {
      moon: 1.55,
    },
    spawnMode: 'circular-leo',
    fuelMass: 20,
    holdSecondsRequired: 2.0,
    checkSuccess(elements) {
      return (
        elements.referenceBody.id === 'moon' &&
        elements.isBound &&
        elements.periapsisAltitude >= 4 &&
        elements.apoapsisRadius <= elements.referenceBody.soiRadius
      );
    },
  },
  {
    id: 'mars-race',
    code: 'M-03',
    name: 'Mars Transfer & Capture',
    targetBodyId: 'mars',
    defaultFocusId: 'earth',
    defaultZoom: 0.9,
    predictionDt: 0.9,
    predictionSteps: 300,
    briefing:
      'Mars transfer window is open (+44.5° phase). Escape Earth prograde along Earth’s orbit, coast the Hohmann transfer, and brake into Mars orbit — total spend £0.00.',
    objectiveText: 'Escape Earth, intercept Mars, and capture into a bound Mars orbit (periapsis ≥ 6).',
    initialAngles: {
      earth: 0,
      mars: (IDEAL_MARS_PHASE_DEG * Math.PI) / 180,
    },
    spawnMode: 'circular-leo',
    fuelMass: 36,
    holdSecondsRequired: 2.0,
    checkSuccess(elements) {
      return (
        elements.referenceBody.id === 'mars' &&
        elements.isBound &&
        elements.periapsisAltitude >= 6 &&
        elements.apoapsisRadius <= elements.referenceBody.soiRadius
      );
    },
  },
];

export function getMissionById(missionId) {
  return MISSIONS.find((mission) => mission.id === missionId) ?? MISSIONS[0];
}

export function createSpacecraftForMission(mission) {
  const bodies = computeBodyStatesAtTime(0, mission.initialAngles);
  const earth = bodies.find((body) => body.id === 'earth');
  const orbitRadius = earth.radius + SPACECRAFT_LEO_ALTITUDE;
  const circularSpeed = Math.sqrt(earth.mu / orbitRadius);

  // Place spacecraft at the trailing edge of Earth so a prograde burn aligns with Earth's heliocentric motion.
  const spawnAngle = -Math.PI / 2;
  const cosA = Math.cos(spawnAngle);
  const sinA = Math.sin(spawnAngle);

  const speedFactor = mission.spawnMode === 'eccentric-leo' ? 0.86 : 1.0;
  const relSpeed = circularSpeed * speedFactor;

  const relVx = -relSpeed * sinA;
  const relVy = relSpeed * cosA;

  return {
    ...DEFAULT_SPACECRAFT_SPEC,
    fuelMass: mission.fuelMass,
    initialFuelMass: mission.fuelMass,
    x: earth.x + orbitRadius * cosA,
    y: earth.y + orbitRadius * sinA,
    vx: earth.vx + relVx,
    vy: earth.vy + relVy,
    heading: Math.atan2(relVy, relVx),
    throttle: 0,
    burning: false,
    sasMode: 'prograde',
  };
}

export function buildFailureMessage(collision) {
  const speedKms = (collision.impactSpeed * KMS_PER_SIM_SPEED).toFixed(1);
  if (collision.body.id === 'sun') {
    return `RUD in the Solar photosphere at ${speedKms} km/s. No heat shield in the budget can survive that.`;
  }
  if (collision.body.id === 'mars') {
    return `RUD on Mars at ${speedKms} km/s — lithobraking is not an approved orbital capture manoeuvre. Burn retrograde earlier inside Mars SOI.`;
  }
  if (collision.body.id === 'moon') {
    return `RUD on the Moon at ${speedKms} km/s — new crater registered for £0.00. Keep periapsis above the surface and brake retrograde.`;
  }
  return `RUD on ${collision.body.name} at ${speedKms} km/s — periapsis dipped below the surface. Burn prograde near apoapsis to raise it.`;
}
