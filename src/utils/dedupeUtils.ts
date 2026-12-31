import { MatchFixture, SessionSlot } from '../types';

export interface ImportDiffPreview {
  addedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  replacedCount: number;
}

function norm(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function extractRankLetter(teamName: string): string | null {
  const m = teamName.match(/\b([a-e])\b/i);
  return m ? m[1].toLowerCase() : null;
}

/**
 * Generates a deterministic stable key for a SessionSlot so repeated imports or
 * cloning operations can reliably detect duplicates across dates/pitches/squads.
 */
export function buildSlotStableKey(slot: Partial<SessionSlot>): string {
  const date = norm(slot.date);
  const rangeParts = (slot.timeSlot || '').split(/[–-]/).map((p) => p.trim());
  const start = norm(slot.startTime || rangeParts[0]);
  const end = norm(slot.endTime || rangeParts[1]);
  const sector = norm(slot.isAway ? 'away' : slot.pitchSectorId);
  const group = norm(slot.ageGroupId);
  const subject = norm(slot.opposition || slot.sessionTitle);
  return `${date}|${start}-${end}|${sector}|${group}|${subject}`;
}

/**
 * Generates a deterministic stable key for a MatchFixture.
 * Strictly preserves distinct ranked teams (e.g. "Inter A" vs "Inter B") playing the same club.
 */
export function buildFixtureStableKey(fixture: Partial<MatchFixture>): string {
  const date = norm(fixture.date);
  const opp = norm(fixture.opposition);
  const team = norm(fixture.rankedTeam || fixture.ageGroupOrTeam);
  const rank = extractRankLetter(team);
  const baseTeam = team.replace(/\s+[a-e]\b/i, '').replace(/s$/, '');
  const teamKey = rank ? `${baseTeam}:${rank}` : team;
  return `${date}|${teamKey}|${opp}`;
}

/**
 * Checks whether two fixtures refer to the same real-world match while never
 * colliding distinct ranked squads (e.g. Inter A vs Inter B) against the same opposition.
 */
export function isSameMatchFixture(a: MatchFixture, b: MatchFixture): boolean {
  if (norm(a.date) !== norm(b.date)) return false;

  const oppA = norm(a.opposition);
  const oppB = norm(b.opposition);
  if (oppA !== oppB) return false;

  const teamA = norm(a.rankedTeam || a.ageGroupOrTeam);
  const teamB = norm(b.rankedTeam || b.ageGroupOrTeam);
  if (teamA === teamB) return true;

  const rankA = extractRankLetter(teamA);
  const rankB = extractRankLetter(teamB);
  if (rankA && rankB && rankA !== rankB) return false;

  const baseA = teamA.replace(/\s+[a-e]\b/i, '').replace(/s$/, '');
  const baseB = teamB.replace(/\s+[a-e]\b/i, '').replace(/s$/, '');
  return baseA.length > 2 && baseA === baseB;
}

function mergeSlotRecords(existing: SessionSlot, incoming: SessionSlot): SessionSlot {
  const mergedCoaches =
    incoming.assignedCoachIds.length > 0 ? incoming.assignedCoachIds : existing.assignedCoachIds;
  const mergedDrills =
    incoming.attachedDrillIds.length > 0 ? incoming.attachedDrillIds : existing.attachedDrillIds;
  const mergedNotes = incoming.coachNotes?.trim() ? incoming.coachNotes : existing.coachNotes;
  const mergedChecklist =
    incoming.equipmentChecklist.length > 0
      ? incoming.equipmentChecklist
      : existing.equipmentChecklist;

  return {
    ...existing,
    ...incoming,
    id: existing.id,
    assignedCoachIds: mergedCoaches,
    attachedDrillIds: mergedDrills,
    coachNotes: mergedNotes,
    equipmentChecklist: mergedChecklist,
    postSessionReflection: incoming.postSessionReflection || existing.postSessionReflection,
    stableKey: buildSlotStableKey(incoming),
    source: incoming.source || existing.source,
  };
}

function mergeFixtureRecords(existing: MatchFixture, incoming: MatchFixture): MatchFixture {
  const hasIncomingScore =
    incoming.homeScore !== undefined || incoming.awayScore !== undefined;
  const mergedUmpires =
    incoming.umpires && incoming.umpires.length > 0 ? incoming.umpires : existing.umpires;
  const incomingLead =
    incoming.leadCoachOrManager &&
    incoming.leadCoachOrManager.trim().toUpperCase() !== 'TBC'
      ? incoming.leadCoachOrManager
      : '';
  const mergedLead = incomingLead || existing.leadCoachOrManager || 'TBC';

  return {
    ...existing,
    ...incoming,
    id: existing.id,
    homeScore: hasIncomingScore ? incoming.homeScore : existing.homeScore,
    awayScore: hasIncomingScore ? incoming.awayScore : existing.awayScore,
    result: hasIncomingScore ? incoming.result : existing.result,
    goalscorers: incoming.goalscorers || existing.goalscorers,
    status: hasIncomingScore ? incoming.status : existing.status,
    umpires: mergedUmpires,
    leadCoachOrManager: mergedLead,
    notes: incoming.notes?.trim() ? incoming.notes : existing.notes,
    stableKey: buildFixtureStableKey(incoming),
    source: incoming.source || existing.source,
  };
}

/**
 * Non-destructively deduplicates a SessionSlot array by stableKey, preserving the richer record.
 */
export function dedupeSlots(slots: SessionSlot[]): SessionSlot[] {
  const byKey = new Map<string, SessionSlot>();
  const order: string[] = [];

  for (const slot of slots) {
    const key = buildSlotStableKey(slot);
    const stamped: SessionSlot = { ...slot, stableKey: key };
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, stamped);
      order.push(key);
    } else {
      byKey.set(key, mergeSlotRecords(prev, stamped));
    }
  }

  return order.map((key) => byKey.get(key)!);
}

/**
 * Non-destructively deduplicates a MatchFixture array while preserving distinct ranked teams.
 */
export function dedupeFixtures(fixtures: MatchFixture[]): MatchFixture[] {
  const result: MatchFixture[] = [];

  for (const fix of fixtures) {
    const stamped: MatchFixture = { ...fix, stableKey: buildFixtureStableKey(fix) };
    const existingIdx = result.findIndex((curr) => isSameMatchFixture(curr, stamped));
    if (existingIdx === -1) {
      result.push(stamped);
    } else {
      result[existingIdx] = mergeFixtureRecords(result[existingIdx], stamped);
    }
  }

  return result;
}

/**
 * Merges incoming slots into existing slots for a given date without introducing duplicates.
 */
export function mergeSlotsByStableKey(
  existingSlots: SessionSlot[],
  incomingSlots: SessionSlot[]
): { merged: SessionSlot[]; addedCount: number; updatedCount: number } {
  const next = dedupeSlots(existingSlots);
  const indexByKey = new Map<string, number>();
  next.forEach((s, i) => indexByKey.set(buildSlotStableKey(s), i));

  let addedCount = 0;
  let updatedCount = 0;

  for (const raw of incomingSlots) {
    const key = buildSlotStableKey(raw);
    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      next[existingIdx] = mergeSlotRecords(next[existingIdx], raw);
      updatedCount++;
    } else {
      next.push({ ...raw, stableKey: key });
      indexByKey.set(key, next.length - 1);
      addedCount++;
    }
  }

  return { merged: next, addedCount, updatedCount };
}

/**
 * Computes a pre-commit change preview before importing session slots.
 */
export function previewSlotImportDiff(
  existingSlots: SessionSlot[],
  incomingSlots: SessionSlot[],
  targetDate: string,
  mode: 'replace' | 'merge'
): ImportDiffPreview {
  const dedupedIncoming = dedupeSlots(incomingSlots);
  const skippedDuplicateCount = Math.max(0, incomingSlots.length - dedupedIncoming.length);

  if (mode === 'replace') {
    const replacedCount = existingSlots.filter((s) => s.date === targetDate).length;
    return {
      addedCount: dedupedIncoming.length,
      updatedCount: 0,
      skippedDuplicateCount,
      replacedCount,
    };
  }

  const existingKeys = new Set(existingSlots.map(buildSlotStableKey));
  let addedCount = 0;
  let updatedCount = 0;
  for (const slot of dedupedIncoming) {
    if (existingKeys.has(buildSlotStableKey(slot))) {
      updatedCount++;
    } else {
      addedCount++;
    }
  }

  return { addedCount, updatedCount, skippedDuplicateCount, replacedCount: 0 };
}

/**
 * Computes a pre-commit change preview before importing match fixtures.
 */
export function previewFixtureImportDiff(
  existingFixtures: MatchFixture[],
  incomingFixtures: MatchFixture[],
  mode: 'replace' | 'merge'
): ImportDiffPreview {
  const dedupedIncoming = dedupeFixtures(incomingFixtures);
  const skippedDuplicateCount = Math.max(0, incomingFixtures.length - dedupedIncoming.length);

  if (mode === 'replace') {
    return {
      addedCount: dedupedIncoming.length,
      updatedCount: 0,
      skippedDuplicateCount,
      replacedCount: existingFixtures.length,
    };
  }

  let addedCount = 0;
  let updatedCount = 0;
  for (const fix of dedupedIncoming) {
    const exists = existingFixtures.some((curr) => isSameMatchFixture(curr, fix));
    if (exists) {
      updatedCount++;
    } else {
      addedCount++;
    }
  }

  return { addedCount, updatedCount, skippedDuplicateCount, replacedCount: 0 };
}
