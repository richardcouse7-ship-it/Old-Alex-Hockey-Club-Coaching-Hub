import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../index';
import { Coach, CoachAvailability } from '../../types';
import { COACHES } from '../../data/initialData';
import {
  STORAGE_KEYS,
  loadValidatedDomainData,
  normalizeCoachKey,
  syncWithMasterRoster,
} from '../persistence/migration';

describe('Coach Roster and Availability Domain Actions', () => {
  const coach1: Coach = {
    id: 'coach-test-1',
    name: 'Ben McInerney',
    role: 'Lead Coach',
    phone: '0871112233',
    email: 'ben@oldalex.ie',
    accentColor: '#38bdf8',
    initials: 'BM',
    isActive: true,
  };

  const coach2: Coach = {
    id: 'coach-test-2',
    name: 'Hannah Fox',
    role: 'Assistant Coach',
    phone: '0874445566',
    email: 'hannah@oldalex.ie',
    accentColor: '#f43f5e',
    initials: 'HF',
    isActive: true,
  };

  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().setCoaches([coach1, coach2]);
    useAppStore.getState().setAvailability([]);
  });

  it('adds a new coach and preserves existing coach records', () => {
    const newCoach: Coach = {
      id: 'coach-test-3',
      name: 'Amy Springs',
      role: 'Youth Coach',
      phone: '0879998877',
      email: 'amy@oldalex.ie',
      accentColor: '#a855f7',
      initials: 'AS',
      isActive: true,
    };

    useAppStore.getState().addCoach(newCoach);

    const coaches = useAppStore.getState().coaches;
    expect(coaches.length).toBe(3);
    expect(coaches.find((c) => c.id === 'coach-test-3')?.name).toBe('Amy Springs');
    expect(coaches.find((c) => c.id === 'coach-test-1')?.name).toBe('Ben McInerney');
  });

  it('updates coach role, qualifications, and contact details without mutating other coaches', () => {
    const target = useAppStore.getState().coaches.find((c) => c.id === 'coach-test-1')!;

    useAppStore.getState().updateCoach({
      ...target,
      role: 'Senior Development Lead',
      phone: '0870009999',
    });

    const updated = useAppStore.getState().coaches.find((c) => c.id === 'coach-test-1');
    expect(updated?.role).toBe('Senior Development Lead');
    expect(updated?.phone).toBe('0870009999');

    // Verify coach 2 was untouched
    const untouched = useAppStore.getState().coaches.find((c) => c.id === 'coach-test-2');
    expect(untouched?.role).toBe('Assistant Coach');
    expect(untouched?.phone).toBe('0874445566');
  });

  it('records and updates coach availability status for a specific date', () => {
    useAppStore.getState().updateAvailabilityStatus(
      'coach-test-1',
      '2026-09-13',
      'AVAILABLE',
      'Pitch 1 morning'
    );

    let records = useAppStore.getState().availability;
    expect(records.length).toBe(1);
    expect(records[0].coachId).toBe('coach-test-1');
    expect(records[0].date).toBe('2026-09-13');
    expect(records[0].status).toBe('AVAILABLE');
    expect(records[0].notes).toBe('Pitch 1 morning');

    // Update the same coach on the same date (e.g. status changes to MORNING_ONLY)
    useAppStore.getState().updateAvailabilityStatus(
      'coach-test-1',
      '2026-09-13',
      'MORNING_ONLY',
      'Late arrival 10:00'
    );

    records = useAppStore.getState().availability;
    expect(records.length).toBe(1); // Modifies existing record, doesn't duplicate
    expect(records[0].status).toBe('MORNING_ONLY');
    expect(records[0].notes).toBe('Late arrival 10:00');
  });

  it('deletes coaches and cleans up associated availability', () => {
    useAppStore.getState().updateAvailabilityStatus(
      'coach-test-1',
      '2026-09-13',
      'AVAILABLE'
    );
    useAppStore.getState().updateAvailabilityStatus(
      'coach-test-2',
      '2026-09-13',
      'AVAILABLE'
    );

    useAppStore.getState().deleteCoaches(['coach-test-1']);

    const remainingCoaches = useAppStore.getState().coaches;
    expect(remainingCoaches.length).toBe(1);
    expect(remainingCoaches[0].id).toBe('coach-test-2');

    // Availability for coach-test-1 must be pruned
    const remainingAvail = useAppStore.getState().availability;
    expect(remainingAvail.length).toBe(1);
    expect(remainingAvail[0].coachId).toBe('coach-test-2');
  });

  it('syncs with master roster non-destructively and handles aliases', () => {
    // Modify coach1 custom properties
    const customCoach1: Coach = {
      ...coach1,
      role: 'Head of Youth Hockey',
      phone: '0879991111',
    };
    useAppStore.getState().setCoaches([customCoach1]);

    const result = useAppStore.getState().syncMasterRoster();
    const finalCoaches = useAppStore.getState().coaches;

    // Preserves the existing coach customization
    const syncedCoach1 = finalCoaches.find((c) => c.name.toLowerCase() === coach1.name.toLowerCase());
    expect(syncedCoach1).toBeDefined();
    expect(syncedCoach1?.role).toBe('Head of Youth Hockey');
    expect(syncedCoach1?.phone).toBe('0879991111');

    // Added all other master coaches
    expect(result.addedCount).toBeGreaterThan(0);
    expect(result.total).toBe(finalCoaches.length);
    expect(finalCoaches.some((c) => c.name === 'Nicola Wildish')).toBe(true);
    expect(finalCoaches.some((c) => c.name === 'Richard Couse')).toBe(true);

    // Running sync again reports 0 added
    const secondSync = useAppStore.getState().syncMasterRoster();
    expect(secondSync.addedCount).toBe(0);
    expect(secondSync.total).toBe(finalCoaches.length);
  });

  it('autoAssignCoachesToDate never double-books coaches in overlapping slots and honors MORNING_ONLY/AFTERNOON_ONLY', () => {
    useAppStore.getState().setSlots([
      {
        id: 'slot-am-1',
        date: '2026-09-13',
        timeSlot: '10:00–11:15',
        startTime: '10:00',
        endTime: '11:15',
        pitchSectorId: 'p1n',
        ageGroupId: '1st Class',
        pathway: 'Foundation',
        assignedCoachIds: [],
        sessionTitle: 'Morning A',
        sessionPurpose: 'Skills',
        coachNotes: '',
        attachedDrillIds: [],
        equipmentChecklist: [],
        status: 'Needs Coach',
      },
      {
        id: 'slot-am-2',
        date: '2026-09-13',
        timeSlot: '10:30–11:45',
        startTime: '10:30',
        endTime: '11:45',
        pitchSectorId: 'p1s',
        ageGroupId: '2nd Class',
        pathway: 'Foundation',
        assignedCoachIds: [],
        sessionTitle: 'Morning B (Overlaps A)',
        sessionPurpose: 'Skills',
        coachNotes: '',
        attachedDrillIds: [],
        equipmentChecklist: [],
        status: 'Needs Coach',
      },
      {
        id: 'slot-pm-1',
        date: '2026-09-13',
        timeSlot: '14:00–15:15',
        startTime: '14:00',
        endTime: '15:15',
        pitchSectorId: 'p2n',
        ageGroupId: 'Inters',
        pathway: 'Youth Performance',
        assignedCoachIds: [],
        sessionTitle: 'Afternoon Session',
        sessionPurpose: 'Match Prep',
        coachNotes: '',
        attachedDrillIds: [],
        equipmentChecklist: [],
        status: 'Needs Coach',
      },
    ]);

    useAppStore.getState().updateAvailabilityStatus('coach-test-1', '2026-09-13', 'MORNING_ONLY');
    useAppStore.getState().updateAvailabilityStatus('coach-test-2', '2026-09-13', 'AFTERNOON_ONLY');

    const count = useAppStore.getState().autoAssignCoachesToDate('2026-09-13');
    expect(count).toBe(2);

    const updatedSlots = useAppStore.getState().slots;
    const am1 = updatedSlots.find((s) => s.id === 'slot-am-1')!;
    const am2 = updatedSlots.find((s) => s.id === 'slot-am-2')!;
    const pm1 = updatedSlots.find((s) => s.id === 'slot-pm-1')!;

    // Coach 1 (MORNING_ONLY) assigned to first morning slot only, NOT double-booked into overlapping slot-am-2
    expect(am1.assignedCoachIds).toEqual(['coach-test-1']);
    expect(am2.assignedCoachIds).toEqual([]);
    // Coach 2 (AFTERNOON_ONLY) assigned to afternoon slot only
    expect(pm1.assignedCoachIds).toEqual(['coach-test-2']);
  });

  it('includes all 61 unique coaches from the club directory list and resolves variants without duplicates', () => {
    const submittedList = [
      'Allie Heatherington',
      'Amy Gill',
      'Aoife Leonard',
      'Ava Russell',
      'Babs Richmond',
      'Ben McInerney',
      'Bo Hartley',
      'Brian Delahunty',
      'Brooke Ellis',
      'Cai Freaney',
      'Caoimhe Hardy',
      'Cara Coleman',
      'Carmen-meta Hayes',
      'Ciara Vincent',
      'Conor Ryan',
      'Daisy Dillon Malone',
      'Emelie galvin',
      'Emma Garry',
      'Eve odonnell',
      'Grace Gunne',
      'Grace MacAllister',
      'Grace McKenna',
      'Hannah fox',
      'Iris fowler',
      'Isabelle Howard',
      'Iseult Clarke',
      'Jay Menelaou',
      'Jennifer Casey',
      'Jeremy Erwin',
      'Jessica Walsh',
      'Joanna Lee',
      'John Walsh',
      'Josh Gill',
      'Julia Dunleavy',
      'Julianna Verrecchia',
      'Julie Lhuillier',
      'Katie Mullan',
      'Leah Quinlan',
      'Leonie McCabe',
      'Lucy Cullen',
      'Lucy Fox',
      'Matt Salisbury',
      'Meabh Russell',
      'Megan Marshall',
      'Meghan Moran',
      'Moanalei Leyden',
      'Naomi Sharpe',
      'Natasha Nangle',
      'Niamh O’Neill',
      'Nicola Wildish',
      'Richard Couse',
      'Robin Coyle',
      'Robyn Heatherington',
      'Roisin Sheehy',
      'Sarah O’Kelly',
      'Sarah OConnor',
      'Sophie Regan',
      'Una Kelly',
      "Violet O'Neill",
      'Vivian Kelly',
      'Vivian Kelly',
      'Zanya Dahl',
    ];

    const masterByKey = new Map(COACHES.map((c) => [normalizeCoachKey(c.name), c]));
    const matchedIds = new Set<string>();

    for (const rawName of submittedList) {
      const key = normalizeCoachKey(rawName);
      const matched = masterByKey.get(key);
      expect(matched, `Expected master COACHES to contain "${rawName}" (key: "${key}")`).toBeDefined();
      matchedIds.add(matched!.id);
    }

    // 62 lines with "Vivian Kelly" listed twice -> 61 distinct coaches
    expect(submittedList).toHaveLength(62);
    expect(matchedIds.size).toBe(61);

    // Ensure older persisted rosters automatically backfill the 6 new coaches without duplicating variants
    const legacyRoster = COACHES.filter(
      (c) => !['coach-66', 'coach-67', 'coach-68', 'coach-69', 'coach-70', 'coach-71'].includes(c.id)
    );
    const synced = syncWithMasterRoster(legacyRoster, COACHES);
    for (const id of ['coach-66', 'coach-67', 'coach-68', 'coach-69', 'coach-70', 'coach-71']) {
      expect(synced.some((c) => c.id === id)).toBe(true);
    }
    expect(synced.filter((c) => normalizeCoachKey(c.name) === 'viviankelly')).toHaveLength(1);
    expect(synced.filter((c) => normalizeCoachKey(c.name) === 'sarahokelly')).toHaveLength(1);
    expect(synced.filter((c) => normalizeCoachKey(c.name) === 'sarahoconnor')).toHaveLength(1);
  });

  it('labels all seed coaches except Richard Couse as Youth Coach with no contact details', () => {
    const directorKey = normalizeCoachKey('Richard Couse');
    const director = COACHES.find((c) => normalizeCoachKey(c.name) === directorKey);
    expect(director).toBeDefined();
    expect(director?.role).toBe('Director of Coaching / Head of Youth');
    expect(director?.phone).toBe('');
    expect(director?.email).toBe('');

    const others = COACHES.filter((c) => normalizeCoachKey(c.name) !== directorKey);
    expect(others.length).toBeGreaterThan(0);
    for (const coach of others) {
      expect(coach.role, `Expected ${coach.name} role to be Youth Coach`).toBe('Youth Coach');
      expect(coach.phone, `Expected ${coach.name} phone to be cleared`).toBe('');
      expect(coach.email, `Expected ${coach.name} email to be cleared`).toBe('');
    }
  });

  it('runs a one-time migration to normalize persisted coach roles and clear contacts without overwriting later edits', () => {
    const legacyPersisted: Coach[] = [
      {
        id: 'coach-1',
        name: 'Richard Couse',
        role: 'Director of Coaching / Head of Youth',
        phone: '+353 87 000 1111',
        email: 'rc@example.com',
        accentColor: '#9333ea',
        initials: 'RC',
        isActive: true,
      },
      {
        id: 'coach-2',
        name: 'Jessica Walsh',
        role: 'Foundation Phase Lead',
        phone: '+353 86 000 2222',
        email: 'jess@example.com',
        accentColor: '#10b981',
        initials: 'JW',
        isActive: true,
      },
    ];
    localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(legacyPersisted));

    const firstLoad = loadValidatedDomainData();
    const migratedDirector = firstLoad.coaches.find((c) => c.id === 'coach-1');
    const migratedJess = firstLoad.coaches.find((c) => c.id === 'coach-2');
    expect(migratedDirector?.role).toBe('Director of Coaching / Head of Youth');
    expect(migratedDirector?.phone).toBe('');
    expect(migratedDirector?.email).toBe('');
    expect(migratedJess?.role).toBe('Youth Coach');
    expect(migratedJess?.phone).toBe('');
    expect(migratedJess?.email).toBe('');
    expect(localStorage.getItem(STORAGE_KEYS.COACH_ROLES_SCRUBBED_V1)).toBe('true');

    // Subsequent manual edit by the user must persist untouched
    const edited = firstLoad.coaches.map((c) =>
      c.id === 'coach-2' ? { ...c, role: 'Lead Coach', phone: '+353 87 999 0000' } : c
    );
    localStorage.setItem(STORAGE_KEYS.COACHES, JSON.stringify(edited));
    const secondLoad = loadValidatedDomainData();
    const afterEdit = secondLoad.coaches.find((c) => c.id === 'coach-2');
    expect(afterEdit?.role).toBe('Lead Coach');
    expect(afterEdit?.phone).toBe('+353 87 999 0000');
  });
});

