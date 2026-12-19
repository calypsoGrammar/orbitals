import { CELESTIAL_BODIES } from './constants.js';

const BODY_BY_ID = new Map(CELESTIAL_BODIES.map((body) => [body.id, body]));

export function computeBodyStatesAtTime(timeSeconds, initialAngles = null) {
  const statesById = new Map();
  const orderedStates = [];

  for (const body of CELESTIAL_BODIES) {
    const startAngle =
      initialAngles && typeof initialAngles[body.id] === 'number'
        ? initialAngles[body.id]
        : body.initialAngle;

    if (body.parentId === null) {
      const state = {
        ...body,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
      };
      statesById.set(body.id, state);
      orderedStates.push(state);
      continue;
    }

    const parentDef = BODY_BY_ID.get(body.parentId);
    const parentState = statesById.get(body.parentId);
    const orbitalSpeed = Math.sqrt(parentDef.mu / body.orbitRadius);
    const angularVelocity = orbitalSpeed / body.orbitRadius;
    const angle = startAngle + angularVelocity * timeSeconds;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const state = {
      ...body,
      x: parentState.x + body.orbitRadius * cosA,
      y: parentState.y + body.orbitRadius * sinA,
      vx: parentState.vx - orbitalSpeed * sinA,
      vy: parentState.vy + orbitalSpeed * cosA,
      angle,
    };

    statesById.set(body.id, state);
    orderedStates.push(state);
  }

  return orderedStates;
}

export function computeGravitationalAcceleration(x, y, bodies) {
  let ax = 0;
  let ay = 0;

  for (const body of bodies) {
    const dx = body.x - x;
    const dy = body.y - y;
    const distSq = dx * dx + dy * dy;
    if (distSq <= 1e-6) {
      continue;
    }
    const dist = Math.sqrt(distSq);
    const accelMag = body.mu / distSq;
    ax += (accelMag * dx) / dist;
    ay += (accelMag * dy) / dist;
  }

  return { ax, ay };
}

export function remainingDeltaV(spacecraft) {
  const totalMass = spacecraft.dryMass + Math.max(0, spacecraft.fuelMass);
  if (totalMass <= spacecraft.dryMass) {
    return 0;
  }
  return spacecraft.exhaustVelocity * Math.log(totalMass / spacecraft.dryMass);
}

export function stepSpacecraftVerlet(spacecraft, timeSeconds, dt, initialAngles = null) {
  const bodiesAtStart = computeBodyStatesAtTime(timeSeconds, initialAngles);
  const startGravity = computeGravitationalAcceleration(spacecraft.x, spacecraft.y, bodiesAtStart);

  let thrustAx = 0;
  let thrustAy = 0;
  let fuelBurned = 0;

  const effectiveThrottle = spacecraft.fuelMass > 0 ? Math.max(0, Math.min(1, spacecraft.throttle)) : 0;
  if (effectiveThrottle > 0) {
    const thrust = spacecraft.maxThrust * effectiveThrottle;
    const massFlowRate = thrust / spacecraft.exhaustVelocity;
    fuelBurned = Math.min(spacecraft.fuelMass, massFlowRate * dt);
    const burnFraction = massFlowRate * dt > 0 ? fuelBurned / (massFlowRate * dt) : 0;
    const midMass = spacecraft.dryMass + spacecraft.fuelMass - fuelBurned * 0.5;
    const thrustAccel = (thrust * burnFraction) / midMass;
    thrustAx = Math.cos(spacecraft.heading) * thrustAccel;
    thrustAy = Math.sin(spacecraft.heading) * thrustAccel;
  }

  const ax0 = startGravity.ax + thrustAx;
  const ay0 = startGravity.ay + thrustAy;

  const nextX = spacecraft.x + spacecraft.vx * dt + 0.5 * ax0 * dt * dt;
  const nextY = spacecraft.y + spacecraft.vy * dt + 0.5 * ay0 * dt * dt;

  const nextTime = timeSeconds + dt;
  const bodiesAtEnd = computeBodyStatesAtTime(nextTime, initialAngles);
  const endGravity = computeGravitationalAcceleration(nextX, nextY, bodiesAtEnd);

  const ax1 = endGravity.ax + thrustAx;
  const ay1 = endGravity.ay + thrustAy;

  const nextVx = spacecraft.vx + 0.5 * (ax0 + ax1) * dt;
  const nextVy = spacecraft.vy + 0.5 * (ay0 + ay1) * dt;
  const nextFuel = Math.max(0, spacecraft.fuelMass - fuelBurned);

  return {
    spacecraft: {
      ...spacecraft,
      x: nextX,
      y: nextY,
      vx: nextVx,
      vy: nextVy,
      fuelMass: nextFuel,
      burning: effectiveThrottle > 0 && fuelBurned > 0,
    },
    bodies: bodiesAtEnd,
    timeSeconds: nextTime,
  };
}

export function detectBodyCollision(spacecraft, bodies) {
  for (const body of bodies) {
    const dx = spacecraft.x - body.x;
    const dy = spacecraft.y - body.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= body.radius) {
      const relVx = spacecraft.vx - body.vx;
      const relVy = spacecraft.vy - body.vy;
      return {
        body,
        impactSpeed: Math.hypot(relVx, relVy),
      };
    }
  }
  return null;
}
