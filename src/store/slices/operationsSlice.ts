import { AppSliceCreator, OperationsSlice } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';
import { DEFAULT_EAP_CONFIG, DEFAULT_KIT_INVENTORY } from '../persistence/migration';
import { PITCH_SECTORS } from '../../data/initialData';
import {
  AgeGroup,
  AttendanceRecord,
  BlitzTournament,
  ClubWhatsAppGroup,
  CurriculumGroupProgress,
  EapConfig,
  FirstAidIncident,
  KitInventoryState,
  MissingKitReport,
  Player,
  SectorGearAllocation,
  SundayPrepChecklist,
} from '../../types';

export const createOperationsSlice: AppSliceCreator<OperationsSlice> = (set, get) => ({
  sectors: PITCH_SECTORS,
  checklist: [],
  sectorGear: [],
  firstAid: [],
  players: [],
  attendance: {},
  blitzTournaments: [],
  whatsAppGroups: [],
  eapConfig: DEFAULT_EAP_CONFIG,
  kitInventory: DEFAULT_KIT_INVENTORY,
  curriculumProgress: {},

  setFirstAid: (firstAid: FirstAidIncident[]) => {
    set({ firstAid });
    persistenceAdapter.saveKey('firstAid', firstAid);
  },

  setPlayers: (players: Player[]) => {
    set({ players });
    persistenceAdapter.saveKey('players', players);
  },

  mergePlayers: (incoming: Player[]) => {
    const next = [...get().players];
    let addedCount = 0;
    let updatedCount = 0;

    for (const item of incoming) {
      const key = `${item.name.trim().toLowerCase()}|${item.ageGroupId}`;
      const existingIdx = next.findIndex(
        (p) => `${p.name.trim().toLowerCase()}|${p.ageGroupId}` === key
      );
      if (existingIdx >= 0) {
        next[existingIdx] = { ...next[existingIdx], ...item, id: next[existingIdx].id };
        updatedCount++;
      } else {
        next.push(item);
        addedCount++;
      }
    }

    set({ players: next });
    persistenceAdapter.saveKey('players', next);
    return { addedCount, updatedCount };
  },

  setAttendance: (attendance: Record<string, AttendanceRecord[]>) => {
    set({ attendance });
    persistenceAdapter.saveKey('attendance', attendance);
  },

  setBlitzTournaments: (blitzTournaments: BlitzTournament[]) => {
    set({ blitzTournaments });
    persistenceAdapter.saveKey('blitzTournaments', blitzTournaments);
  },

  setWhatsAppGroups: (whatsAppGroups: ClubWhatsAppGroup[]) => {
    set({ whatsAppGroups });
    persistenceAdapter.saveKey('whatsAppGroups', whatsAppGroups);
  },

  toggleChecklistItem: (itemId: string) => {
    const next = get().checklist.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item
    );
    set({ checklist: next });
    persistenceAdapter.saveKey('checklist', next);
  },

  resetChecklist: () => {
    const next = get().checklist.map((item) => ({ ...item, checked: false }));
    set({ checklist: next });
    persistenceAdapter.saveKey('checklist', next);
  },

  setChecklist: (items: SundayPrepChecklist[]) => {
    set({ checklist: items });
    persistenceAdapter.saveKey('checklist', items);
  },

  updateGearAllocation: (updated: SectorGearAllocation[]) => {
    set({ sectorGear: updated });
    persistenceAdapter.saveKey('sectorGear', updated);
  },

  logFirstAidIncident: (incident: FirstAidIncident) => {
    const next = [incident, ...get().firstAid];
    set({ firstAid: next });
    persistenceAdapter.saveKey('firstAid', next);
  },

  updateEapConfig: (eapConfig: EapConfig) => {
    set({ eapConfig });
    persistenceAdapter.saveKey('eapConfig', eapConfig);
  },

  setKitInventory: (kitInventory: KitInventoryState) => {
    set({ kitInventory });
    persistenceAdapter.saveKey('kitInventory', kitInventory);
  },

  setIcePackCount: (count: number) => {
    const current = get().kitInventory;
    const next: KitInventoryState = { ...current, icePacks: Math.max(0, count) };
    set({ kitInventory: next });
    persistenceAdapter.saveKey('kitInventory', next);
  },

  addMissingKitReport: (report: Omit<MissingKitReport, 'id' | 'resolved' | 'createdAt'>) => {
    const current = get().kitInventory;
    const entry: MissingKitReport = {
      ...report,
      id: `kit-rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    const next: KitInventoryState = {
      ...current,
      missingKitReports: [entry, ...current.missingKitReports],
    };
    set({ kitInventory: next });
    persistenceAdapter.saveKey('kitInventory', next);
  },

  toggleMissingKitReportResolved: (reportId: string) => {
    const current = get().kitInventory;
    const next: KitInventoryState = {
      ...current,
      missingKitReports: current.missingKitReports.map((r) =>
        r.id === reportId ? { ...r, resolved: !r.resolved } : r
      ),
    };
    set({ kitInventory: next });
    persistenceAdapter.saveKey('kitInventory', next);
  },

  setCurriculumProgress: (curriculumProgress: Record<string, CurriculumGroupProgress>) => {
    set({ curriculumProgress });
    persistenceAdapter.saveKey('curriculumProgress', curriculumProgress);
  },

  updateCurriculumProgress: (ageGroup: AgeGroup, updates: Partial<CurriculumGroupProgress>) => {
    const current = get().curriculumProgress;
    const existing: CurriculumGroupProgress = current[ageGroup] || {
      ageGroup,
      phases: {
        phase1: 'not_started',
        phase2: 'not_started',
        phase3: 'not_started',
        phase4: 'not_started',
      },
    };
    const nextEntry: CurriculumGroupProgress = {
      ...existing,
      ...updates,
      ageGroup,
      phases: updates.phases ? { ...existing.phases, ...updates.phases } : existing.phases,
    };
    const next = { ...current, [ageGroup]: nextEntry };
    set({ curriculumProgress: next });
    persistenceAdapter.saveKey('curriculumProgress', next);
  },

  addPlayer: (player: Player) => {
    const next = [...get().players, player];
    set({ players: next });
    persistenceAdapter.saveKey('players', next);
  },

  updatePlayer: (playerId: string, updates: Partial<Player>) => {
    const next = get().players.map((p) =>
      p.id === playerId ? { ...p, ...updates } : p
    );
    set({ players: next });
    persistenceAdapter.saveKey('players', next);
  },

  deletePlayer: (playerId: string) => {
    const next = get().players.filter((p) => p.id !== playerId);
    set({ players: next });
    persistenceAdapter.saveKey('players', next);
  },

  recordPlayerAttendanceStatus: (date, ageGroupId, playerId, status, notes) => {
    const currentList = get().attendance[date] || [];
    const existingIndex = currentList.findIndex((r) => r.playerId === playerId);

    let nextDateRecords: AttendanceRecord[];
    if (existingIndex >= 0) {
      nextDateRecords = currentList.map((r, i) =>
        i === existingIndex
          ? { ...r, status, notes: notes !== undefined ? notes : r.notes }
          : r
      );
    } else {
      const newRecord: AttendanceRecord = {
        id: `att-${date}-${playerId}`,
        date,
        ageGroupId,
        playerId,
        status,
        gearChecked: true,
        notes,
      };
      nextDateRecords = [...currentList, newRecord];
    }

    const nextAttendance = { ...get().attendance, [date]: nextDateRecords };
    set({ attendance: nextAttendance });
    persistenceAdapter.saveKey('attendance', nextAttendance);
  },

  togglePlayerGearCheck: (date, ageGroupId, playerId) => {
    const currentList = get().attendance[date] || [];
    const existing = currentList.find((r) => r.playerId === playerId);

    let nextDateRecords: AttendanceRecord[];
    if (existing) {
      nextDateRecords = currentList.map((r) =>
        r.playerId === playerId ? { ...r, gearChecked: !r.gearChecked } : r
      );
    } else {
      const newRecord: AttendanceRecord = {
        id: `att-${date}-${playerId}`,
        date,
        ageGroupId,
        playerId,
        status: 'present',
        gearChecked: true,
      };
      nextDateRecords = [...currentList, newRecord];
    }

    const nextAttendance = { ...get().attendance, [date]: nextDateRecords };
    set({ attendance: nextAttendance });
    persistenceAdapter.saveKey('attendance', nextAttendance);
  },

  markSquadPresent: (date, ageGroupId, players) => {
    const currentList = get().attendance[date] || [];
    const squadPlayerIds = players.filter((p) => p.ageGroupId === ageGroupId).map((p) => p.id);

    const updated = squadPlayerIds.map((playerId) => {
      const existing = currentList.find((r) => r.playerId === playerId);
      if (existing) {
        return { ...existing, status: 'present' as const };
      }
      return {
        id: `att-${date}-${playerId}`,
        date,
        ageGroupId,
        playerId,
        status: 'present' as const,
        gearChecked: true,
      };
    });

    const otherRecords = currentList.filter((r) => !squadPlayerIds.includes(r.playerId));
    const nextDateRecords = [...otherRecords, ...updated];
    const nextAttendance = { ...get().attendance, [date]: nextDateRecords };
    set({ attendance: nextAttendance });
    persistenceAdapter.saveKey('attendance', nextAttendance);
  },

  bulkVerifySquadGear: (date, ageGroupId, players) => {
    const currentList = get().attendance[date] || [];
    const squadPlayerIds = players.filter((p) => p.ageGroupId === ageGroupId).map((p) => p.id);

    const updated = squadPlayerIds.map((playerId) => {
      const existing = currentList.find((r) => r.playerId === playerId);
      if (existing) {
        return { ...existing, gearChecked: true };
      }
      return {
        id: `att-${date}-${playerId}`,
        date,
        ageGroupId,
        playerId,
        status: 'present' as const,
        gearChecked: true,
      };
    });

    const otherRecords = currentList.filter((r) => !squadPlayerIds.includes(r.playerId));
    const nextDateRecords = [...otherRecords, ...updated];
    const nextAttendance = { ...get().attendance, [date]: nextDateRecords };
    set({ attendance: nextAttendance });
    persistenceAdapter.saveKey('attendance', nextAttendance);
  },

  saveBlitzTournament: (tournament: BlitzTournament) => {
    const existing = get().blitzTournaments.filter((t) => t.id !== tournament.id);
    const next = [tournament, ...existing];
    set({ blitzTournaments: next });
    persistenceAdapter.saveKey('blitzTournaments', next);
  },

  updateWhatsAppGroup: (id, updates) => {
    const next = get().whatsAppGroups.map((g) =>
      g.id === id ? { ...g, ...updates } : g
    );
    set({ whatsAppGroups: next });
    persistenceAdapter.saveKey('whatsAppGroups', next);
  },
});
