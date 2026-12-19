export const SUN_MU = 2.5e7;
export const EARTH_ORBIT_RADIUS = 4000;
export const EARTH_YEAR_SECONDS = (2 * Math.PI * Math.sqrt(Math.pow(EARTH_ORBIT_RADIUS, 3) / SUN_MU));
export const DAYS_PER_SIM_SECOND = 365.25 / EARTH_YEAR_SECONDS;
export const KM_PER_SIM_DISTANCE = 158;
export const KMS_PER_SIM_SPEED = 0.33;

export const IDEAL_MARS_PHASE_DEG = 44.5;

export const TIME_WARP_LEVELS = [0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250];

export const CELESTIAL_BODIES = [
  {
    id: 'sun',
    name: 'Sun',
    parentId: null,
    orbitRadius: 0,
    initialAngle: 0,
    radius: 210,
    mu: SUN_MU,
    soiRadius: Infinity,
    colour: '#f5c542',
    orbitColour: null,
    isStar: true,
  },
  {
    id: 'mercury',
    name: 'Mercury',
    parentId: 'sun',
    orbitRadius: 1550,
    initialAngle: 2.1,
    radius: 16,
    mu: 4000,
    soiRadius: 90,
    colour: '#a8a29e',
    orbitColour: 'rgba(168, 162, 158, 0.18)',
  },
  {
    id: 'venus',
    name: 'Venus',
    parentId: 'sun',
    orbitRadius: 2900,
    initialAngle: 4.3,
    radius: 34,
    mu: 28000,
    soiRadius: 210,
    colour: '#e2c08d',
    orbitColour: 'rgba(226, 192, 141, 0.18)',
  },
  {
    id: 'earth',
    name: 'Earth',
    parentId: 'sun',
    orbitRadius: EARTH_ORBIT_RADIUS,
    initialAngle: 0,
    radius: 38,
    mu: 36000,
    soiRadius: 292,
    colour: '#4da6ff',
    orbitColour: 'rgba(77, 166, 255, 0.24)',
  },
  {
    id: 'moon',
    name: 'Moon',
    parentId: 'earth',
    orbitRadius: 190,
    initialAngle: 0.9,
    radius: 11,
    mu: 1800,
    soiRadius: 56,
    colour: '#cbd5e1',
    orbitColour: 'rgba(203, 213, 225, 0.22)',
  },
  {
    id: 'mars',
    name: 'Mars',
    parentId: 'sun',
    orbitRadius: 6100,
    initialAngle: (IDEAL_MARS_PHASE_DEG * Math.PI) / 180,
    radius: 26,
    mu: 12000,
    soiRadius: 290,
    colour: '#e06c4f',
    orbitColour: 'rgba(224, 108, 79, 0.26)',
  },
];

export const DEFAULT_SPACECRAFT_SPEC = {
  dryMass: 10,
  fuelMass: 24,
  maxThrust: 42,
  exhaustVelocity: 24,
  turnRateRadPerSec: 2.6,
};

export const SPACECRAFT_LEO_ALTITUDE = 27;
