import { computeBodyStatesAtTime, computeGravitationalAcceleration } from './integrator.js';

export function predictTrajectory(spacecraft, timeSeconds, options = {}) {
  const {
    steps = 260,
    dt = 0.65,
    targetBodyId = null,
    initialAngles = null,
  } = options;

  let x = spacecraft.x;
  let y = spacecraft.y;
  let vx = spacecraft.vx;
  let vy = spacecraft.vy;
  let t = timeSeconds;

  const points = [{ x, y, t }];
  let closestApproach = null;
  let impactBodyId = null;

  let bodies = computeBodyStatesAtTime(t, initialAngles);
  let accel = computeGravitationalAcceleration(x, y, bodies);

  for (let step = 1; step <= steps; step++) {
    const nextX = x + vx * dt + 0.5 * accel.ax * dt * dt;
    const nextY = y + vy * dt + 0.5 * accel.ay * dt * dt;
    const nextT = t + dt;

    const nextBodies = computeBodyStatesAtTime(nextT, initialAngles);
    const nextAccel = computeGravitationalAcceleration(nextX, nextY, nextBodies);

    const nextVx = vx + 0.5 * (accel.ax + nextAccel.ax) * dt;
    const nextVy = vy + 0.5 * (accel.ay + nextAccel.ay) * dt;

    x = nextX;
    y = nextY;
    vx = nextVx;
    vy = nextVy;
    t = nextT;
    bodies = nextBodies;
    accel = nextAccel;

    points.push({ x, y, t });

    if (targetBodyId) {
      const target = bodies.find((body) => body.id === targetBodyId);
      if (target) {
        const dist = Math.hypot(x - target.x, y - target.y);
        if (closestApproach === null || dist < closestApproach.distance) {
          closestApproach = {
            distance: dist,
            altitude: dist - target.radius,
            craftX: x,
            craftY: y,
            targetX: target.x,
            targetY: target.y,
            timeSeconds: t,
            insideSoi: dist <= target.soiRadius,
          };
        }
      }
    }

    let hit = false;
    for (const body of bodies) {
      if (Math.hypot(x - body.x, y - body.y) <= body.radius) {
        impactBodyId = body.id;
        hit = true;
        break;
      }
    }
    if (hit) {
      break;
    }
  }

  return {
    points,
    closestApproach,
    impactBodyId,
  };
}
