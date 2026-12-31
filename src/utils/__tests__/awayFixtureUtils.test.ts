import { describe, it, expect } from 'vitest';
import { isAwaySession, normalizeAwaySlot } from '../awayFixtureUtils';
import { SessionSlot } from '../../types';

describe('Away-Session Contract Utilities', () => {
  const baseHomeSlot: SessionSlot = {
    id: 'slot-1',
    date: '2026-09-13',
    timeSlot: '10:45–12:00',
    startTime: '10:45',
    endTime: '12:00',
    pitchSectorId: 'p1n',
    ageGroupId: 'Inters',
    pathway: 'Youth Performance',
    assignedCoachIds: ['coach-1'],
    sessionTitle: 'Inter A Training',
    sessionPurpose: 'Pressing',
    coachNotes: '',
    attachedDrillIds: [],
    equipmentChecklist: [],
    status: 'Ready',
  };

  it('keeps standard Milltown sessions as home slots', () => {
    expect(isAwaySession(baseHomeSlot)).toBe(false);
    const normalized = normalizeAwaySlot(baseHomeSlot);
    expect(normalized.isAway).toBeUndefined();
    expect(normalized.pitchSectorId).toBe('p1n');
  });

  it('identifies away sessions by explicit flag, sector id, external venue, or match title', () => {
    expect(isAwaySession({ ...baseHomeSlot, isAway: true })).toBe(true);
    expect(isAwaySession({ ...baseHomeSlot, pitchSectorId: 'away' })).toBe(true);
    expect(isAwaySession({ ...baseHomeSlot, venueName: 'Wesley College' })).toBe(true);
    expect(
      isAwaySession({ ...baseHomeSlot, sessionTitle: 'Inter A v YMCA in Wesley' })
    ).toBe(true);
  });

  it('normalizes away sessions with pitchSectorId="away", opposition, venueName, and 45m meetTime', () => {
    const rawAway: SessionSlot = {
      ...baseHomeSlot,
      pitchSectorId: 'p1s',
      sessionTitle: 'Inter A v YMCA in Wesley',
      startTime: '11:00',
      endTime: '12:15',
      timeSlot: '11:00–12:15',
    };

    const normalized = normalizeAwaySlot(rawAway);
    expect(normalized.isAway).toBe(true);
    expect(normalized.pitchSectorId).toBe('away');
    expect(normalized.meetTime).toBe('10:15');
    expect(normalized.opposition).toBe('YMCA');
    expect(normalized.venueName).toBeTruthy();
  });
});
