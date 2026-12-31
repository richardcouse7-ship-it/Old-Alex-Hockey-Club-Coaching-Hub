import { describe, expect, it } from 'vitest';
import {
  buildFixtureStableKey,
  buildSlotStableKey,
  dedupeFixtures,
  dedupeSlots,
  isSameMatchFixture,
  mergeSlotsByStableKey,
  previewFixtureImportDiff,
  previewSlotImportDiff,
} from '../dedupeUtils';
import { MatchFixture, SessionSlot } from '../../types';

const makeSlot = (overrides: Partial<SessionSlot> = {}): SessionSlot => ({
  id: 's1',
  date: '2027-01-10',
  timeSlot: '10:45–12:00',
  startTime: '10:45',
  endTime: '12:00',
  pitchSectorId: 'p1n',
  ageGroupId: '3rd Class',
  pathway: 'Foundation',
  assignedCoachIds: ['coach-1'],
  sessionTitle: 'Core Skills',
  sessionPurpose: 'Passing',
  coachNotes: '',
  attachedDrillIds: ['drill-1'],
  equipmentChecklist: [],
  status: 'Ready',
  ...overrides,
});

const makeFixture = (overrides: Partial<MatchFixture> = {}): MatchFixture => ({
  id: 'f1',
  date: '2027-01-10',
  pushbackTime: '11:00',
  ageGroupOrTeam: 'Inter A',
  rankedTeam: 'Inter A',
  competition: 'Leinster Inter League',
  opposition: 'Railway Union',
  isHome: true,
  venue: 'Milltown Pitch 1',
  leadCoachOrManager: 'TBC',
  umpires: [],
  status: 'Scheduled',
  ...overrides,
});

describe('dedupeUtils', () => {
  it('builds deterministic stable keys for slots and fixtures', () => {
    expect(buildSlotStableKey(makeSlot())).toBe(
      buildSlotStableKey(makeSlot({ id: 'different-id' }))
    );
    expect(buildFixtureStableKey(makeFixture({ rankedTeam: 'Inter A' }))).not.toBe(
      buildFixtureStableKey(makeFixture({ rankedTeam: 'Inter B', ageGroupOrTeam: 'Inter B' }))
    );
  });

  it('dedupes identical slots while keeping richer coach/drill/note metadata', () => {
    const deduped = dedupeSlots([
      makeSlot({ id: 's1', assignedCoachIds: [], attachedDrillIds: [], coachNotes: '' }),
      makeSlot({
        id: 's2',
        assignedCoachIds: ['coach-2'],
        attachedDrillIds: ['drill-5'],
        coachNotes: 'Bring bibs',
      }),
    ]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('s1');
    expect(deduped[0].assignedCoachIds).toEqual(['coach-2']);
    expect(deduped[0].attachedDrillIds).toEqual(['drill-5']);
    expect(deduped[0].coachNotes).toBe('Bring bibs');
  });

  it('never collides Inter A and Inter B playing the same club on the same date', () => {
    const a = makeFixture({ id: 'fa', rankedTeam: 'Inter A', ageGroupOrTeam: 'Inter A' });
    const b = makeFixture({ id: 'fb', rankedTeam: 'Inter B', ageGroupOrTeam: 'Inter B' });
    expect(isSameMatchFixture(a, b)).toBe(false);
    expect(dedupeFixtures([a, b])).toHaveLength(2);
  });

  it('preserves scores, umpires, and named lead coach when deduping fixtures', () => {
    const merged = dedupeFixtures([
      makeFixture({
        id: 'f1',
        homeScore: 2,
        awayScore: 1,
        result: '2-1',
        umpires: ['Umpire One'],
        leadCoachOrManager: 'Coach Lead',
        status: 'Completed',
      }),
      makeFixture({
        id: 'f2',
        homeScore: undefined,
        awayScore: undefined,
        umpires: [],
        leadCoachOrManager: 'TBC',
        status: 'Scheduled',
      }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].result).toBe('2-1');
    expect(merged[0].umpires).toEqual(['Umpire One']);
    expect(merged[0].leadCoachOrManager).toBe('Coach Lead');
  });

  it('computes pre-commit diffs for slots and fixtures', () => {
    const existingSlots = [makeSlot({ id: 's1' })];
    const incomingSlots = [
      makeSlot({ id: 'dup1' }),
      makeSlot({ id: 'dup2' }),
      makeSlot({ id: 'new1', ageGroupId: '4th Class' }),
    ];
    const slotDiff = previewSlotImportDiff(existingSlots, incomingSlots, '2027-01-10', 'merge');
    expect(slotDiff).toEqual({
      addedCount: 1,
      updatedCount: 1,
      skippedDuplicateCount: 1,
      replacedCount: 0,
    });

    const merged = mergeSlotsByStableKey(existingSlots, incomingSlots);
    expect(merged.merged).toHaveLength(2);

    const fixDiff = previewFixtureImportDiff([makeFixture()], [makeFixture(), makeFixture({ rankedTeam: 'Inter B', ageGroupOrTeam: 'Inter B' })], 'merge');
    expect(fixDiff.addedCount).toBe(1);
    expect(fixDiff.updatedCount).toBe(1);
  });
});
