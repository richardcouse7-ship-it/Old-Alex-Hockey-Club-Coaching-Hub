import { describe, it, expect } from 'vitest';
import {
  selectSlotsForCurrentDate,
  selectConflicts,
  selectUtilization,
  selectSelectedSlot,
  selectUnreadNotificationsCount,
  computeFixturePitchClashes,
} from '../selectors';
import { AppState } from '../types';
import { Coach, MatchFixture, PitchSector, SessionSlot } from '../../types';
import {
  COACHES,
  INITIAL_FIXTURES,
  INITIAL_SESSION_SLOTS,
  PITCH_SECTORS,
} from '../../data/initialData';

describe('Selector Referential Stability & Calculations', () => {
  const mockSectors: PitchSector[] = [
    {
      id: 'p1n',
      code: 'P1N',
      name: 'Pitch 1 North',
      description: 'Main Turf',
      pitch: 'Pitch 1',
      side: 'North',
    },
    {
      id: 'p1s',
      code: 'P1S',
      name: 'Pitch 1 South',
      description: 'South Turf',
      pitch: 'Pitch 1',
      side: 'South',
    },
  ];

  const mockCoaches: Coach[] = [
    {
      id: 'c-1',
      name: 'Richard Couse',
      role: 'Director of Coaching',
      phone: '0871234567',
      email: 'rc@oldalex.ie',
      accentColor: '#9333ea',
      initials: 'RC',
      isActive: true,
    },
    {
      id: 'c-2',
      name: 'Jessica Walsh',
      role: 'Foundation Lead',
      phone: '0877654321',
      email: 'jw@oldalex.ie',
      accentColor: '#10b981',
      initials: 'JW',
      isActive: true,
    },
  ];

  const slotA: SessionSlot = {
    id: 's-1',
    date: '2026-09-13',
    timeSlot: '09:30–11:00',
    startTime: '09:30',
    endTime: '11:00',
    pitchSectorId: 'p1n',
    ageGroupId: '1st Class',
    pathway: 'Foundation',
    assignedCoachIds: ['c-1'],
    sessionTitle: 'Session 1',
    sessionPurpose: 'Purpose',
    coachNotes: 'Notes',
    attachedDrillIds: [],
    equipmentChecklist: [],
    status: 'Ready',
  };

  const slotB: SessionSlot = {
    id: 's-2',
    date: '2026-09-13',
    timeSlot: '09:30–11:00',
    startTime: '09:30',
    endTime: '11:00',
    pitchSectorId: 'p1s',
    ageGroupId: '2nd Class',
    pathway: 'Foundation',
    assignedCoachIds: [], // Unassigned -> triggers NO_COACH_ASSIGNED conflict
    sessionTitle: 'Session 2',
    sessionPurpose: 'Purpose',
    coachNotes: 'Notes',
    attachedDrillIds: [],
    equipmentChecklist: [],
    status: 'Needs Coach',
  };

  const slotDifferentDate: SessionSlot = {
    id: 's-3',
    date: '2026-09-20',
    timeSlot: '11:00–12:15',
    startTime: '11:00',
    endTime: '12:15',
    pitchSectorId: 'p1n',
    ageGroupId: '3rd Class',
    pathway: 'Development',
    assignedCoachIds: ['c-2'],
    sessionTitle: 'Session 3',
    sessionPurpose: 'Purpose',
    coachNotes: 'Notes',
    attachedDrillIds: [],
    equipmentChecklist: [],
    status: 'Ready',
  };

  const baseState: Partial<AppState> = {
    slots: [slotA, slotB, slotDifferentDate],
    coaches: mockCoaches,
    sectors: mockSectors,
    selectedDate: '2026-09-13',
    selectedSlotId: 's-1',
    notifications: [
      {
        id: 'n-1',
        title: 'Alert',
        message: 'Weather warning',
        type: 'urgent',
        timestamp: new Date().toISOString(),
        date: '2026-09-13',
        read: false,
      },
      {
        id: 'n-2',
        title: 'Info',
        message: 'Pitch open',
        type: 'schedule_update',
        timestamp: new Date().toISOString(),
        date: '2026-09-13',
        read: true,
      },
    ],
  };

  it('selectSlotsForCurrentDate filters slots correctly and maintains referential stability', () => {
    const res1 = selectSlotsForCurrentDate(baseState as AppState);
    expect(res1.length).toBe(2);
    expect(res1.map((s) => s.id)).toEqual(['s-1', 's-2']);

    // Call again with identical state -> must return the exact same array reference (===)
    const res2 = selectSlotsForCurrentDate(baseState as AppState);
    expect(res1).toBe(res2);
  });

  it('selectConflicts identifies conflicts and maintains referential stability when inputs are unchanged', () => {
    const conflicts1 = selectConflicts(baseState as AppState);
    expect(conflicts1.length).toBeGreaterThanOrEqual(1);

    // slotB has no coaches assigned
    const unassigned = conflicts1.find((c) => c.type === 'NO_COACH_ASSIGNED');
    expect(unassigned).toBeDefined();
    expect(unassigned?.slotIds).toContain('s-2');

    // Second call with same state -> must return identical reference to avoid React 19 infinite loop
    const conflicts2 = selectConflicts(baseState as AppState);
    expect(conflicts1).toBe(conflicts2);
  });

  it('selectUtilization calculates metrics and maintains referential stability when inputs are unchanged', () => {
    const util1 = selectUtilization(baseState as AppState);
    expect(util1.sectorStats.length).toBe(mockSectors.length);
    expect(util1.totalOccupied).toBe(2);
    expect(util1.overallPercentage).toBeGreaterThan(0);

    // Second call with identical state -> must return identical reference to avoid React 19 infinite loop
    const util2 = selectUtilization(baseState as AppState);
    expect(util1).toBe(util2);
  });

  it('selectSelectedSlot returns the active slot reference or null if unselected', () => {
    const slot = selectSelectedSlot(baseState as AppState);
    expect(slot).toBeDefined();
    expect(slot?.id).toBe('s-1');

    const emptyState = { ...baseState, selectedSlotId: null };
    expect(selectSelectedSlot(emptyState as AppState)).toBeNull();
  });

  it('selectUnreadNotificationsCount correctly counts unread notifications', () => {
    const unread = selectUnreadNotificationsCount(baseState as AppState);
    expect(unread).toBe(1);
  });

  it('scopes conflicts strictly to selectedDate and detects overlapping non-identical time intervals', () => {
    const overlappingSlot: SessionSlot = {
      ...slotA,
      id: 's-overlap',
      date: '2026-09-13',
      timeSlot: '10:15–11:30',
      startTime: '10:15',
      endTime: '11:30',
      pitchSectorId: 'P1N', // different casing, same sector
      assignedCoachIds: ['c-1'], // same coach overlapping 10:15–11:00
    };
    const otherSundayUnassigned: SessionSlot = {
      ...slotDifferentDate,
      id: 's-other-date-unassigned',
      date: '2026-09-20',
      assignedCoachIds: [],
    };

    const conflicts = selectConflicts({
      ...baseState,
      slots: [slotA, overlappingSlot, otherSundayUnassigned],
      fixtures: [],
    } as AppState);

    expect(conflicts.some((c) => c.type === 'COACH_DOUBLE_BOOKED')).toBe(true);
    expect(conflicts.some((c) => c.type === 'PITCH_OVERBOOKED')).toBe(true);
    // Conflicts on 2026-09-20 must NOT bleed into 2026-09-13
    expect(conflicts.some((c) => c.slotIds.includes('s-other-date-unassigned'))).toBe(false);
  });

  it('detects full-pitch Home Match clashes across both halves (P1N & P1S) and strictly excludes Away slots', () => {
    const homeFullPitchMatch: MatchFixture = {
      id: 'fix-home-p1',
      date: '2026-09-13',
      pushbackTime: '10:00',
      ageGroupOrTeam: 'Inter A',
      competition: 'Leinster Div 1',
      opposition: 'Pembroke',
      isHome: true,
      venue: 'Milltown Pitch 1 (Full)',
      leadCoachOrManager: 'Richard Couse',
      umpires: [],
      status: 'Scheduled',
    };

    const awayTrainingSlot: SessionSlot = {
      ...slotA,
      id: 's-away',
      pitchSectorId: 'away',
      isAway: true,
      venueName: 'Wesley College',
      timeSlot: '10:00–11:15',
      startTime: '10:00',
      endTime: '11:15',
    };

    const pitch2Slot: SessionSlot = {
      ...slotA,
      id: 's-p2n',
      pitchSectorId: 'p2n',
      timeSlot: '10:00–11:15',
      startTime: '10:00',
      endTime: '11:15',
    };

    const clashes = computeFixturePitchClashes(
      [homeFullPitchMatch],
      [slotA, slotB, awayTrainingSlot, pitch2Slot],
      '2026-09-13'
    );

    // Must clash with BOTH p1n (slotA) and p1s (slotB), but NOT away or p2n
    expect(clashes.map((c) => c.conflictingSlot.id).sort()).toEqual(['s-1', 's-2']);
  });

  it('skips self-clashes for a fixture represented by its own slot and uses the slot actual end time', () => {
    const interBSlot: SessionSlot = {
      ...slotA,
      id: 'slot-inter-b',
      timeSlot: '11:00–12:00',
      startTime: '11:00',
      endTime: '12:00',
      pitchSectorId: 'p1n',
      ageGroupId: 'Inters',
      sessionTitle: 'Inter B: Home match v Railway',
      assignedCoachIds: ['c-1'],
    };
    const nextBackToBackSlot: SessionSlot = {
      ...slotA,
      id: 'slot-6th-class',
      timeSlot: '12:00–13:15',
      startTime: '12:00',
      endTime: '13:15',
      pitchSectorId: 'p1n',
      ageGroupId: '6th Class',
      sessionTitle: '6th Class Squad Training',
      assignedCoachIds: ['c-2'],
    };
    const interBFixture: MatchFixture = {
      id: 'fix-inter-b',
      date: '2026-09-13',
      pushbackTime: '11:00',
      ageGroupOrTeam: 'Inter B',
      competition: 'Leinster League',
      opposition: 'Railway Union HC',
      isHome: true,
      venue: 'Milltown Pitch 1 North',
      pitchSectorId: 'p1n',
      leadCoachOrManager: 'Richard Couse',
      umpires: [],
      status: 'Scheduled',
    };

    const conflicts = selectConflicts({
      ...baseState,
      slots: [interBSlot, nextBackToBackSlot],
      fixtures: [interBFixture],
    } as AppState);

    expect(conflicts).toHaveLength(0);
  });

  it('emits exactly one PITCH_OVERBOOKED conflict when a matched fixture slot collides with another slot on the same sector', () => {
    const minorBSlot: SessionSlot = {
      ...slotA,
      id: 'slot-minor-b',
      timeSlot: '15:00–16:45',
      startTime: '15:00',
      endTime: '16:45',
      pitchSectorId: 'p1s',
      ageGroupId: 'Minors',
      sessionTitle: 'Minor B: Home Match v Railway',
      assignedCoachIds: ['c-1'],
    };
    const minorCSlot: SessionSlot = {
      ...slotA,
      id: 'slot-minor-c',
      timeSlot: '13:45–15:30',
      startTime: '13:45',
      endTime: '15:30',
      pitchSectorId: 'p1s',
      ageGroupId: 'Minors',
      sessionTitle: 'Minor C: Home Match v Railway',
      assignedCoachIds: ['c-2'],
    };
    const minorBFixture: MatchFixture = {
      id: 'fix-minor-b',
      date: '2026-09-13',
      pushbackTime: '15:00',
      ageGroupOrTeam: 'Minor B',
      competition: 'Leinster League',
      opposition: 'Railway Union HC',
      isHome: true,
      venue: 'Milltown Pitch 1 South',
      pitchSectorId: 'p1s',
      leadCoachOrManager: 'Richard Couse',
      umpires: [],
      status: 'Scheduled',
    };

    const conflicts = selectConflicts({
      ...baseState,
      slots: [minorBSlot, minorCSlot],
      fixtures: [minorBFixture],
    } as AppState);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].type).toBe('PITCH_OVERBOOKED');
    expect(conflicts[0].severity).toBe('high');
  });

  it('allows legitimate split squads in different sectors and flags deliberate same-group overlaps', () => {
    const splitA: SessionSlot = {
      ...slotA,
      id: 'split-a',
      pitchSectorId: 'p1n',
      ageGroupId: 'Inters',
      sessionTitle: 'Inter A: Home match v Railway',
      assignedCoachIds: ['c-1'],
    };
    const splitC: SessionSlot = {
      ...slotA,
      id: 'split-c',
      pitchSectorId: 'p1s',
      ageGroupId: 'Inters',
      sessionTitle: 'Inter C: Home match v Railway',
      assignedCoachIds: ['c-2'],
    };
    const group1: SessionSlot = {
      ...slotA,
      id: 'grp-1',
      pitchSectorId: 'p1n',
      ageGroupId: 'Inters',
      sessionTitle: 'Inter Squad Training (Group 1)',
      assignedCoachIds: ['c-1'],
    };
    const group2: SessionSlot = {
      ...slotA,
      id: 'grp-2',
      pitchSectorId: 'p1s',
      ageGroupId: 'Inters',
      sessionTitle: 'Inter Squad Training (Group 2)',
      assignedCoachIds: ['c-2'],
    };

    expect(
      selectConflicts({ ...baseState, slots: [splitA, splitC], fixtures: [] } as AppState)
    ).toHaveLength(0);
    expect(
      selectConflicts({ ...baseState, slots: [group1, group2], fixtures: [] } as AppState)
    ).toHaveLength(0);

    const dupGroupA: SessionSlot = {
      ...slotA,
      id: 'dup-3rd-a',
      pitchSectorId: 'p1n',
      ageGroupId: '3rd Class',
      sessionTitle: '3rd Class Training',
      timeSlot: '10:00–11:15',
      startTime: '10:00',
      endTime: '11:15',
      assignedCoachIds: ['c-1'],
    };
    const dupGroupB: SessionSlot = {
      ...slotA,
      id: 'dup-3rd-b',
      pitchSectorId: 'p2n',
      ageGroupId: '3rd Class',
      sessionTitle: '3rd Class Skills',
      timeSlot: '10:30–11:45',
      startTime: '10:30',
      endTime: '11:45',
      assignedCoachIds: ['c-2'],
    };

    const overlapConflicts = selectConflicts({
      ...baseState,
      slots: [dupGroupA, dupGroupB],
      fixtures: [],
    } as AppState);

    expect(overlapConflicts).toHaveLength(1);
    expect(overlapConflicts[0].type).toBe('SAME_GROUP_OVERLAP');
    expect(overlapConflicts[0].severity).toBe('high');
    expect(overlapConflicts[0].description).toContain('3rd Class');
    expect(overlapConflicts[0].description).toContain('P1N');
    expect(overlapConflicts[0].description).toContain('P2N');
    expect(overlapConflicts[0].description).toContain('10:00–11:15');
    expect(overlapConflicts[0].description).toContain('10:30–11:45');
  });

  it('classifies coach overlaps > 15m as hard clashes and <= 15m as soft changeover warnings', () => {
    const slotEarly: SessionSlot = {
      ...slotA,
      id: 'c-early',
      pitchSectorId: 'p1n',
      ageGroupId: '1st Class',
      timeSlot: '11:00–12:00',
      startTime: '11:00',
      endTime: '12:00',
      assignedCoachIds: ['c-1'],
    };
    const slotShortOverlap: SessionSlot = {
      ...slotA,
      id: 'c-short',
      pitchSectorId: 'p2n',
      ageGroupId: '2nd Class',
      timeSlot: '11:50–13:00',
      startTime: '11:50',
      endTime: '13:00',
      assignedCoachIds: ['c-1'],
    };
    const slotLongOverlap: SessionSlot = {
      ...slotA,
      id: 'c-long',
      pitchSectorId: 'p2s',
      ageGroupId: '3rd Class',
      timeSlot: '11:30–12:45',
      startTime: '11:30',
      endTime: '12:45',
      assignedCoachIds: ['c-1'],
    };

    const softResult = selectConflicts({
      ...baseState,
      slots: [slotEarly, slotShortOverlap],
      fixtures: [],
    } as AppState);
    expect(softResult).toHaveLength(1);
    expect(softResult[0].type).toBe('COACH_DOUBLE_BOOKED');
    expect(softResult[0].severity).toBe('medium');

    const hardResult = selectConflicts({
      ...baseState,
      slots: [slotEarly, slotLongOverlap],
      fixtures: [],
    } as AppState);
    expect(hardResult).toHaveLength(1);
    expect(hardResult[0].type).toBe('COACH_DOUBLE_BOOKED');
    expect(hardResult[0].severity).toBe('high');
  });

  it('seed sanity check: 2026-10-11 and 2027-01-10 have 0 conflicts; 2026-09-13 has 6 (4 hard, 2 soft)', () => {
    const baseSeedState: Partial<AppState> = {
      slots: INITIAL_SESSION_SLOTS,
      coaches: COACHES,
      fixtures: INITIAL_FIXTURES,
      sectors: PITCH_SECTORS,
      notifications: [],
    };

    expect(
      selectConflicts({ ...baseSeedState, selectedDate: '2026-10-11' } as AppState)
    ).toHaveLength(0);
    expect(
      selectConflicts({ ...baseSeedState, selectedDate: '2027-01-10' } as AppState)
    ).toHaveLength(0);

    const sep13 = selectConflicts({ ...baseSeedState, selectedDate: '2026-09-13' } as AppState);
    expect(sep13).toHaveLength(6);
    expect(sep13.filter((c) => c.severity === 'high')).toHaveLength(4);
    expect(sep13.filter((c) => c.severity === 'medium')).toHaveLength(2);
    expect(sep13.some((c) => c.title.startsWith('Match vs Training Clash'))).toBe(false);
  });
});
