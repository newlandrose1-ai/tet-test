/**
 * Lifetime playtime progression for the operator profile.
 * The original rising threshold curve is retained, with one XP unit provisionally
 * representing six seconds of active gameplay. Levels have no design cap; storage
 * is bounded only by JavaScript's safe-integer seconds representation.
 */
export const OPERATOR_SECONDS_PER_XP = 6;
const MAX_TRACKED_SECONDS = Number.MAX_SAFE_INTEGER;
const LEVEL_START_SECONDS: number[] = [0];

export interface OperatorProgress {
  level: number;
  secondsIntoLevel: number;
  secondsToNextLevel: number;
  progress: number;
}

export function operatorXpToNextLevel(level: number): number {
  const current = Math.max(1, Math.floor(Number(level) || 1));
  return Math.round(60 + current * 16 + current * current * 0.3);
}

export function operatorSecondsToNextLevel(level: number): number {
  return operatorXpToNextLevel(level) * OPERATOR_SECONDS_PER_XP;
}

function ensureLevelStartsThroughTime(seconds: number): void {
  while (LEVEL_START_SECONDS[LEVEL_START_SECONDS.length - 1] <= seconds) {
    const currentStart = LEVEL_START_SECONDS[LEVEL_START_SECONDS.length - 1];
    const currentLevel = LEVEL_START_SECONDS.length;
    const nextStart = currentStart + operatorSecondsToNextLevel(currentLevel);
    if (!Number.isFinite(nextStart) || nextStart <= currentStart) break;
    LEVEL_START_SECONDS.push(nextStart);
  }
}

function ensureLevelStart(level: number): number {
  const targetLevel = Math.max(1, Math.floor(Number(level) || 1));
  while (LEVEL_START_SECONDS.length < targetLevel) {
    const currentStart = LEVEL_START_SECONDS[LEVEL_START_SECONDS.length - 1];
    const currentLevel = LEVEL_START_SECONDS.length;
    const nextStart = currentStart + operatorSecondsToNextLevel(currentLevel);
    if (!Number.isFinite(nextStart) || nextStart <= currentStart || nextStart > MAX_TRACKED_SECONDS) {
      return MAX_TRACKED_SECONDS;
    }
    LEVEL_START_SECONDS.push(nextStart);
  }
  return LEVEL_START_SECONDS[targetLevel - 1] ?? MAX_TRACKED_SECONDS;
}

export function operatorSecondsAtLevel(level: number, progressXp = 0): number {
  const targetLevel = Math.max(1, Math.floor(Number(level) || 1));
  const start = ensureLevelStart(targetLevel);
  const withinLevelXp = Math.max(0, Math.min(
    operatorXpToNextLevel(targetLevel) - 1,
    Math.floor(Number(progressXp) || 0),
  ));
  return Math.min(MAX_TRACKED_SECONDS, start + withinLevelXp * OPERATOR_SECONDS_PER_XP);
}

export function operatorProgressFromPlaytime(totalSeconds: number): OperatorProgress {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.min(MAX_TRACKED_SECONDS, Math.max(0, totalSeconds))
    : 0;
  ensureLevelStartsThroughTime(safeSeconds);

  let low = 0;
  let high = LEVEL_START_SECONDS.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (LEVEL_START_SECONDS[mid] <= safeSeconds) low = mid;
    else high = mid - 1;
  }
  const level = low + 1;
  const secondsIntoLevel = safeSeconds - LEVEL_START_SECONDS[low];
  const secondsToNextLevel = operatorSecondsToNextLevel(level);
  return {
    level,
    secondsIntoLevel,
    secondsToNextLevel,
    progress: secondsToNextLevel > 0
      ? Math.max(0, Math.min(1, secondsIntoLevel / secondsToNextLevel))
      : 1,
  };
}

/** Convert legacy kill-derived Level/XP into equivalent playtime during migration. */
export function legacyProgressToPlaytime(level: number, xp: number): number {
  return operatorSecondsAtLevel(level, xp);
}

/** Add active gameplay time and refresh the derived Level. */
export function addLifetimePlaytime(currentSeconds: number, deltaSeconds: number): number {
  const current = Number.isFinite(currentSeconds) ? Math.min(MAX_TRACKED_SECONDS, Math.max(0, currentSeconds)) : 0;
  const delta = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0;
  return Math.min(MAX_TRACKED_SECONDS, current + delta);
}

/** A small idempotency ledger for run kills; enemy IDs are unique within a run. */
export function recordUniqueEnemyKill(killedIds: Set<number>, enemyId: number): boolean {
  if (!Number.isFinite(enemyId) || killedIds.has(enemyId)) return false;
  killedIds.add(enemyId);
  return true;
}

/** Claim a unique defeat and apply its profile awards as one idempotent operation. */
export function settleUniqueEnemyKill(
  killedIds: Set<number>,
  enemyId: number,
  settle: () => void,
): boolean {
  if (!recordUniqueEnemyKill(killedIds, enemyId)) return false;
  settle();
  return true;
}

/** Gate for the run-end award/finalization block. */
export function claimRunFinalization(state: { finalized: boolean }): boolean {
  if (state.finalized) return false;
  state.finalized = true;
  return true;
}
