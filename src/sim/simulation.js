import { DAYS_PER_SIM_SECOND, TIME_WARP_LEVELS } from './constants.js';
import {
  computeBodyStatesAtTime,
  detectBodyCollision,
  remainingDeltaV,
  stepSpacecraftVerlet,
} from './integrator.js';
import {
  computeOrbitalElements,
  computePhaseAngleDegrees,
  findDominantBody,
} from './orbitalElements.js';
import { buildFailureMessage, createSpacecraftForMission, getMissionById } from './missions.js';
import { predictTrajectory } from './trajectory.js';

const MAX_TRAIL_POINTS = 420;
const BASE_PHYSICS_DT = 0.02;

export class Simulation {
  constructor(missionId = 'mars-race') {
    this.mission = getMissionById(missionId);
    this.timeSeconds = 0;
    this.warpIndex = TIME_WARP_LEVELS.indexOf(1);
    this.paused = false;
    this.status = 'active';
    this.statusMessage = '';
    this.successHoldSeconds = 0;
    this.bodies = [];
    this.spacecraft = null;
    this.elements = null;
    this.trajectory = null;
    this.trail = [];
    this.controls = {
      rotateLeft: false,
      rotateRight: false,
      thrustHeld: false,
    };
    this.predictionCooldown = 0;
    this.reset(missionId);
  }

  get timeWarp() {
    return TIME_WARP_LEVELS[this.warpIndex];
  }

  get missionDays() {
    return this.timeSeconds * DAYS_PER_SIM_SECOND;
  }

  reset(missionId = this.mission.id) {
    this.mission = getMissionById(missionId);
    this.timeSeconds = 0;
    this.warpIndex = TIME_WARP_LEVELS.indexOf(1);
    this.paused = false;
    this.status = 'active';
    this.statusMessage = '';
    this.successHoldSeconds = 0;
    this.bodies = computeBodyStatesAtTime(0, this.mission.initialAngles);
    this.spacecraft = createSpacecraftForMission(this.mission);
    this.trail = [{ x: this.spacecraft.x, y: this.spacecraft.y }];
    this.controls = { rotateLeft: false, rotateRight: false, thrustHeld: false };
    this.updateDerivedState(true);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
  }

  togglePaused() {
    this.paused = !this.paused;
  }

  stepWarp(delta) {
    const next = Math.max(0, Math.min(TIME_WARP_LEVELS.length - 1, this.warpIndex + delta));
    this.warpIndex = next;
  }

  setSasMode(mode) {
    if (mode === 'manual' || mode === 'prograde' || mode === 'retrograde') {
      this.spacecraft.sasMode = mode;
    }
  }

  setThrottle(value) {
    this.spacecraft.throttle = Math.max(0, Math.min(1, value));
  }

  update(realDtSeconds) {
    if (this.paused || this.status !== 'active') {
      return;
    }

    const clampedRealDt = Math.min(realDtSeconds, 0.05);

    // Prevent burning at extreme time-warp where thrust integration would lose accuracy.
    const isThrusting = this.controls.thrustHeld || this.spacecraft.throttle > 0;
    if (isThrusting && this.timeWarp > 5) {
      this.warpIndex = TIME_WARP_LEVELS.indexOf(5);
    }

    const activeThrottle = this.controls.thrustHeld
      ? Math.max(this.spacecraft.throttle, 1)
      : this.spacecraft.throttle;

    const simDtTotal = clampedRealDt * this.timeWarp;
    const subSteps = Math.max(1, Math.min(240, Math.ceil(simDtTotal / BASE_PHYSICS_DT)));
    const stepDt = simDtTotal / subSteps;

    for (let i = 0; i < subSteps; i++) {
      this.applySteering(clampedRealDt / subSteps);

      const savedThrottle = this.spacecraft.throttle;
      this.spacecraft.throttle = activeThrottle;
      const result = stepSpacecraftVerlet(
        this.spacecraft,
        this.timeSeconds,
        stepDt,
        this.mission.initialAngles
      );
      this.spacecraft = result.spacecraft;
      this.spacecraft.throttle = savedThrottle;
      this.bodies = result.bodies;
      this.timeSeconds = result.timeSeconds;

      const collision = detectBodyCollision(this.spacecraft, this.bodies);
      if (collision) {
        this.status = 'failed';
        this.statusMessage = buildFailureMessage(collision);
        this.spacecraft.burning = false;
        this.spacecraft.throttle = 0;
        this.updateDerivedState(true);
        return;
      }

      const dominant = findDominantBody(this.spacecraft.x, this.spacecraft.y, this.bodies);
      const elements = computeOrbitalElements(this.spacecraft, dominant);
      if (this.mission.checkSuccess(elements)) {
        this.successHoldSeconds += stepDt;
        if (this.successHoldSeconds >= this.mission.holdSecondsRequired) {
          this.status = 'succeeded';
          this.statusMessage = `Mission complete in ${this.missionDays.toFixed(1)} days. Program spend: £0.00.`;
          this.spacecraft.burning = false;
          this.spacecraft.throttle = 0;
          this.updateDerivedState(true);
          return;
        }
      } else {
        this.successHoldSeconds = 0;
      }
    }

    this.recordTrailPoint();
    this.predictionCooldown -= clampedRealDt;
    const shouldPredict = isThrusting || this.predictionCooldown <= 0;
    this.updateDerivedState(shouldPredict);
    if (shouldPredict) {
      this.predictionCooldown = 0.08;
    }
  }

  applySteering(realStepDt) {
    if (this.controls.rotateLeft || this.controls.rotateRight) {
      this.spacecraft.sasMode = 'manual';
      const direction = (this.controls.rotateRight ? 1 : 0) - (this.controls.rotateLeft ? 1 : 0);
      this.spacecraft.heading += direction * this.spacecraft.turnRateRadPerSec * realStepDt;
      return;
    }

    if (this.spacecraft.sasMode === 'manual') {
      return;
    }

    const dominant = findDominantBody(this.spacecraft.x, this.spacecraft.y, this.bodies);
    const elements = computeOrbitalElements(this.spacecraft, dominant);
    this.spacecraft.heading =
      this.spacecraft.sasMode === 'retrograde' ? elements.retrogradeAngle : elements.progradeAngle;
  }

  recordTrailPoint() {
    const last = this.trail[this.trail.length - 1];
    const dist = last ? Math.hypot(this.spacecraft.x - last.x, this.spacecraft.y - last.y) : Infinity;
    if (dist >= 4) {
      this.trail.push({ x: this.spacecraft.x, y: this.spacecraft.y });
      if (this.trail.length > MAX_TRAIL_POINTS) {
        this.trail.shift();
      }
    }
  }

  updateDerivedState(recomputePrediction) {
    const dominant = findDominantBody(this.spacecraft.x, this.spacecraft.y, this.bodies);
    this.elements = computeOrbitalElements(this.spacecraft, dominant);

    if (recomputePrediction) {
      const targetBodyId = this.mission.targetBodyId;
      // Use finer prediction steps when orbiting Earth/Moon, longer horizon for Mars transfer.
      const isInterplanetary =
        dominant.id === 'sun' || (targetBodyId === 'mars' && !this.elements.isBound);
      const dt = isInterplanetary ? 0.85 : this.mission.predictionDt;
      const steps = isInterplanetary ? 320 : this.mission.predictionSteps;

      this.trajectory = predictTrajectory(this.spacecraft, this.timeSeconds, {
        steps,
        dt,
        targetBodyId,
        initialAngles: this.mission.initialAngles,
      });
    }
  }

  getTelemetry() {
    const earth = this.bodies.find((body) => body.id === 'earth');
    const mars = this.bodies.find((body) => body.id === 'mars');
    return {
      mission: this.mission,
      status: this.status,
      statusMessage: this.statusMessage,
      missionDays: this.missionDays,
      timeWarp: this.timeWarp,
      paused: this.paused,
      elements: this.elements,
      deltaVRemaining: remainingDeltaV(this.spacecraft),
      fuelFraction:
        this.spacecraft.initialFuelMass > 0
          ? this.spacecraft.fuelMass / this.spacecraft.initialFuelMass
          : 0,
      marsPhaseDeg: earth && mars ? computePhaseAngleDegrees(earth, mars) : 0,
      closestApproach: this.trajectory?.closestApproach ?? null,
      sasMode: this.spacecraft.sasMode,
      throttle: this.controls.thrustHeld ? 1 : this.spacecraft.throttle,
      burning: this.spacecraft.burning,
      successProgress: Math.min(1, this.successHoldSeconds / this.mission.holdSecondsRequired),
    };
  }
}
