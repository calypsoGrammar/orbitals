const STORAGE_KEY = 'orbitals.progress.v1';

const DEFAULT_PROGRESS = {
  rudCount: 0,
  attempts: 0,
  completedMissions: {},
};

export function loadProgress(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  if (!storage) {
    return { ...DEFAULT_PROGRESS, completedMissions: {} };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PROGRESS, completedMissions: {} };
    }
    const parsed = JSON.parse(raw);
    return {
      rudCount: Number.isFinite(parsed?.rudCount) ? parsed.rudCount : 0,
      attempts: Number.isFinite(parsed?.attempts) ? parsed.attempts : 0,
      completedMissions:
        parsed?.completedMissions && typeof parsed.completedMissions === 'object'
          ? { ...parsed.completedMissions }
          : {},
    };
  } catch (error) {
    console.warn('Orbitals: unable to read saved progress from localStorage.', error);
    return { ...DEFAULT_PROGRESS, completedMissions: {} };
  }
}

export function saveProgress(
  progress,
  storage = typeof window !== 'undefined' ? window.localStorage : null
) {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch (error) {
    console.warn('Orbitals: unable to persist progress to localStorage.', error);
    return false;
  }
}

export function recordRud(progress, storage) {
  const next = {
    ...progress,
    rudCount: progress.rudCount + 1,
    attempts: progress.attempts + 1,
  };
  saveProgress(next, storage);
  return next;
}

export function recordMissionComplete(progress, missionId, missionDays, storage) {
  const previous = progress.completedMissions[missionId];
  const bestDays =
    previous && Number.isFinite(previous.bestDays)
      ? Math.min(previous.bestDays, missionDays)
      : missionDays;

  const next = {
    ...progress,
    attempts: progress.attempts + 1,
    completedMissions: {
      ...progress.completedMissions,
      [missionId]: {
        bestDays: Number(bestDays.toFixed(1)),
        completions: (previous?.completions ?? 0) + 1,
      },
    },
  };
  saveProgress(next, storage);
  return next;
}
