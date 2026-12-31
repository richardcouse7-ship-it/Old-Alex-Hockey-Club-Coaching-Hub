import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildFullVaultSnapshot,
  checkRemoteBackupConflict,
  getSyncStatus,
  recordDriveBackupTimestamp,
  setAutoBackupEnabled,
} from '../googleDriveSyncManager';
import { GoogleIntegrationService } from '../googleIntegrationService';
import { STORAGE_KEYS } from '../../store/persistence/migration';

describe('googleDriveSyncManager', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('reports Not Connected — Local Only when signed out', () => {
    const status = getSyncStatus();
    expect(status.isConnected).toBe(false);
    expect(status.connectionLabel).toBe('Not Connected — Local Only');
  });

  it('tracks unsaved local changes relative to last Drive backup timestamp', () => {
    localStorage.setItem(STORAGE_KEYS.LAST_LOCAL_MUTATION, '2027-01-10T10:00:00.000Z');
    expect(getSyncStatus().hasUnsavedLocalChanges).toBe(true);

    recordDriveBackupTimestamp('2027-01-10T11:00:00.000Z');
    expect(getSyncStatus().hasUnsavedLocalChanges).toBe(false);

    localStorage.setItem(STORAGE_KEYS.LAST_LOCAL_MUTATION, '2027-01-10T12:00:00.000Z');
    expect(getSyncStatus().hasUnsavedLocalChanges).toBe(true);

    setAutoBackupEnabled(true);
    expect(getSyncStatus().autoBackupEnabled).toBe(true);
  });

  it('builds a complete snapshot including EAP, Kit Inventory, and Curriculum Progress', () => {
    const snapshot = buildFullVaultSnapshot();
    expect(snapshot.version).toBe('2.0.0');
    expect(snapshot.eapConfig).toBeDefined();
    expect(snapshot.kitInventory).toBeDefined();
    expect(snapshot.curriculumProgress).toBeDefined();
  });

  it('detects remote backup conflicts when local edits occurred after last Drive backup', async () => {
    vi.spyOn(GoogleIntegrationService, 'getAuthStatus').mockReturnValue({
      accessToken: 'tok',
      expiresAt: Date.now() + 3600_000,
      userName: 'Test Director',
      userPicture: null,
      isSignedIn: true,
      userEmail: 'test@example.com',
    });
    vi.spyOn(GoogleIntegrationService, 'listBackupsFromDrive').mockResolvedValue([
      {
        id: 'file-1',
        name: 'oldalex_backup.json',
        createdTime: '2027-01-10T09:00:00.000Z',
      },
    ]);
    recordDriveBackupTimestamp('2027-01-10T09:00:00.000Z');
    localStorage.setItem(STORAGE_KEYS.LAST_LOCAL_MUTATION, '2027-01-10T10:30:00.000Z');

    const conflict = await checkRemoteBackupConflict();
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.latestRemote?.id).toBe('file-1');
  });
});
