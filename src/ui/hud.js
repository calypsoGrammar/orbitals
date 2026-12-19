import { IDEAL_MARS_PHASE_DEG, KM_PER_SIM_DISTANCE, KMS_PER_SIM_SPEED } from '../sim/constants.js';
import { MISSIONS } from '../sim/missions.js';

function formatAltitude(simAlt) {
  if (!Number.isFinite(simAlt)) {
    return 'ESCAPE';
  }
  const km = simAlt * KM_PER_SIM_DISTANCE;
  if (Math.abs(km) >= 1_000_000) {
    return `${(km / 1_000_000).toFixed(2)}M km`;
  }
  if (Math.abs(km) >= 10_000) {
    return `${(km / 1000).toFixed(1)}k km`;
  }
  return `${Math.round(km)} km`;
}

export class HudController {
  constructor(simulation, camera, progressStore) {
    this.simulation = simulation;
    this.camera = camera;
    this.progress = progressStore;
    this.lastStatus = 'active';

    this.el = {
      missionSelect: document.getElementById('missionSelect'),
      rudCount: document.getElementById('rudCount'),
      pauseBtn: document.getElementById('pauseBtn'),
      warpDownBtn: document.getElementById('warpDownBtn'),
      warpUpBtn: document.getElementById('warpUpBtn'),
      warpLabel: document.getElementById('warpLabel'),
      resetBtn: document.getElementById('resetBtn'),
      guideBtn: document.getElementById('guideBtn'),
      guideModal: document.getElementById('guideModal'),
      guideCloseBtn: document.getElementById('guideCloseBtn'),
      focusButtons: Array.from(document.querySelectorAll('[data-focus]')),
      sasButtons: Array.from(document.querySelectorAll('[data-sas]')),
      throttleSlider: document.getElementById('throttleSlider'),
      throttleLabel: document.getElementById('throttleLabel'),
      igniteBtn: document.getElementById('igniteBtn'),
      fuelBar: document.getElementById('fuelBar'),
      fuelText: document.getElementById('fuelText'),
      missionTitle: document.getElementById('missionTitle'),
      missionBriefing: document.getElementById('missionBriefing'),
      missionObjective: document.getElementById('missionObjective'),
      missionBest: document.getElementById('missionBest'),
      holdProgressWrap: document.getElementById('holdProgressWrap'),
      holdProgressBar: document.getElementById('holdProgressBar'),
      teleSoi: document.getElementById('teleSoi'),
      teleAlt: document.getElementById('teleAlt'),
      teleVel: document.getElementById('teleVel'),
      teleApo: document.getElementById('teleApo'),
      telePer: document.getElementById('telePer'),
      teleEcc: document.getElementById('teleEcc'),
      teleDv: document.getElementById('teleDv'),
      teleDays: document.getElementById('teleDays'),
      telePhase: document.getElementById('telePhase'),
      teleApproach: document.getElementById('teleApproach'),
      outcomeModal: document.getElementById('outcomeModal'),
      outcomeBadge: document.getElementById('outcomeBadge'),
      outcomeTitle: document.getElementById('outcomeTitle'),
      outcomeBody: document.getElementById('outcomeBody'),
      outcomeRetryBtn: document.getElementById('outcomeRetryBtn'),
      outcomeNextBtn: document.getElementById('outcomeNextBtn'),
    };

    this.populateMissions();
    this.bindEvents();
    this.syncMissionCard();
  }

  populateMissions() {
    this.el.missionSelect.innerHTML = '';
    for (const mission of MISSIONS) {
      const option = document.createElement('option');
      option.value = mission.id;
      option.textContent = `${mission.code} · ${mission.name}`;
      if (mission.id === this.simulation.mission.id) {
        option.selected = true;
      }
      this.el.missionSelect.appendChild(option);
    }
  }

  bindEvents() {
    this.el.missionSelect.addEventListener('change', () => {
      this.startMission(this.el.missionSelect.value);
    });

    this.el.pauseBtn.addEventListener('click', () => {
      this.simulation.togglePaused();
    });

    this.el.warpDownBtn.addEventListener('click', () => {
      this.simulation.stepWarp(-1);
    });

    this.el.warpUpBtn.addEventListener('click', () => {
      this.simulation.stepWarp(1);
    });

    this.el.resetBtn.addEventListener('click', () => {
      this.startMission(this.simulation.mission.id);
    });

    this.el.guideBtn.addEventListener('click', () => {
      this.toggleGuide();
    });

    this.el.guideCloseBtn.addEventListener('click', () => {
      this.closeGuide();
    });

    this.el.guideModal.addEventListener('click', (event) => {
      if (event.target === this.el.guideModal) {
        this.closeGuide();
      }
    });

    for (const btn of this.el.focusButtons) {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.focus;
        const defaultZoom = mode === 'system' ? 0.055 : mode === 'craft' ? 1.8 : 1.1;
        this.camera.setFocus(mode, defaultZoom);
        this.updateFocusButtons();
      });
    }

    for (const btn of this.el.sasButtons) {
      btn.addEventListener('click', () => {
        this.simulation.setSasMode(btn.dataset.sas);
      });
    }

    this.el.throttleSlider.addEventListener('input', () => {
      this.simulation.setThrottle(Number(this.el.throttleSlider.value) / 100);
    });

    const startBurn = (event) => {
      event.preventDefault();
      this.simulation.controls.thrustHeld = true;
    };
    const stopBurn = () => {
      this.simulation.controls.thrustHeld = false;
    };
    this.el.igniteBtn.addEventListener('mousedown', startBurn);
    this.el.igniteBtn.addEventListener('touchstart', startBurn, { passive: false });
    window.addEventListener('mouseup', stopBurn);
    window.addEventListener('touchend', stopBurn);

    this.el.outcomeRetryBtn.addEventListener('click', () => {
      this.startMission(this.simulation.mission.id);
    });

    this.el.outcomeNextBtn.addEventListener('click', () => {
      const idx = MISSIONS.findIndex((m) => m.id === this.simulation.mission.id);
      const next = MISSIONS[(idx + 1) % MISSIONS.length];
      this.el.missionSelect.value = next.id;
      this.startMission(next.id);
    });
  }

  startMission(missionId) {
    this.simulation.reset(missionId);
    this.lastStatus = 'active';
    this.el.throttleSlider.value = '0';
    this.el.outcomeModal.classList.add('hidden');
    this.camera.setFocus(this.simulation.mission.defaultFocusId, this.simulation.mission.defaultZoom);
    this.updateFocusButtons();
    this.syncMissionCard();
  }

  updateFocusButtons() {
    for (const btn of this.el.focusButtons) {
      const active = btn.dataset.focus === this.camera.focusMode;
      btn.classList.toggle('is-active', active);
    }
  }

  syncMissionCard() {
    const mission = this.simulation.mission;
    const record = this.progress.get().completedMissions[mission.id];
    this.el.missionTitle.textContent = `${mission.code} · ${mission.name}`;
    this.el.missionBriefing.textContent = mission.briefing;
    this.el.missionObjective.textContent = mission.objectiveText;
    this.el.missionBest.textContent = record
      ? `COMPLETED ×${record.completions} · BEST ${record.bestDays} DAYS · £0.00`
      : 'UNCOMPLETED · PROGRAM SPEND £0.00';
    this.el.rudCount.textContent = String(this.progress.get().rudCount);
  }

  render(telemetry) {
    this.el.pauseBtn.textContent = telemetry.paused ? 'PLAY' : 'PAUSE';
    this.el.warpLabel.textContent = `${telemetry.timeWarp}×`;

    for (const btn of this.el.sasButtons) {
      btn.classList.toggle('is-active', btn.dataset.sas === telemetry.sasMode);
    }

    const throttlePct = Math.round(telemetry.throttle * 100);
    this.el.throttleLabel.textContent = `${throttlePct}%`;
    this.el.igniteBtn.classList.toggle('is-burning', telemetry.burning);

    const fuelPct = Math.round(telemetry.fuelFraction * 100);
    this.el.fuelBar.style.width = `${fuelPct}%`;
    this.el.fuelText.textContent = `${fuelPct}%`;

    const el = telemetry.elements;
    this.el.teleSoi.textContent = el.referenceBody.name.toUpperCase();
    this.el.teleAlt.textContent = formatAltitude(el.altitude);
    this.el.teleVel.textContent = `${(el.speed * KMS_PER_SIM_SPEED).toFixed(2)} km/s`;
    this.el.teleApo.textContent = formatAltitude(el.apoapsisAltitude);
    this.el.telePer.textContent = formatAltitude(el.periapsisAltitude);
    this.el.teleEcc.textContent = el.eccentricity.toFixed(3);
    this.el.teleDv.textContent = `${(telemetry.deltaVRemaining * KMS_PER_SIM_SPEED).toFixed(2)} km/s`;
    this.el.teleDays.textContent = `${telemetry.missionDays.toFixed(1)} d`;

    const phaseDelta = Math.abs(telemetry.marsPhaseDeg - IDEAL_MARS_PHASE_DEG);
    const windowTag = phaseDelta <= 6 ? ' (WINDOW)' : '';
    this.el.telePhase.textContent = `${telemetry.marsPhaseDeg.toFixed(1)}°${windowTag}`;

    if (telemetry.closestApproach && telemetry.mission.targetBodyId !== 'earth') {
      const ca = telemetry.closestApproach;
      const statusTag = ca.insideSoi ? ' SOI' : '';
      this.el.teleApproach.textContent = `${formatAltitude(ca.altitude)}${statusTag}`;
    } else {
      this.el.teleApproach.textContent = '—';
    }

    if (telemetry.successProgress > 0 && telemetry.status === 'active') {
      this.el.holdProgressWrap.classList.remove('hidden');
      this.el.holdProgressBar.style.width = `${Math.round(telemetry.successProgress * 100)}%`;
    } else {
      this.el.holdProgressWrap.classList.add('hidden');
    }

    if (telemetry.status !== this.lastStatus) {
      this.lastStatus = telemetry.status;
      if (telemetry.status === 'failed') {
        this.progress.recordRud();
        this.showOutcome(false, 'RAPID UNSCHEDULED DISASSEMBLY', telemetry.statusMessage);
      } else if (telemetry.status === 'succeeded') {
        this.progress.recordSuccess(telemetry.mission.id, telemetry.missionDays);
        this.showOutcome(true, 'ORBITAL INSERTION CONFIRMED', telemetry.statusMessage);
      }
      this.syncMissionCard();
    }
  }

  showOutcome(isSuccess, title, message) {
    this.el.outcomeBadge.textContent = isSuccess ? 'SUCCESS · £0.00 SPENT' : 'RUD LOGGED · £0.00 LOST';
    this.el.outcomeBadge.className = isSuccess
      ? 'text-[11px] font-mono tracking-widest uppercase text-emerald-400'
      : 'text-[11px] font-mono tracking-widest uppercase text-rose-400';
    this.el.outcomeTitle.textContent = title;
    this.el.outcomeBody.textContent = message;
    this.el.outcomeNextBtn.classList.toggle('hidden', !isSuccess);
    this.el.outcomeModal.classList.remove('hidden');
  }

  toggleGuide() {
    this.el.guideModal.classList.toggle('hidden');
  }

  closeGuide() {
    this.el.guideModal.classList.add('hidden');
  }
}
