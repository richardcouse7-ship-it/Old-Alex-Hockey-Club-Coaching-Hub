import { AppState } from './types';
import {
  AppNotification,
  Coach,
  EapConfig,
  KitInventoryState,
  MatchFixture,
  PitchSector,
  ScheduleConflict,
  SectorGearAllocation,
  SessionSlot,
  UnifiedAlert,
} from '../types';
import { isAwaySession } from '../utils/awayFixtureUtils';

const DEFAULT_MATCH_DURATION_MINUTES = 75;

/**
 * Parses a "HH:MM" wall-clock time string into minutes since midnight.
 */
export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours > 23 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

/**
 * Resolves a session slot's [startMinutes, endMinutes] interval.
 */
export function getSlotIntervalMinutes(slot: SessionSlot): [number, number] | null {
  let start = parseTimeToMinutes(slot.startTime);
  let end = parseTimeToMinutes(slot.endTime);

  if ((start === null || end === null) && slot.timeSlot) {
    const parts = slot.timeSlot.split(/[–-]/).map((p) => p.trim());
    if (start === null) start = parseTimeToMinutes(parts[0]);
    if (end === null) end = parseTimeToMinutes(parts[1]);
  }

  if (start === null) return null;
  if (end === null || end <= start) {
    end = start + DEFAULT_MATCH_DURATION_MINUTES;
  }
  return [start, end];
}

/**
 * Resolves a match fixture's [startMinutes, endMinutes] interval.
 */
export function getFixtureIntervalMinutes(
  fixture: MatchFixture,
  durationMinutes = DEFAULT_MATCH_DURATION_MINUTES
): [number, number] | null {
  const start = parseTimeToMinutes(fixture.pushbackTime);
  if (start === null) return null;
  return [start, start + durationMinutes];
}

/**
 * True when two half-open intervals [aStart, aEnd) and [bStart, bEnd) overlap.
 * Adjacent back-to-back sessions (e.g. 10:45–12:00 and 12:00–13:15) do NOT overlap.
 */
export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Expands a pitchSectorId or venue label into the Milltown sector IDs it physically occupies.
 * - Away sessions strictly return [] (Away-Session Contract).
 * - Full-pitch bookings expand to both halves (Pitch 1 Full -> p1n & p1s; Pitch 2 Full -> p2n & p2s).
 */
export function getOccupiedMilltownSectors(
  pitchSectorId?: string,
  venue?: string,
  isAway = false
): string[] {
  if (isAway) return [];
  const rawSector = (pitchSectorId || '').trim().toLowerCase();
  if (rawSector === 'away') return [];

  if (rawSector === 'p1-full' || rawSector === 'pitch 1 full' || rawSector === 'p1') {
    return ['p1n', 'p1s'];
  }
  if (rawSector === 'p2-full' || rawSector === 'pitch 2 full' || rawSector === 'p2') {
    return ['p2n', 'p2s'];
  }

  const venueLower = (venue || '').toLowerCase();
  if (venueLower.includes('pitch 1') && venueLower.includes('full')) {
    return ['p1n', 'p1s'];
  }
  if (venueLower.includes('pitch 2') && venueLower.includes('full')) {
    return ['p2n', 'p2s'];
  }

  if (rawSector) {
    return [rawSector];
  }

  if (venueLower.includes('pitch 1 north') || venueLower.includes('p1n')) return ['p1n'];
  if (venueLower.includes('pitch 1 south') || venueLower.includes('p1s')) return ['p1s'];
  if (venueLower.includes('pitch 2 north') || venueLower.includes('p2n')) return ['p2n'];
  if (venueLower.includes('pitch 2 south') || venueLower.includes('p2s')) return ['p2s'];
  if (venueLower.includes('pitch 3') || venueLower.includes('p3')) return ['p3'];
  if (venueLower.includes('pitch 1') || venueLower.includes('milltown')) return ['p1n', 'p1s'];
  if (venueLower.includes('pitch 2')) return ['p2n', 'p2s'];

  return [];
}

/**
 * Returns true when a Milltown timetable slot represents the given Home MatchFixture
 * (either explicitly linked via fixtureId, or matching date, start time, sector, and team/match title).
 */
function isSlotRepresentingFixture(fixture: MatchFixture, slot: SessionSlot): boolean {
  if (!fixture.isHome || slot.date !== fixture.date || isAwaySession(slot)) {
    return false;
  }
  if (slot.fixtureId && slot.fixtureId === fixture.id) {
    return true;
  }

  const fixtureStart = parseTimeToMinutes(fixture.pushbackTime);
  const slotInterval = getSlotIntervalMinutes(slot);
  if (fixtureStart === null || !slotInterval || slotInterval[0] !== fixtureStart) {
    return false;
  }

  const fixtureSectors = getOccupiedMilltownSectors(fixture.pitchSectorId, fixture.venue, false);
  const slotSectors = getOccupiedMilltownSectors(slot.pitchSectorId, slot.venueName, false);
  if (fixtureSectors.length === 0 || !slotSectors.some((sec) => fixtureSectors.includes(sec))) {
    return false;
  }

  const teamLabel = (fixture.rankedTeam || fixture.ageGroupOrTeam || '').trim().toLowerCase();
  const titleLower = (slot.sessionTitle || '').toLowerCase();
  const groupLower = (slot.ageGroupId || '').toLowerCase();
  const oppFirstToken = (fixture.opposition || '').trim().toLowerCase().split(/\s+/)[0] || '';

  const looksLikeFixtureTitle =
    titleLower.includes('match') ||
    titleLower.includes('blitz') ||
    titleLower.includes(' v ') ||
    titleLower.includes('vs') ||
    (oppFirstToken.length >= 3 && titleLower.includes(oppFirstToken));

  if (teamLabel && titleLower.includes(teamLabel) && looksLikeFixtureTitle) {
    return true;
  }
  if (
    teamLabel &&
    teamLabel === groupLower &&
    (titleLower.includes('match') || titleLower.includes('blitz'))
  ) {
    return true;
  }

  return false;
}

/**
 * Computes the overlap duration in minutes between two session slots.
 */
function getOverlapMinutes(a: SessionSlot, b: SessionSlot): number {
  const intervalA = getSlotIntervalMinutes(a);
  const intervalB = getSlotIntervalMinutes(b);
  if (intervalA && intervalB) {
    return Math.max(0, Math.min(intervalA[1], intervalB[1]) - Math.max(intervalA[0], intervalB[0]));
  }
  return a.timeSlot.trim() === b.timeSlot.trim() ? 60 : 0;
}

/**
 * Detects legitimate split-squad labels from a slot title (e.g. "Inter A", "Minor C", "Group 1").
 */
function extractSubSquadLabel(slot: SessionSlot): string | null {
  const title = slot.sessionTitle || '';
  const teamMatch = title.match(
    /\b(?:inters?|minors?|1st\s*years?|[1-6](?:st|nd|rd|th)\s*class|pen)\s+([a-f])\b/i
  );
  if (teamMatch) {
    return `team-${teamMatch[1].toLowerCase()}`;
  }
  const groupMatch = title.match(/\b(?:group|squad|team)\s*(\d+|[a-f])\b/i);
  if (groupMatch) {
    return `group-${groupMatch[1].toLowerCase()}`;
  }
  return null;
}

function formatSlotLocationLabel(slot: SessionSlot): string {
  if (isAwaySession(slot)) {
    return slot.venueName ? `Away (${slot.venueName})` : 'Away';
  }
  return slot.pitchSectorId.toUpperCase();
}

/**
 * Detects clashes between Home MatchFixtures and Milltown training slots on a given date.
 * Strictly honors the Away-Session Contract (away slots never clash with Milltown pitches),
 * enforces full-pitch match coverage (Pitch 1 Full covers both P1N & P1S), skips a fixture's
 * own representing timetable slot, and uses the matched slot's actual interval when available.
 */
export function computeFixturePitchClashes(
  fixtures: MatchFixture[],
  slots: SessionSlot[],
  selectedDate: string
): { fixture: MatchFixture; conflictingSlot: SessionSlot; matchedSlotId?: string }[] {
  const clashes: { fixture: MatchFixture; conflictingSlot: SessionSlot; matchedSlotId?: string }[] = [];
  const homeSlotsForDate = slots.filter(
    (slot) => slot.date === selectedDate && !isAwaySession(slot)
  );

  for (const fixture of fixtures) {
    if (!fixture.isHome || fixture.date !== selectedDate || fixture.status === 'Postponed') {
      continue;
    }

    const matchedSlot = homeSlotsForDate.find((slot) => isSlotRepresentingFixture(fixture, slot));
    const fixtureInterval =
      (matchedSlot ? getSlotIntervalMinutes(matchedSlot) : null) ??
      getFixtureIntervalMinutes(fixture);
    if (!fixtureInterval) continue;

    const fixtureSectors = getOccupiedMilltownSectors(
      fixture.pitchSectorId,
      fixture.venue,
      false
    );
    if (fixtureSectors.length === 0) continue;

    for (const slot of homeSlotsForDate) {
      if (matchedSlot && slot.id === matchedSlot.id) continue;

      const slotInterval = getSlotIntervalMinutes(slot);
      if (!slotInterval) continue;
      if (!intervalsOverlap(fixtureInterval[0], fixtureInterval[1], slotInterval[0], slotInterval[1])) {
        continue;
      }

      const slotSectors = getOccupiedMilltownSectors(slot.pitchSectorId, slot.venueName, false);
      const sharesPitch = slotSectors.some((sec) => fixtureSectors.includes(sec));
      if (sharesPitch) {
        clashes.push({ fixture, conflictingSlot: slot, matchedSlotId: matchedSlot?.id });
      }
    }
  }

  return clashes;
}

let lastConflictsSlots: SessionSlot[] | null = null;
let lastConflictsCoaches: Coach[] | null = null;
let lastConflictsFixtures: MatchFixture[] | null = null;
let lastConflictsDate: string | null = null;
let cachedConflicts: ScheduleConflict[] = [];

function computeConflicts(state: AppState): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const targetDate = state.selectedDate;
  const dateSlots = targetDate
    ? state.slots.filter((s) => s.date === targetDate)
    : state.slots;
  const coaches = state.coaches;
  const fixtures = state.fixtures || [];

  // 1. Check for unassigned slots on the active date (soft warning / attention item)
  for (const slot of dateSlots) {
    if (slot.assignedCoachIds.length === 0) {
      const location = formatSlotLocationLabel(slot);
      conflicts.push({
        id: `conflict-unassigned-${slot.id}`,
        type: 'NO_COACH_ASSIGNED',
        severity: 'medium',
        title: `Uncovered Slot: ${slot.ageGroupId}`,
        description: `No coach assigned for ${slot.ageGroupId} (${slot.sessionTitle}) at ${slot.timeSlot} on ${location}.`,
        slotIds: [slot.id],
        timeSlot: slot.timeSlot,
        affectedPitchSectorId: slot.pitchSectorId,
      });
    }
  }

  // 2. Check for overlapping coach double-bookings, Milltown sector collisions, and same-group overlaps
  const seenCoachPairs = new Set<string>();
  const seenSectorCollisions = new Set<string>();
  const collidingSlotPairs = new Set<string>();

  for (let i = 0; i < dateSlots.length; i++) {
    const slotA = dateSlots[i];
    for (let j = i + 1; j < dateSlots.length; j++) {
      const slotB = dateSlots[j];
      if (slotA.date !== slotB.date) continue;

      const overlapMins = getOverlapMinutes(slotA, slotB);
      if (overlapMins <= 0) continue;

      const sortedSlotPair = [slotA.id, slotB.id].sort().join(':');
      const label =
        slotA.timeSlot === slotB.timeSlot
          ? slotA.timeSlot
          : `${slotA.timeSlot} / ${slotB.timeSlot}`;
      const locA = formatSlotLocationLabel(slotA);
      const locB = formatSlotLocationLabel(slotB);

      // 2a. Coach double-booking (hard clash if > 15m overlap; soft changeover warning if <= 15m)
      for (const coachId of slotA.assignedCoachIds) {
        if (!slotB.assignedCoachIds.includes(coachId)) continue;
        const pairKey = `${coachId}:${sortedSlotPair}`;
        if (seenCoachPairs.has(pairKey)) continue;
        seenCoachPairs.add(pairKey);

        const coach = coaches.find((c) => c.id === coachId);
        const coachName = coach?.name || 'Coach';
        const isHard = overlapMins > 15;
        conflicts.push({
          id: `conflict-coach-${coachId}-${slotA.id}-${slotB.id}`,
          type: 'COACH_DOUBLE_BOOKED',
          severity: isHard ? 'high' : 'medium',
          title: isHard
            ? `Double-Booked Coach: ${coachName}`
            : `Coach Changeover Overlap: ${coachName}`,
          description: isHard
            ? `${coachName} is scheduled across overlapping sessions (${slotA.ageGroupId} on ${locA} & ${slotB.ageGroupId} on ${locB}) during ${label} (${overlapMins}m overlap).`
            : `${coachName} has a ${overlapMins}m changeover overlap between ${slotA.ageGroupId} (${locA}, ${slotA.timeSlot}) and ${slotB.ageGroupId} (${locB}, ${slotB.timeSlot}).`,
          slotIds: [slotA.id, slotB.id],
          timeSlot: label,
          affectedCoachId: coachId,
        });
      }

      // 2b. Check for Milltown pitch sector collisions (strictly excluding Away sessions)
      let sharesSector = false;
      if (!isAwaySession(slotA) && !isAwaySession(slotB)) {
        const sectorsA = getOccupiedMilltownSectors(slotA.pitchSectorId, slotA.venueName, false);
        const sectorsB = getOccupiedMilltownSectors(slotB.pitchSectorId, slotB.venueName, false);
        const collidingSectors = sectorsA.filter((sec) => sectorsB.includes(sec));

        for (const sectorId of collidingSectors) {
          sharesSector = true;
          collidingSlotPairs.add(sortedSlotPair);
          const collisionKey = `${sectorId}:${sortedSlotPair}`;
          if (seenSectorCollisions.has(collisionKey)) continue;
          seenSectorCollisions.add(collisionKey);

          conflicts.push({
            id: `conflict-sector-${sectorId}-${slotA.id}-${slotB.id}`,
            type: 'PITCH_OVERBOOKED',
            severity: 'high',
            title: `Pitch Collision: Sector ${sectorId.toUpperCase()}`,
            description: `Sector ${sectorId.toUpperCase()} has overlapping sessions (${slotA.sessionTitle} & ${slotB.sessionTitle}) during ${label}.`,
            slotIds: [slotA.id, slotB.id],
            timeSlot: label,
            affectedPitchSectorId: sectorId,
          });
        }
      }

      // 2c. Same non-split group scheduled in two places at overlapping times
      if (slotA.ageGroupId === slotB.ageGroupId && !sharesSector && !collidingSlotPairs.has(sortedSlotPair)) {
        const subA = extractSubSquadLabel(slotA);
        const subB = extractSubSquadLabel(slotB);
        const isLegitSplitSquad = Boolean(subA && subB && subA !== subB);
        if (!isLegitSplitSquad) {
          conflicts.push({
            id: `conflict-group-${sortedSlotPair}`,
            type: 'SAME_GROUP_OVERLAP',
            severity: 'high',
            title: `Same-Group Overlap: ${slotA.ageGroupId}`,
            description: `${slotA.ageGroupId} is scheduled in two overlapping sessions (${slotA.sessionTitle} on ${locA}, ${slotA.timeSlot} & ${slotB.sessionTitle} on ${locB}, ${slotB.timeSlot}).`,
            slotIds: [slotA.id, slotB.id],
            timeSlot: label,
            affectedPitchSectorId: slotA.pitchSectorId,
          });
        }
      }
    }
  }

  // 3. Check for Home Match Fixture vs Milltown training slot clashes (including Full-Pitch expansion)
  if (targetDate && fixtures.length > 0) {
    const fixtureClashes = computeFixturePitchClashes(fixtures, dateSlots, targetDate);
    for (const { fixture, conflictingSlot, matchedSlotId } of fixtureClashes) {
      if (matchedSlotId) {
        const fixtureSectors = getOccupiedMilltownSectors(
          fixture.pitchSectorId,
          fixture.venue,
          false
        );
        const slotSectors = getOccupiedMilltownSectors(
          conflictingSlot.pitchSectorId,
          conflictingSlot.venueName,
          false
        );
        const overlappingSectors = fixtureSectors.filter((sec) => slotSectors.includes(sec));
        const pairKey = [matchedSlotId, conflictingSlot.id].sort().join(':');
        const alreadyReported =
          overlappingSectors.length > 0 &&
          overlappingSectors.every((sec) => seenSectorCollisions.has(`${sec}:${pairKey}`));
        if (alreadyReported) continue;
      }

      conflicts.push({
        id: `conflict-fixture-${fixture.id}-${conflictingSlot.id}`,
        type: 'PITCH_OVERBOOKED',
        severity: 'high',
        title: `Match vs Training Clash: ${fixture.ageGroupOrTeam}`,
        description: `Home match ${fixture.ageGroupOrTeam} vs ${fixture.opposition} (${fixture.pushbackTime}, ${fixture.venue}) overlaps ${conflictingSlot.ageGroupId} on ${conflictingSlot.pitchSectorId.toUpperCase()} (${conflictingSlot.timeSlot}).`,
        slotIds: [conflictingSlot.id],
        timeSlot: conflictingSlot.timeSlot,
        affectedPitchSectorId: conflictingSlot.pitchSectorId,
      });
    }
  }

  return conflicts;
}

/**
 * Computes date-scoped timetable & fixture conflicts with snapshot cache to avoid infinite re-renders
 */
export function selectConflicts(state: AppState): ScheduleConflict[] {
  if (
    state.slots === lastConflictsSlots &&
    state.coaches === lastConflictsCoaches &&
    state.fixtures === lastConflictsFixtures &&
    state.selectedDate === lastConflictsDate
  ) {
    return cachedConflicts;
  }
  lastConflictsSlots = state.slots;
  lastConflictsCoaches = state.coaches;
  lastConflictsFixtures = state.fixtures;
  lastConflictsDate = state.selectedDate;
  cachedConflicts = computeConflicts(state);
  return cachedConflicts;
}

let lastUtilSlots: SessionSlot[] | null = null;
let lastUtilDate: string | null = null;
let lastUtilSectors: PitchSector[] | null = null;
let cachedUtilization: {
  sectorStats: {
    sectorId: string;
    sectorCode: string;
    sectorName: string;
    occupiedSlots: number;
    totalSlots: number;
    percentage: number;
  }[];
  totalOccupied: number;
  totalPossible: number;
  overallPercentage: number;
} | null = null;

function computeUtilization(state: AppState) {
  const slotsForDate = state.slots.filter((s) => s.date === state.selectedDate);
  const totalStandardSlotsPerSector = 4;

  const sectorStats = state.sectors.map((sector) => {
    const occupiedSlots = slotsForDate.filter(
      (s) =>
        !isAwaySession(s) &&
        s.pitchSectorId.toLowerCase() === sector.id.toLowerCase()
    ).length;

    const percentage = Math.min(
      100,
      Math.round((occupiedSlots / totalStandardSlotsPerSector) * 100)
    );

    return {
      sectorId: sector.id,
      sectorCode: sector.code,
      sectorName: sector.name,
      occupiedSlots,
      totalSlots: totalStandardSlotsPerSector,
      percentage,
    };
  });

  const totalOccupied = sectorStats.reduce((sum, s) => sum + s.occupiedSlots, 0);
  const totalPossible = sectorStats.length * totalStandardSlotsPerSector;
  const overallPercentage =
    totalPossible > 0 ? Math.round((totalOccupied / totalPossible) * 100) : 0;

  return {
    sectorStats,
    totalOccupied,
    totalPossible,
    overallPercentage,
  };
}

/**
 * Calculates Sunday pitch utilization metric with snapshot cache
 */
export function selectUtilization(state: AppState) {
  if (
    state.slots === lastUtilSlots &&
    state.selectedDate === lastUtilDate &&
    state.sectors === lastUtilSectors &&
    cachedUtilization !== null
  ) {
    return cachedUtilization;
  }
  lastUtilSlots = state.slots;
  lastUtilDate = state.selectedDate;
  lastUtilSectors = state.sectors;
  cachedUtilization = computeUtilization(state);
  return cachedUtilization;
}

/**
 * Selects unread notification count
 */
export function selectUnreadNotificationsCount(state: AppState): number {
  return state.notifications.filter((n) => !n.read).length;
}

let lastDateSlots: SessionSlot[] | null = null;
let lastDate: string | null = null;
let cachedDateSlots: SessionSlot[] = [];

/**
 * Selects all slots for the active selectedDate with snapshot cache
 */
export function selectSlotsForCurrentDate(state: AppState): SessionSlot[] {
  if (state.slots === lastDateSlots && state.selectedDate === lastDate) {
    return cachedDateSlots;
  }
  lastDateSlots = state.slots;
  lastDate = state.selectedDate;
  cachedDateSlots = state.slots.filter((s) => s.date === state.selectedDate);
  return cachedDateSlots;
}

/**
 * Selects the currently inspected slot in drawer
 */
export function selectSelectedSlot(state: AppState): SessionSlot | null {
  if (!state.selectedSlotId) return null;
  return state.slots.find((s) => s.id === state.selectedSlotId) || null;
}

let lastAlertsConflicts: ScheduleConflict[] | null = null;
let lastAlertsNotifs: AppNotification[] | null = null;
let lastAlertsKit: KitInventoryState | null = null;
let lastAlertsGear: SectorGearAllocation[] | null = null;
let lastAlertsEap: EapConfig | null = null;
let lastAlertsDate: string | null = null;
let cachedUnifiedAlerts: UnifiedAlert[] = [];

/**
 * Unified Alerting Model combining live selected-date conflicts, kit low-stock & missing-kit
 * reports, unreturned gear bags, unverified EAP contacts/AED, and stored broadcast notifications.
 * Strictly memoized for React 19 useSyncExternalStore referential stability.
 */
export function selectUnifiedAlerts(state: AppState): UnifiedAlert[] {
  const conflicts = selectConflicts(state);
  const notifs = state.notifications;
  const kit = state.kitInventory;
  const gear = state.sectorGear;
  const eap = state.eapConfig;
  const date = state.selectedDate;

  if (
    conflicts === lastAlertsConflicts &&
    notifs === lastAlertsNotifs &&
    kit === lastAlertsKit &&
    gear === lastAlertsGear &&
    eap === lastAlertsEap &&
    date === lastAlertsDate
  ) {
    return cachedUnifiedAlerts;
  }

  const alerts: UnifiedAlert[] = [];

  // 1. Unverified EAP club contacts / AED warning
  if (eap) {
    const unverifiedContacts = eap.contacts.filter((c) => !c.isVerified).length;
    const aedUnverified = !eap.aedVerified;
    if (unverifiedContacts > 0 || aedUnverified) {
      const parts: string[] = [];
      if (unverifiedContacts > 0) parts.push(`${unverifiedContacts} club contact${unverifiedContacts === 1 ? '' : 's'}`);
      if (aedUnverified) parts.push('AED location/access');
      alerts.push({
        id: 'alert-eap-unverified',
        source: 'eap',
        severity: 'critical',
        title: 'Emergency EAP Requires Verification',
        message: `Verify ${parts.join(' and ')} before relying on fast-dial pitchside.`,
        timestamp: 'Safety Check',
        read: false,
        actionTab: 'emergency',
      });
    }
  }

  // 2. Live selected-date timetable & fixture conflicts
  for (const conflict of conflicts) {
    alerts.push({
      id: `alert-${conflict.id}`,
      source: 'conflict',
      severity: conflict.severity === 'high' ? 'critical' : 'warning',
      title: conflict.title,
      message: conflict.description,
      timestamp: conflict.timeSlot || date,
      read: false,
      actionTab: conflict.id.startsWith('conflict-fixture-') ? 'fixtures' : 'timetable',
    });
  }

  // 3. Kit Shed low-stock ice packs & unresolved missing/damaged kit reports
  if (kit) {
    if (kit.icePacks <= kit.icePackLowThreshold) {
      alerts.push({
        id: 'alert-kit-icepacks-low',
        source: 'kit',
        severity: kit.icePacks === 0 ? 'critical' : 'warning',
        title: kit.icePacks === 0 ? 'Ice Packs Unstocked / Empty' : 'Low Ice Pack Stock',
        message: `${kit.icePacks} ice pack${kit.icePacks === 1 ? '' : 's'} logged in freezer (threshold: ${kit.icePackLowThreshold}). Confirm stock in Kit Shed.`,
        timestamp: 'Kit Shed',
        read: false,
        actionTab: 'kitshed',
      });
    }

    for (const report of kit.missingKitReports) {
      if (report.resolved) continue;
      alerts.push({
        id: `alert-kit-report-${report.id}`,
        source: 'kit',
        severity: 'warning',
        title: `Missing/Damaged Kit: ${report.ageGroupId}`,
        message: report.description,
        timestamp: report.date,
        read: false,
        actionTab: 'kitshed',
      });
    }
  }

  // 4. Unreturned sector gear bags
  if (Array.isArray(gear)) {
    const unreturned = gear.filter((g) => !g.isReturned);
    if (unreturned.length > 0) {
      alerts.push({
        id: 'alert-gear-unreturned',
        source: 'kit',
        severity: 'info',
        title: `${unreturned.length} Sector Gear Bag${unreturned.length === 1 ? '' : 's'} Out on Pitch`,
        message: `Unreturned: ${unreturned.map((g) => g.sectorCode).join(', ')}. Confirm shed lockup after training.`,
        timestamp: date,
        read: false,
        actionTab: 'kitshed',
      });
    }
  }

  // 5. Stored notifications / broadcasts
  for (const notif of notifs) {
    alerts.push({
      id: `alert-notif-${notif.id}`,
      source: 'notification',
      severity: notif.type === 'urgent' ? 'critical' : notif.type === 'pitch_change' ? 'warning' : 'info',
      title: notif.title,
      message: notif.message,
      timestamp: notif.timestamp,
      read: notif.read,
      actionTab: notif.slotId ? 'timetable' : undefined,
      notificationId: notif.id,
    });
  }

  lastAlertsConflicts = conflicts;
  lastAlertsNotifs = notifs;
  lastAlertsKit = kit;
  lastAlertsGear = gear;
  lastAlertsEap = eap;
  lastAlertsDate = date;
  cachedUnifiedAlerts = alerts;
  return cachedUnifiedAlerts;
}

/**
 * Counts all active unread alerts (live conflicts, safety/kit warnings, and unread broadcasts).
 */
export function selectActiveAlertsCount(state: AppState): number {
  return selectUnifiedAlerts(state).filter((a) => !a.read).length;
}
