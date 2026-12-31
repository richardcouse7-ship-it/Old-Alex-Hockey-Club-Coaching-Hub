import { useAppStore } from '../store';
import { STORAGE_KEYS, safeGetStorage, safeSetStorage } from '../store/persistence/migration';
import { ExportService } from './exportService';
import { GoogleIntegrationService } from './googleIntegrationService';
import { GoogleDriveBackupFile, HubBackupData } from '../types';

export interface DriveSyncStatus {
  isConnected: boolean;
  lastLocalMutationAt: string | null;
  lastDriveBackupAt: string | null;
  autoBackupEnabled: boolean;
  hasUnsavedLocalChanges: boolean;
  connectionLabel: 'Connected' | 'Not Connected — Local Only';
}

export interface DriveConflictCheck {
  hasConflict: boolean;
  latestRemote: GoogleDriveBackupFile | null;
  reason?: string;
}

/**
 * Builds a complete, versioned JSON snapshot of the Hub's authoritative Zustand store
 * including P0–P3 state slices (EAP config, kit inventory, curriculum progress).
 */
export function buildFullVaultSnapshot(): HubBackupData {
  const state = useAppStore.getState();
  return {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    director: 'Director of Coaching',
    slots: state.slots,
    drills: state.drills,
    coaches: state.coaches,
    availability: state.availability,
    sectorGear: state.sectorGear,
    firstAid: state.firstAid,
    fixtures: state.fixtures,
    players: state.players,
    attendance: state.attendance,
    customSundayTemplates: state.customSundayTemplates,
    whatsAppGroups: state.whatsAppGroups,
    checklist: state.checklist,
    blitzTournaments: state.blitzTournaments,
    eapConfig: state.eapConfig,
    kitInventory: state.kitInventory,
    curriculumProgress: state.curriculumProgress,
  };
}

export function getAutoBackupEnabled(): boolean {
  return safeGetStorage<boolean>(STORAGE_KEYS.DRIVE_AUTO_BACKUP, false);
}

export function setAutoBackupEnabled(enabled: boolean): void {
  safeSetStorage(STORAGE_KEYS.DRIVE_AUTO_BACKUP, Boolean(enabled));
}

export function getLastLocalMutationAt(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.LAST_LOCAL_MUTATION);
  } catch {
    return null;
  }
}

export function getLastDriveBackupAt(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.LAST_DRIVE_BACKUP);
  } catch {
    return null;
  }
}

export function recordDriveBackupTimestamp(isoTimestamp: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LAST_DRIVE_BACKUP, isoTimestamp);
  } catch {
    // ignore storage errors
  }
}

export function getSyncStatus(): DriveSyncStatus {
  const isConnected = GoogleIntegrationService.getAuthStatus().isSignedIn;
  const lastLocalMutationAt = getLastLocalMutationAt();
  const lastDriveBackupAt = getLastDriveBackupAt();
  const autoBackupEnabled = getAutoBackupEnabled();

  let hasUnsavedLocalChanges = false;
  if (lastLocalMutationAt) {
    if (!lastDriveBackupAt) {
      hasUnsavedLocalChanges = true;
    } else {
      hasUnsavedLocalChanges =
        Date.parse(lastLocalMutationAt) > Date.parse(lastDriveBackupAt);
    }
  }

  return {
    isConnected,
    lastLocalMutationAt,
    lastDriveBackupAt,
    autoBackupEnabled,
    hasUnsavedLocalChanges,
    connectionLabel: isConnected ? 'Connected' : 'Not Connected — Local Only',
  };
}

export async function pushVaultToDrive(): Promise<GoogleDriveBackupFile> {
  const auth = GoogleIntegrationService.getAuthStatus();
  if (!auth.isSignedIn) {
    throw new Error('Google Drive is not connected. Connect your Google account first.');
  }
  const snapshot = buildFullVaultSnapshot();
  const uploaded = await GoogleIntegrationService.backupVaultToDrive(snapshot);
  recordDriveBackupTimestamp(new Date().toISOString());
  return uploaded;
}

export async function checkRemoteBackupConflict(): Promise<DriveConflictCheck> {
  const auth = GoogleIntegrationService.getAuthStatus();
  if (!auth.isSignedIn) {
    return { hasConflict: false, latestRemote: null };
  }
  const backups = await GoogleIntegrationService.listBackupsFromDrive();
  if (backups.length === 0) {
    return { hasConflict: false, latestRemote: null };
  }
  const sorted = [...backups].sort(
    (a, b) => Date.parse(b.createdTime) - Date.parse(a.createdTime)
  );
  const latestRemote = sorted[0];
  const lastLocal = getLastLocalMutationAt();
  const lastBackup = getLastDriveBackupAt();

  if (lastLocal && lastBackup && Date.parse(lastLocal) > Date.parse(lastBackup)) {
    return {
      hasConflict: true,
      latestRemote,
      reason:
        'You have local changes made after your last Drive backup. Pulling will overwrite those local edits.',
    };
  }

  return { hasConflict: false, latestRemote };
}

export async function pullVaultFromDrive(fileId: string): Promise<HubBackupData> {
  const raw = await GoogleIntegrationService.downloadBackupContent(fileId);
  const parsed = ExportService.validateAndParseBackup(raw);
  if (!parsed) {
    throw new Error('The selected Google Drive file is not a valid Old Alex backup snapshot.');
  }
  recordDriveBackupTimestamp(new Date().toISOString());
  return parsed;
}
