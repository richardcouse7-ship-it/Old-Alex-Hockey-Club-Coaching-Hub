import { AppSliceCreator, CoachesSlice } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';
import { StorageService } from '../../services/storageService';
import { Coach, CoachAvailability, SessionSlot } from '../../types';
import { COACHES } from '../../data/initialData';
import { syncWithMasterRoster } from '../persistence/migration';
import { getSlotIntervalMinutes, intervalsOverlap } from '../selectors';

const MORNING_CUTOFF_MINUTES = 13 * 60; // 13:00
const AFTERNOON_START_MINUTES = 12 * 60; // 12:00

function isCoachAvailableForSlot(
  status: CoachAvailability['status'],
  slot: SessionSlot
): boolean {
  if (status === 'AVAILABLE') return true;
  const interval = getSlotIntervalMinutes(slot);
  if (!interval) return status === 'MORNING_ONLY';
  const [startMin, endMin] = interval;
  if (status === 'MORNING_ONLY') {
    return endMin <= MORNING_CUTOFF_MINUTES;
  }
  if (status === 'AFTERNOON_ONLY') {
    return startMin >= AFTERNOON_START_MINUTES;
  }
  return false;
}

export const createCoachesSlice: AppSliceCreator<CoachesSlice> = (set, get) => ({
  coaches: [],
  availability: [],

  setCoaches: (coaches: Coach[]) => {
    set({ coaches });
    persistenceAdapter.saveKey('coaches', coaches);
  },

  addCoach: (coach: Coach) => {
    const nextCoaches = [...get().coaches, coach];
    set({ coaches: nextCoaches });
    persistenceAdapter.saveKey('coaches', nextCoaches);
  },

  updateCoach: (coach: Coach) => {
    const nextCoaches = get().coaches.map((c) => (c.id === coach.id ? coach : c));
    set({ coaches: nextCoaches });
    persistenceAdapter.saveKey('coaches', nextCoaches);
  },

  deleteCoaches: (coachIds: string[]) => {
    const nextCoaches = get().coaches.filter((c) => !coachIds.includes(c.id));
    // Clean up availability for deleted coaches
    const nextAv = get().availability.filter((a) => !coachIds.includes(a.coachId));
    // Also clean up assigned slots
    const nextSlots = get().slots.map((s) => ({
      ...s,
      assignedCoachIds: s.assignedCoachIds.filter((id) => !coachIds.includes(id)),
      status: (s.assignedCoachIds.filter((id) => !coachIds.includes(id)).length === 0
        ? 'Needs Coach'
        : s.status) as typeof s.status,
    }));

    set({ coaches: nextCoaches, availability: nextAv, slots: nextSlots });
    persistenceAdapter.saveKey('coaches', nextCoaches);
    persistenceAdapter.saveKey('availability', nextAv);
    persistenceAdapter.saveKey('slots', nextSlots);
  },

  setAvailability: (availability: CoachAvailability[]) => {
    set({ availability });
    persistenceAdapter.saveKey('availability', availability);
  },

  updateAvailabilityStatus: (coachId, date, status, notes) => {
    const existing = get().availability.find(
      (a) => a.coachId === coachId && a.date === date
    );
    let next: CoachAvailability[];
    if (existing) {
      next = get().availability.map((a) =>
        a.id === existing.id
          ? { ...a, status, notes: notes !== undefined ? notes : a.notes, submittedAt: new Date().toISOString() }
          : a
      );
    } else {
      const coach = get().coaches.find((c) => c.id === coachId);
      const newRecord: CoachAvailability = {
        id: `av-${Date.now()}-${coachId}`,
        coachId,
        coachName: coach?.name || 'Coach',
        date,
        status,
        notes,
        source: 'direct',
        submittedAt: new Date().toISOString(),
      };
      next = [...get().availability, newRecord];
    }
    set({ availability: next });
    persistenceAdapter.saveKey('availability', next);
  },

  importAvailabilityFromForm: (rawText: string, targetDate: string) => {
    const parsed = StorageService.importGoogleFormResponses(rawText, targetDate);
    set({ availability: parsed });
    persistenceAdapter.saveKey('availability', parsed);
  },

  autoAssignCoachesToDate: (date: string) => {
    const eligibleRecords = get().availability.filter(
      (a) =>
        a.date === date &&
        (a.status === 'AVAILABLE' ||
          a.status === 'MORNING_ONLY' ||
          a.status === 'AFTERNOON_ONLY')
    );

    if (eligibleRecords.length === 0) return 0;

    // Track every busy interval per coach (existing + newly assigned during this run)
    const coachSchedule = new Map<string, { interval: [number, number] | null; timeSlot: string }[]>();
    const addCoachBooking = (coachId: string, slot: SessionSlot) => {
      const list = coachSchedule.get(coachId) || [];
      list.push({ interval: getSlotIntervalMinutes(slot), timeSlot: slot.timeSlot });
      coachSchedule.set(coachId, list);
    };

    for (const slot of get().slots) {
      if (slot.date !== date) continue;
      for (const coachId of slot.assignedCoachIds) {
        addCoachBooking(coachId, slot);
      }
    }

    const isCoachFreeForSlot = (coachId: string, slot: SessionSlot): boolean => {
      const bookings = coachSchedule.get(coachId) || [];
      const targetInterval = getSlotIntervalMinutes(slot);
      return !bookings.some((b) => {
        if (targetInterval && b.interval) {
          return intervalsOverlap(
            targetInterval[0],
            targetInterval[1],
            b.interval[0],
            b.interval[1]
          );
        }
        return b.timeSlot.trim() === slot.timeSlot.trim();
      });
    };

    let assignedCount = 0;
    const nextSlots = get().slots.map((slot) => {
      if (slot.date === date && slot.assignedCoachIds.length === 0) {
        // Prefer least-loaded eligible coach who is free during this slot's interval
        const candidates = eligibleRecords
          .filter(
            (rec) =>
              isCoachAvailableForSlot(rec.status, slot) &&
              isCoachFreeForSlot(rec.coachId, slot)
          )
          .sort(
            (a, b) =>
              (coachSchedule.get(a.coachId)?.length || 0) -
              (coachSchedule.get(b.coachId)?.length || 0)
          );

        const chosen = candidates[0];
        if (chosen) {
          assignedCount++;
          addCoachBooking(chosen.coachId, slot);
          return {
            ...slot,
            assignedCoachIds: [chosen.coachId],
            status: 'Ready' as const,
          };
        }
      }
      return slot;
    });

    if (assignedCount > 0) {
      set({ slots: nextSlots });
      persistenceAdapter.saveKey('slots', nextSlots);
    }
    return assignedCount;
  },

  syncMasterRoster: () => {
    const currentCoaches = get().coaches;
    const merged = syncWithMasterRoster(currentCoaches, COACHES);
    const addedCount = merged.length - currentCoaches.length;

    if (addedCount > 0) {
      set({ coaches: merged });
      persistenceAdapter.saveKey('coaches', merged);
    }

    return { total: merged.length, addedCount };
  },
});
