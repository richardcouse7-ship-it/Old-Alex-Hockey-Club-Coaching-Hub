import {
  COACHES,
  INITIAL_COACH_AVAILABILITY,
} from '../data/initialData';
import {
  BlitzTournament,
  ClubWhatsAppGroup,
  Coach,
  CoachAvailability,
  CoachAvailabilityStatus,
  Drill,
  FirstAidIncident,
  MatchFixture,
  Player,
  SectorGearAllocation,
  SessionSlot,
  SundayPrepChecklist,
} from '../types';

const STORAGE_KEYS = {
  SLOTS: 'oldalex_session_slots_v2',
  DRILLS: 'oldalex_drills_v1',
  COACHES: 'oldalex_coaches_v2',
  CHECKLIST: 'oldalex_prep_checklist_v1',
  OFFLINE_SIM: 'oldalex_offline_sim_mode',
  AVAILABILITY: 'oldalex_coach_availability_v2',
  GEAR: 'oldalex_sector_gear_v2',
  FIRST_AID: 'oldalex_first_aid_v2',
  DIRECTOR_UNLOCKED: 'oldalex_director_unlocked_v1',
  DIRECTOR_PIN: 'oldalex_director_pin_v1',
  FIXTURES: 'oldalex_fixtures_v2',
  WHATSAPP_GROUPS: 'oldalex_whatsapp_groups_v1',
  PLAYERS: 'oldalex_players_v2',
  BLITZ_TOURNAMENTS: 'oldalex_blitz_tournaments_v2',
  SUN_MODE: 'oldalex_sun_mode_v1',
  SIDEBAR_COLLAPSED: 'oldalex_sidebar_collapsed_v1',
} as const;

// Purge any old v1 placeholder data leftover in browser localStorage
function purgeLeftoverPlaceholderData(): void {
  try {
    const isPurged = localStorage.getItem('oldalex_placeholders_purged_v2');
    if (!isPurged) {
      const v1Keys = [
        'oldalex_session_slots_v1',
        'oldalex_coaches_v1',
        'oldalex_fixtures_v1',
        'oldalex_first_aid_v1',
        'oldalex_players_v1',
        'oldalex_coach_availability_v1',
        'oldalex_sector_gear_v1',
        'oldalex_attendance_v1',
        'oldalex_blitz_tournaments_v1',
      ];
      v1Keys.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('oldalex_placeholders_purged_v2', 'true');
    }
  } catch {
    // LocalStorage unavailable in SSR or restricted iframe
  }
}
purgeLeftoverPlaceholderData();

function getStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

function setStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('LocalStorage write failed:', err);
  }
}

/**
 * Low-level localStorage writers wrapped by LocalStoragePersistenceAdapter.
 * React components must never import StorageService directly; use useAppStore instead.
 */
export const StorageService = {
  saveSlots(slots: SessionSlot[]): void {
    setStorage(STORAGE_KEYS.SLOTS, slots);
  },

  saveDrills(drills: Drill[]): void {
    setStorage(STORAGE_KEYS.DRILLS, drills);
  },

  getCoaches(): Coach[] {
    return getStorage<Coach[]>(STORAGE_KEYS.COACHES, COACHES);
  },

  saveCoaches(coaches: Coach[]): void {
    setStorage(STORAGE_KEYS.COACHES, coaches);
  },

  saveChecklist(items: SundayPrepChecklist[]): void {
    setStorage(STORAGE_KEYS.CHECKLIST, items);
  },

  setOfflineSimMode(simulatingOffline: boolean): void {
    setStorage(STORAGE_KEYS.OFFLINE_SIM, simulatingOffline);
  },

  getAvailability(): CoachAvailability[] {
    return getStorage<CoachAvailability[]>(
      STORAGE_KEYS.AVAILABILITY,
      INITIAL_COACH_AVAILABILITY
    );
  },

  saveAvailability(list: CoachAvailability[]): void {
    setStorage(STORAGE_KEYS.AVAILABILITY, list);
  },

  saveSectorGear(list: SectorGearAllocation[]): void {
    setStorage(STORAGE_KEYS.GEAR, list);
  },

  saveFirstAid(list: FirstAidIncident[]): void {
    setStorage(STORAGE_KEYS.FIRST_AID, list);
  },

  setDirectorUnlocked(unlocked: boolean): void {
    setStorage(STORAGE_KEYS.DIRECTOR_UNLOCKED, unlocked);
  },

  setDirectorPin(pin: string): void {
    setStorage(STORAGE_KEYS.DIRECTOR_PIN, pin);
  },

  saveFixtures(fixtures: MatchFixture[]): void {
    setStorage(STORAGE_KEYS.FIXTURES, fixtures);
  },

  saveBlitzTournaments(tournaments: BlitzTournament[]): void {
    setStorage(STORAGE_KEYS.BLITZ_TOURNAMENTS, tournaments);
  },

  saveSunMode(val: boolean): void {
    setStorage(STORAGE_KEYS.SUN_MODE, val);
  },

  saveSidebarCollapsed(val: boolean): void {
    setStorage(STORAGE_KEYS.SIDEBAR_COLLAPSED, val);
  },

  saveWhatsAppGroups(groups: ClubWhatsAppGroup[]): void {
    setStorage(STORAGE_KEYS.WHATSAPP_GROUPS, groups);
  },

  savePlayers(players: Player[]): void {
    setStorage(STORAGE_KEYS.PLAYERS, players);
  },

  /**
   * Parses pasted CSV / TSV text from Google Forms responses into CoachAvailability records.
   * Format typically: Timestamp | Coach Name | Availability Status | Notes
   */
  importGoogleFormResponses(rawText: string, targetDate: string): CoachAvailability[] {
    const lines = rawText.split('\n').filter((l) => l.trim().length > 0);
    const existing = this.getAvailability();
    const coaches = this.getCoaches();
    const imported: CoachAvailability[] = [];

    for (const line of lines) {
      const parts = line.includes('\t') ? line.split('\t') : line.split(',');
      if (parts.length < 2) continue;

      const firstCol = parts[0].toLowerCase();
      if (firstCol.includes('timestamp') || firstCol.includes('date') || firstCol.includes('name')) {
        continue;
      }

      let coachName = '';
      let rawStatus = '';
      let notes = '';

      if (parts.length >= 3) {
        coachName = parts[1].replace(/["']/g, '').trim();
        rawStatus = parts[2].replace(/["']/g, '').trim();
        notes = parts[3] ? parts.slice(3).join(', ').replace(/["']/g, '').trim() : '';
      } else {
        coachName = parts[0].replace(/["']/g, '').trim();
        rawStatus = parts[1].replace(/["']/g, '').trim();
      }

      if (!coachName) continue;

      const matchedCoach = coaches.find(
        (c) =>
          c.name.toLowerCase().includes(coachName.toLowerCase()) ||
          coachName.toLowerCase().includes(c.name.toLowerCase())
      );

      let status: CoachAvailabilityStatus = 'AVAILABLE';
      const sLower = rawStatus.toLowerCase();
      if (sLower.includes('away') || sLower.includes('no') || sLower.includes('unavail')) {
        status = 'AWAY';
      } else if (
        sLower.includes('match') ||
        sLower.includes('senior') ||
        sLower.includes('eyhl') ||
        sLower.includes('league')
      ) {
        status = 'SENIOR_MATCH';
      } else if (sLower.includes('afternoon') || sLower.includes('late')) {
        status = 'AFTERNOON_ONLY';
      } else if (sLower.includes('morning') || sLower.includes('partial') || sLower.includes('early')) {
        status = 'MORNING_ONLY';
      }

      const record: CoachAvailability = {
        id: `form-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        coachId: matchedCoach?.id || `coach-guest-${Date.now()}`,
        coachName: matchedCoach?.name || coachName,
        date: targetDate,
        status,
        notes: notes || (matchedCoach ? undefined : 'New coach registered via form'),
        source: 'google_form',
        submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };

      imported.push(record);
    }

    const merged = [...existing];
    for (const imp of imported) {
      const idx = merged.findIndex((m) => m.coachId === imp.coachId && m.date === imp.date);
      if (idx >= 0) {
        merged[idx] = imp;
      } else {
        merged.push(imp);
      }
    }

    this.saveAvailability(merged);
    return merged;
  },
};

export function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const parts = timeStr.split(':');
  let h = parseInt(parts[0] || '0', 10);
  let m = parseInt(parts[1] || '0', 10);
  if (isNaN(h)) h = 10;
  if (isNaN(m)) m = 0;

  let totalMinutes = h * 60 + m + minutesToAdd;
  if (totalMinutes < 0) totalMinutes = 0;
  if (totalMinutes >= 24 * 60) totalMinutes = 23 * 60 + 59;

  const newH = Math.floor(totalMinutes / 60);
  const newM = totalMinutes % 60;
  return `${newH < 10 ? '0' : ''}${newH}:${newM < 10 ? '0' : ''}${newM}`;
}
