export function findDominantBody(x, y, bodies) {
  let dominant = bodies[0];
  let smallestSoi = Infinity;

  for (const body of bodies) {
    if (body.parentId === null) {
      continue;
    }
    const dist = Math.hypot(x - body.x, y - body.y);
    if (dist <= body.soiRadius && body.soiRadius < smallestSoi) {
      dominant = body;
      smallestSoi = body.soiRadius;
    }
  }

  return dominant;
}

export function computeOrbitalElements(spacecraft, referenceBody) {
  const rx = spacecraft.x - referenceBody.x;
  const ry = spacecraft.y - referenceBody.y;
  const vx = spacecraft.vx - referenceBody.vx;
  const vy = spacecraft.vy - referenceBody.vy;

  const r = Math.hypot(rx, ry);
  const vSq = vx * vx + vy * vy;
  const speed = Math.sqrt(vSq);
  const mu = referenceBody.mu;

  const specificEnergy = 0.5 * vSq - mu / r;
  const angularMomentum = rx * vy - ry * vx;

  const ex = (vy * angularMomentum) / mu - rx / r;
  const ey = (-vx * angularMomentum) / mu - ry / r;
  const eccentricity = Math.hypot(ex, ey);

  const altitude = r - referenceBody.radius;
  const isBound = specificEnergy < 0;

  let semiMajorAxis = Infinity;
  let periapsisRadius = r;
  let apoapsisRadius = Infinity;
  let periapsisAltitude = altitude;
  let apoapsisAltitude = Infinity;

  if (Math.abs(specificEnergy) > 1e-9) {
    semiMajorAxis = -mu / (2 * specificEnergy);
    periapsisRadius = semiMajorAxis * (1 - eccentricity);
    periapsisAltitude = periapsisRadius - referenceBody.radius;
    if (isBound) {
      apoapsisRadius = semiMajorAxis * (1 + eccentricity);
      apoapsisAltitude = apoapsisRadius - referenceBody.radius;
    }
  }

  return {
    referenceBody,
    distance: r,
    altitude,
    speed,
    specificEnergy,
    angularMomentum,
    eccentricity,
    semiMajorAxis,
    periapsisRadius,
    apoapsisRadius,
    periapsisAltitude,
    apoapsisAltitude,
    isBound,
    progradeAngle: speed > 1e-6 ? Math.atan2(vy, vx) : spacecraft.heading,
    retrogradeAngle: speed > 1e-6 ? Math.atan2(-vy, -vx) : spacecraft.heading,
  };
}

export function computePhaseAngleDegrees(fromBody, toBody) {
  const angleFrom = Math.atan2(fromBody.y, fromBody.x);
  const angleTo = Math.atan2(toBody.y, toBody.x);
  let deltaDeg = ((angleTo - angleFrom) * 180) / Math.PI;
  while (deltaDeg <= -180) {
    deltaDeg += 360;
  }
  while (deltaDeg > 180) {
    deltaDeg -= 360;
  }
  return deltaDeg;
}
