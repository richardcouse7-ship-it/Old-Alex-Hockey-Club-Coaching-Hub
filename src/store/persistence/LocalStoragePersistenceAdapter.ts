import { PersistenceAdapter } from './PersistenceAdapter';
import { AppState } from '../types';
import { loadValidatedDomainData, safeGetStorage, safeSetStorage, STORAGE_KEYS } from './migration';
import { StorageService } from '../../services/storageService';
import { NotificationService } from '../../services/notificationService';

const DOMAIN_MUTATION_KEYS = new Set<keyof AppState>([
  'slots',
  'coaches',
  'drills',
  'checklist',
  'availability',
  'sectorGear',
  'firstAid',
  'fixtures',
  'customSundayTemplates',
  'blitzTournaments',
  'whatsAppGroups',
  'players',
  'attendance',
  'eapConfig',
  'kitInventory',
  'curriculumProgress',
]);

function stampLocalMutation(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LAST_LOCAL_MUTATION, new Date().toISOString());
  } catch {
    // ignore storage errors
  }
}

/**
 * LocalStorage adapter implementation wrapping the established StorageService and keys.
 * Preserves 100% of existing Old Alex localStorage data.
 */
export class LocalStoragePersistenceAdapter implements PersistenceAdapter {
  public load(): Partial<AppState> {
    const validated = loadValidatedDomainData();

    return {
      slots: validated.slots,
      coaches: validated.coaches,
      drills: validated.drills,
      checklist: validated.checklist,
      availability: validated.availability,
      sectorGear: validated.sectorGear,
      firstAid: validated.firstAid,
      fixtures: validated.fixtures,
      customSundayTemplates: validated.customSundayTemplates,
      blitzTournaments: validated.blitzTournaments,
      whatsAppGroups: validated.whatsAppGroups,
      players: validated.players,
      attendance: validated.attendance,
      notifications: validated.notifications,
      eapConfig: validated.eapConfig,
      kitInventory: validated.kitInventory,
      curriculumProgress: validated.curriculumProgress,
      sectors: validated.sectors,
      isSunMode: validated.isSunMode,
      isSidebarCollapsed: validated.isSidebarCollapsed,
      isSimulatingOffline: validated.isSimulatingOffline,
      isDirectorUnlocked: validated.isDirectorUnlocked,
      directorPin: validated.directorPin,
    };
  }

  public save(state: Partial<AppState>): void {
    if (state.slots !== undefined) this.saveKey('slots', state.slots);
    if (state.coaches !== undefined) this.saveKey('coaches', state.coaches);
    if (state.drills !== undefined) this.saveKey('drills', state.drills);
    if (state.checklist !== undefined) this.saveKey('checklist', state.checklist);
    if (state.availability !== undefined) this.saveKey('availability', state.availability);
    if (state.sectorGear !== undefined) this.saveKey('sectorGear', state.sectorGear);
    if (state.firstAid !== undefined) this.saveKey('firstAid', state.firstAid);
    if (state.fixtures !== undefined) this.saveKey('fixtures', state.fixtures);
    if (state.customSundayTemplates !== undefined)
      this.saveKey('customSundayTemplates', state.customSundayTemplates);
    if (state.blitzTournaments !== undefined)
      this.saveKey('blitzTournaments', state.blitzTournaments);
    if (state.whatsAppGroups !== undefined)
      this.saveKey('whatsAppGroups', state.whatsAppGroups);
    if (state.players !== undefined) this.saveKey('players', state.players);
    if (state.attendance !== undefined) this.saveKey('attendance', state.attendance);
    if (state.notifications !== undefined) this.saveKey('notifications', state.notifications);
    if (state.eapConfig !== undefined) this.saveKey('eapConfig', state.eapConfig);
    if (state.kitInventory !== undefined) this.saveKey('kitInventory', state.kitInventory);
    if (state.curriculumProgress !== undefined)
      this.saveKey('curriculumProgress', state.curriculumProgress);
    if (state.isSunMode !== undefined) this.saveKey('isSunMode', state.isSunMode);
    if (state.isSidebarCollapsed !== undefined)
      this.saveKey('isSidebarCollapsed', state.isSidebarCollapsed);
    if (state.isSimulatingOffline !== undefined)
      this.saveKey('isSimulatingOffline', state.isSimulatingOffline);
    if (state.isDirectorUnlocked !== undefined)
      this.saveKey('isDirectorUnlocked', state.isDirectorUnlocked);
    if (state.directorPin !== undefined) this.saveKey('directorPin', state.directorPin);
    if (state.selectedDate !== undefined) this.saveKey('selectedDate', state.selectedDate);
  }

  public saveKey<K extends keyof AppState>(key: K, value: AppState[K]): void {
    switch (key) {
      case 'slots':
        StorageService.saveSlots(value as AppState['slots']);
        break;
      case 'coaches':
        StorageService.saveCoaches(value as AppState['coaches']);
        break;
      case 'drills':
        StorageService.saveDrills(value as AppState['drills']);
        break;
      case 'checklist':
        StorageService.saveChecklist(value as AppState['checklist']);
        break;
      case 'availability':
        StorageService.saveAvailability(value as AppState['availability']);
        break;
      case 'sectorGear':
        StorageService.saveSectorGear(value as AppState['sectorGear']);
        break;
      case 'firstAid':
        StorageService.saveFirstAid(value as AppState['firstAid']);
        break;
      case 'fixtures':
        StorageService.saveFixtures(value as AppState['fixtures']);
        break;
      case 'customSundayTemplates':
        safeSetStorage(STORAGE_KEYS.CUSTOM_TEMPLATES, value);
        break;
      case 'blitzTournaments':
        StorageService.saveBlitzTournaments(value as AppState['blitzTournaments']);
        break;
      case 'whatsAppGroups':
        StorageService.saveWhatsAppGroups(value as AppState['whatsAppGroups']);
        break;
      case 'players':
        StorageService.savePlayers(value as AppState['players']);
        break;
      case 'attendance':
        safeSetStorage(STORAGE_KEYS.ATTENDANCE, value);
        break;
      case 'notifications':
        NotificationService.saveNotifications(value as AppState['notifications']);
        break;
      case 'eapConfig':
        safeSetStorage(STORAGE_KEYS.EAP_CONFIG, value);
        break;
      case 'kitInventory':
        safeSetStorage(STORAGE_KEYS.KIT_INVENTORY, value);
        break;
      case 'curriculumProgress':
        safeSetStorage(STORAGE_KEYS.CURRICULUM_PROGRESS, value);
        break;
      case 'isSunMode':
        StorageService.saveSunMode(value as AppState['isSunMode']);
        break;
      case 'isSidebarCollapsed':
        StorageService.saveSidebarCollapsed(value as AppState['isSidebarCollapsed']);
        break;
      case 'isSimulatingOffline':
        StorageService.setOfflineSimMode(value as AppState['isSimulatingOffline']);
        break;
      case 'isDirectorUnlocked':
        StorageService.setDirectorUnlocked(value as AppState['isDirectorUnlocked']);
        break;
      case 'directorPin':
        StorageService.setDirectorPin(value as AppState['directorPin']);
        break;
      case 'selectedDate':
        safeSetStorage(STORAGE_KEYS.SELECTED_DATE, value);
        break;
      default:
        // Ephemeral state keys (navigation, modals, toast) are intentionally unpersisted
        break;
    }

    if (DOMAIN_MUTATION_KEYS.has(key)) {
      stampLocalMutation();
    }
  }

  public loadKey<K extends keyof AppState>(key: K): AppState[K] | undefined {
    switch (key) {
      case 'selectedDate':
        return safeGetStorage<string | undefined>(
          STORAGE_KEYS.SELECTED_DATE,
          undefined
        ) as AppState[K] | undefined;
      case 'notifications':
        return NotificationService.getNotifications() as AppState[K];
      default:
        return undefined;
    }
  }
}

export const persistenceAdapter = new LocalStoragePersistenceAdapter();
