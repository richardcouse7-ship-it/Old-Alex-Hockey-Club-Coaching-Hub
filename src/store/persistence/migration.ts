import {
  COACHES,
  DRILLS,
  INITIAL_COACH_AVAILABILITY,
  INITIAL_FIRST_AID,
  INITIAL_FIXTURES,
  INITIAL_PREP_CHECKLIST,
  INITIAL_SECTOR_GEAR,
  INITIAL_SESSION_SLOTS,
  PITCH_SECTORS,
} from '../../data/initialData';
import {
  Coach,
  CoachAvailability,
  Drill,
  FirstAidIncident,
  MatchFixture,
  Player,
  SectorGearAllocation,
  SessionSlot,
  SundayMasterTemplate,
  SundayPrepChecklist,
  ClubWhatsAppGroup,
  BlitzTournament,
  AppNotification,
  EapConfig,
  KitInventoryState,
  CurriculumGroupProgress,
} from '../../types';
import { normalizeAwaySlot } from '../../utils/awayFixtureUtils';
import { inferDrillTaxonomy } from '../../data/drillTaxonomy';
import { dedupeSlots, dedupeFixtures } from '../../utils/dedupeUtils';
import { isValidCoachPersonName } from '../../utils/scheduleImportParser';
import { NotificationService } from '../../services/notificationService';
import { isValidPrivatePin } from '../slices/preferencesSlice';

export const STORAGE_KEYS = {
  SLOTS: 'oldalex_session_slots_v2',
  DRILLS: 'oldalex_drills_v1',
  COACHES: 'oldalex_coaches_v2',
  CHECKLIST: 'oldalex_prep_checklist_v1',
  NOTIFICATIONS: 'oldalex_notifications_v1',
  OFFLINE_SIM: 'oldalex_offline_sim_mode',
  AVAILABILITY: 'oldalex_coach_availability_v2',
  GEAR: 'oldalex_sector_gear_v2',
  FIRST_AID: 'oldalex_first_aid_v2',
  DIRECTOR_UNLOCKED: 'oldalex_director_unlocked_v1',
  DIRECTOR_PIN: 'oldalex_director_pin_v1',
  FIXTURES: 'oldalex_fixtures_v2',
  CUSTOM_TEMPLATES: 'oldalex_custom_sunday_templates_v1',
  WHATSAPP_GROUPS: 'oldalex_whatsapp_groups_v1',
  PLAYERS: 'oldalex_players_v2',
  ATTENDANCE: 'oldalex_attendance_v2',
  BLITZ_TOURNAMENTS: 'oldalex_blitz_tournaments_v2',
  SUN_MODE: 'oldalex_sun_mode_v1',
  SIDEBAR_COLLAPSED: 'oldalex_sidebar_collapsed_v1',
  SELECTED_DATE: 'oldalex_selected_date_v2',
  LINKED_GOOGLE_SHEET: 'oldalex_linked_fixtures_sheet_url_v1',
  LINKED_GOOGLE_SHEET_GID: 'oldalex_linked_fixtures_sheet_gid_v1',
  LINKED_GOOGLE_SHEET_TABS: 'oldalex_linked_fixtures_sheet_tabs_v1',
  LAST_GOOGLE_SHEET_SYNC: 'oldalex_linked_fixtures_sheet_sync_v1',
  DIRECTOR_EMAIL: 'oldalex_director_email_v1',
  DIRECTOR_NAME: 'oldalex_director_name_v1',
  PWA_BANNER_DISMISSED: 'oldalex_pwa_banner_dismissed',
  EAP_CONFIG: 'oldalex_eap_config_v1',
  KIT_INVENTORY: 'oldalex_kit_inventory_v1',
  CURRICULUM_PROGRESS: 'oldalex_curriculum_progress_v1',
  LAST_LOCAL_MUTATION: 'oldalex_last_local_mutation_v1',
  LAST_DRIVE_BACKUP: 'oldalex_last_drive_backup_v1',
  DRIVE_AUTO_BACKUP: 'oldalex_drive_auto_backup_v1',
  COACH_ROLES_SCRUBBED_V1: 'oldalex_coach_roles_contacts_scrub_v1',
} as const;

export const DEFAULT_EAP_CONFIG: EapConfig = {
  contacts: [
    {
      id: 'eap-emergency',
      label: 'Emergency Services (Ambulance / Fire / Gardaí)',
      roleBadge: 'Immediate Priority',
      description: 'National immediate emergency response (or 112 from mobile).',
      phone: '999',
      isPublicEmergency: true,
      isVerified: true,
    },
    {
      id: 'eap-stvincents',
      label: "St. Vincent's University Hospital A&E",
      roleBadge: 'Local Acute A&E',
      description: 'Elm Park, Dublin 4 — closest adult acute emergency hospital.',
      phone: '(01) 221 4000',
      isPublicEmergency: true,
      isVerified: true,
    },
    {
      id: 'eap-crumlin',
      label: "CHI Crumlin Children's Emergency (Pediatric)",
      roleBadge: 'Pediatric Trauma',
      description: 'Specialist pediatric emergency department for youth players under 16.',
      phone: '(01) 409 6100',
      isPublicEmergency: true,
      isVerified: true,
    },
    {
      id: 'eap-director',
      label: 'Director of Coaching / Head of Youth',
      roleBadge: 'Head of Youth',
      description: 'Enter verified mobile number before relying on pitchside fast-dial.',
      phone: '',
      isVerified: false,
    },
    {
      id: 'eap-safeguarding',
      label: "Club Children's Officer / Safeguarding",
      roleBadge: 'Safeguarding',
      description: 'Hockey Ireland designated safeguarding contact — verify number.',
      phone: '',
      isVerified: false,
    },
    {
      id: 'eap-caretaker',
      label: 'Milltown Turf Grounds & Clubhouse Caretaker',
      roleBadge: 'Facility Lead',
      description: 'Floodlights, defib cabinet access & gate keys — verify number.',
      phone: '',
      isVerified: false,
    },
  ],
  aedLocation: 'Milltown Clubhouse Exterior Wall (Pitch 1 North gate)',
  aedAccessNotes: 'Unverified — confirm exact green cabinet location, lock/release mechanism, and pad expiry date on-site.',
  aedVerified: false,
};

export const DEFAULT_KIT_INVENTORY: KitInventoryState = {
  icePacks: 0,
  icePackLowThreshold: 4,
  missingKitReports: [],
};

/**
 * Safely parse JSON from localStorage with fallback
 */
export function safeGetStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    const parsed = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return defaultValue;
    return parsed as T;
  } catch (err) {
    console.warn(`[PersistenceMigration] Safe fallback triggered for key: ${key}`, err);
    return defaultValue;
  }
}

/**
 * Safely write JSON to localStorage
 */
export function safeSetStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[PersistenceMigration] LocalStorage write failed for key: ${key}`, err);
  }
}

/**
 * Canonical comparison key for matching coach names across curly/straight apostrophes,
 * hyphens, spacing, casing, and known club spelling aliases.
 */
export function normalizeCoachKey(name: string): string {
  const trimmed = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (trimmed === 'daisy dillon mansfield' || trimmed === 'daisy dillon malone') {
    return 'daisy dillon';
  }
  if (trimmed === 'anya' || trimmed === 'anya bowyers') return 'anya';
  if (trimmed === 'carmen meta' || trimmed === 'carmen-meta hayes') return 'carmen meta';
  if (trimmed === 'parent avril') return 'avril';
  if (trimmed === 'parent ronan') return 'ronan';
  const collapsed = trimmed.replace(/['’`-]/g, '').replace(/\s+/g, '');
  if (collapsed === 'emeliegalvin') return 'emiliegalvin';
  if (collapsed === 'carmenmetahayes') return 'carmen meta';
  if (collapsed === 'daisydillonmalone' || collapsed === 'daisydillonmansfield') return 'daisy dillon';
  return collapsed;
}

/**
 * Deduplicates coaches by normalized name and strips obviously invalid non-person
 * CSV import artifacts (e.g. class labels, "Ref Provided", venue strings) while
 * keeping every real coach record intact.
 */
export function sanitizeCoachesRoster(coaches: Coach[]): Coach[] {
  const seen = new Map<string, Coach>();
  const cleaned: Coach[] = [];

  for (const coach of coaches) {
    if (!coach || typeof coach.name !== 'string') continue;
    let displayName = coach.name.trim();
    let role = coach.role || 'Youth Coach';

    // Clean legacy parent-prefix placeholders cleanly while preserving IDs
    if (/^parent\s+avril$/i.test(displayName)) {
      displayName = 'Avril';
    } else if (/^parent\s+ronan$/i.test(displayName)) {
      displayName = 'Ronan';
    }

    if (!isValidCoachPersonName(displayName)) {
      continue;
    }

    const key = normalizeCoachKey(displayName);
    if (!seen.has(key)) {
      const normalizedCoach: Coach = { ...coach, name: displayName, role };
      seen.set(key, normalizedCoach);
      cleaned.push(normalizedCoach);
    }
  }

  return cleaned;
}

/**
 * Non-destructive merge helper to sync existing coaches with master roster.
 * Preserves existing coach modifications, assigned slots, and availability records.
 */
export function syncWithMasterRoster(existingCoaches: Coach[], masterCoaches: Coach[]): Coach[] {
  const sanitizedExisting = sanitizeCoachesRoster(existingCoaches);
  const existingMap = new Map(sanitizedExisting.map((c) => [normalizeCoachKey(c.name), c]));
  const merged = [...sanitizedExisting];

  for (const master of masterCoaches) {
    const key = normalizeCoachKey(master.name);
    if (!existingMap.has(key)) {
      merged.push(master);
      existingMap.set(key, master);
    } else {
      const existing = existingMap.get(key);
      if (existing && master.name.length > existing.name.length) {
        existing.name = master.name;
        if (master.initials) existing.initials = master.initials;
        if (master.email) existing.email = master.email;
      }
    }
  }
  return merged;
}

/**
 * Defensive migration and fallback validator for initial store load.
 * Guarantees existing user data wins while ensuring malformed payloads never crash startup.
 */
export function loadValidatedDomainData() {
  const rawSlots = safeGetStorage<SessionSlot[]>(STORAGE_KEYS.SLOTS, INITIAL_SESSION_SLOTS);
  const slots = Array.isArray(rawSlots)
    ? dedupeSlots(rawSlots.map(normalizeAwaySlot))
    : dedupeSlots(INITIAL_SESSION_SLOTS.map(normalizeAwaySlot));

  const storedCoaches = safeGetStorage<Coach[]>(STORAGE_KEYS.COACHES, COACHES);
  let coaches = Array.isArray(storedCoaches)
    ? syncWithMasterRoster(storedCoaches, COACHES)
    : COACHES;

  // One-time non-destructive migration: label all coaches apart from Richard Couse as
  // "Youth Coach" and clear stored contact details, while preserving subsequent manual edits.
  try {
    const hasPersistedCoaches = localStorage.getItem(STORAGE_KEYS.COACHES) !== null;
    const alreadyScrubbed = localStorage.getItem(STORAGE_KEYS.COACH_ROLES_SCRUBBED_V1) === 'true';
    if (hasPersistedCoaches && !alreadyScrubbed && Array.isArray(coaches)) {
      const directorKey = normalizeCoachKey('Richard Couse');
      coaches = coaches.map((coach) => {
        const isDirector = normalizeCoachKey(coach.name) === directorKey;
        return {
          ...coach,
          role: isDirector ? coach.role || 'Director of Coaching / Head of Youth' : 'Youth Coach',
          phone: '',
          email: '',
        };
      });
      safeSetStorage(STORAGE_KEYS.COACHES, coaches);
      localStorage.setItem(STORAGE_KEYS.COACH_ROLES_SCRUBBED_V1, 'true');
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }

  // Drills: Non-destructively backfill taxonomy & verified sources onto legacy persisted drills
  // while preserving user edits and custom drills, then append newly shipped curriculum drills.
  const rawStoredDrills = safeGetStorage<unknown>(STORAGE_KEYS.DRILLS, DRILLS);
  const storedDrills = Array.isArray(rawStoredDrills) ? (rawStoredDrills as Drill[]) : DRILLS;
  const seedDrillsById = new Map(DRILLS.map((d) => [d.id, d]));
  const migratedDrills: Drill[] = storedDrills
    .filter((d): d is Drill => Boolean(d && typeof d === 'object' && d.id))
    .map((drill) => {
      const seed = seedDrillsById.get(drill.id);
      const inferred = inferDrillTaxonomy(drill);
      return {
        ...drill,
        technicalFocusGroup:
          drill.technicalFocusGroup || seed?.technicalFocusGroup || inferred.technicalFocusGroup,
        subGenre: drill.subGenre || seed?.subGenre || inferred.subGenre,
        source: drill.source || seed?.source,
      };
    });
  const missingDrills = DRILLS.filter((d) => !migratedDrills.some((s) => s.id === d.id));
  const drills = missingDrills.length > 0 ? [...migratedDrills, ...missingDrills] : migratedDrills;

  const checklist = safeGetStorage<SundayPrepChecklist[]>(STORAGE_KEYS.CHECKLIST, INITIAL_PREP_CHECKLIST);
  const availability = safeGetStorage<CoachAvailability[]>(STORAGE_KEYS.AVAILABILITY, INITIAL_COACH_AVAILABILITY);
  const sectorGear = safeGetStorage<SectorGearAllocation[]>(STORAGE_KEYS.GEAR, INITIAL_SECTOR_GEAR);
  const firstAid = safeGetStorage<FirstAidIncident[]>(STORAGE_KEYS.FIRST_AID, INITIAL_FIRST_AID);
  const rawFixtures = safeGetStorage<MatchFixture[]>(STORAGE_KEYS.FIXTURES, INITIAL_FIXTURES);
  const fixtures = Array.isArray(rawFixtures) ? dedupeFixtures(rawFixtures) : dedupeFixtures(INITIAL_FIXTURES);
  const customTemplates = safeGetStorage<SundayMasterTemplate[]>(STORAGE_KEYS.CUSTOM_TEMPLATES, []);
  const blitzTournaments = safeGetStorage<BlitzTournament[]>(STORAGE_KEYS.BLITZ_TOURNAMENTS, []);
  const whatsAppGroups = safeGetStorage<ClubWhatsAppGroup[]>(STORAGE_KEYS.WHATSAPP_GROUPS, []);
  const players = safeGetStorage<Player[]>(STORAGE_KEYS.PLAYERS, []);
  const attendance = safeGetStorage<Record<string, any>>(STORAGE_KEYS.ATTENDANCE, {});
  const notifications: AppNotification[] = NotificationService.getNotifications();

  // EAP Config (public verified numbers + unverified club slots by default)
  const rawEap = safeGetStorage<Partial<EapConfig> | null>(STORAGE_KEYS.EAP_CONFIG, null);
  const eapConfig: EapConfig =
    rawEap && Array.isArray(rawEap.contacts) && rawEap.contacts.length > 0
      ? {
          contacts: rawEap.contacts,
          aedLocation: rawEap.aedLocation || DEFAULT_EAP_CONFIG.aedLocation,
          aedAccessNotes: rawEap.aedAccessNotes || DEFAULT_EAP_CONFIG.aedAccessNotes,
          aedVerified: Boolean(rawEap.aedVerified),
          aedVerifiedAt: rawEap.aedVerifiedAt,
        }
      : DEFAULT_EAP_CONFIG;

  // Kit Inventory (persisted ice pack stock & missing/damaged kit reports)
  const rawKit = safeGetStorage<Partial<KitInventoryState> | null>(STORAGE_KEYS.KIT_INVENTORY, null);
  const kitInventory: KitInventoryState = rawKit && typeof rawKit === 'object'
    ? {
        icePacks: typeof rawKit.icePacks === 'number' ? rawKit.icePacks : DEFAULT_KIT_INVENTORY.icePacks,
        icePackLowThreshold:
          typeof rawKit.icePackLowThreshold === 'number'
            ? rawKit.icePackLowThreshold
            : DEFAULT_KIT_INVENTORY.icePackLowThreshold,
        missingKitReports: Array.isArray(rawKit.missingKitReports) ? rawKit.missingKitReports : [],
      }
    : DEFAULT_KIT_INVENTORY;

  // Curriculum Progress (interactive Phase 1–4 sign-offs per age group)
  const rawCurriculum = safeGetStorage<Record<string, CurriculumGroupProgress>>(
    STORAGE_KEYS.CURRICULUM_PROGRESS,
    {}
  );
  const curriculumProgress =
    rawCurriculum && typeof rawCurriculum === 'object' && !Array.isArray(rawCurriculum)
      ? rawCurriculum
      : {};

  // Preferences (never default to or retain a retired default PIN)
  const isSunMode = safeGetStorage<boolean>(STORAGE_KEYS.SUN_MODE, false);
  const isSidebarCollapsed = safeGetStorage<boolean>(STORAGE_KEYS.SIDEBAR_COLLAPSED, false);
  const isSimulatingOffline = safeGetStorage<boolean>(STORAGE_KEYS.OFFLINE_SIM, false);
  const rawDirectorPin = safeGetStorage<string>(STORAGE_KEYS.DIRECTOR_PIN, '');
  const candidatePin = typeof rawDirectorPin === 'string' ? rawDirectorPin.trim() : '';
  const directorPin = isValidPrivatePin(candidatePin) ? candidatePin : '';
  const rawDirectorUnlocked = safeGetStorage<boolean>(STORAGE_KEYS.DIRECTOR_UNLOCKED, false);
  const isDirectorUnlocked = Boolean(rawDirectorUnlocked) && Boolean(directorPin);

  // Scrub retired/invalid PIN from localStorage so existing browsers must rotate
  if (candidatePin && !directorPin) {
    safeSetStorage(STORAGE_KEYS.DIRECTOR_PIN, '');
    safeSetStorage(STORAGE_KEYS.DIRECTOR_UNLOCKED, false);
  }

  return {
    slots,
    coaches: Array.isArray(coaches) ? coaches : COACHES,
    drills: Array.isArray(drills) ? drills : DRILLS,
    checklist: Array.isArray(checklist) ? checklist : INITIAL_PREP_CHECKLIST,
    availability: Array.isArray(availability) ? availability : INITIAL_COACH_AVAILABILITY,
    sectorGear: Array.isArray(sectorGear) ? sectorGear : INITIAL_SECTOR_GEAR,
    firstAid: Array.isArray(firstAid) ? firstAid : INITIAL_FIRST_AID,
    fixtures,
    customSundayTemplates: Array.isArray(customTemplates) ? customTemplates : [],
    blitzTournaments: Array.isArray(blitzTournaments) ? blitzTournaments : [],
    whatsAppGroups: Array.isArray(whatsAppGroups) ? whatsAppGroups : [],
    players: Array.isArray(players) ? players : [],
    attendance: typeof attendance === 'object' && attendance !== null && !Array.isArray(attendance) ? attendance : {},
    notifications: Array.isArray(notifications) ? notifications : [],
    eapConfig,
    kitInventory,
    curriculumProgress,
    sectors: PITCH_SECTORS,
    isSunMode: Boolean(isSunMode),
    isSidebarCollapsed: Boolean(isSidebarCollapsed),
    isSimulatingOffline: Boolean(isSimulatingOffline),
    isDirectorUnlocked: Boolean(isDirectorUnlocked),
    directorPin,
  };
}
