import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Mail,
  HardDrive,
  Cloud,
  Check,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  Download,
  Upload,
  Lock,
  Sparkles,
  Key,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
} from 'lucide-react';
import {
  GoogleIntegrationService,
  AUTHORIZED_DIRECTOR_EMAIL,
  DRIVE_FOLDER_NAME,
} from '../../services/googleIntegrationService';
import { GoogleSheetSyncService } from '../../services/googleSheetSyncService';
import {
  getSyncStatus,
  pushVaultToDrive,
  pullVaultFromDrive,
  checkRemoteBackupConflict,
  setAutoBackupEnabled,
} from '../../services/googleDriveSyncManager';
import { useAppStore } from '../../store';
import { GoogleAuthStatus, GoogleDriveBackupFile } from '../../types';

interface GoogleIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreFromBackup?: (restoredData: unknown) => void;
  showToast: (msg: string) => void;
}

export const GoogleIntegrationModal: React.FC<GoogleIntegrationModalProps> = ({
  isOpen,
  onClose,
  onRestoreFromBackup,
  showToast,
}) => {
  const [authStatus, setAuthStatus] = useState<GoogleAuthStatus>(
    GoogleIntegrationService.getAuthStatus()
  );
  const [clientIdInput, setClientIdInput] = useState<string>(
    GoogleIntegrationService.getClientId()
  );
  const [isConnecting, setIsConnecting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [driveBackups, setDriveBackups] = useState<GoogleDriveBackupFile[]>([]);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [lastBackupSuccess, setLastBackupSuccess] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [isClientIdMissing, setIsClientIdMissing] = useState(false);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [directorEmailInput, setDirectorEmailInput] = useState<string>(() =>
    GoogleIntegrationService.getDirectorEmail()
  );
  const [sheetUrlInput, setSheetUrlInput] = useState<string>(() =>
    GoogleSheetSyncService.getLinkedSheetUrl()
  );
  const [lastSheetSyncSuccess, setLastSheetSyncSuccess] = useState<string | null>(() =>
    GoogleSheetSyncService.getLastSyncTimestamp()
  );
  const [syncStatus, setSyncStatus] = useState(() => getSyncStatus());
  const slotsCount = useAppStore((s) => s.slots.length);
  const coachesCount = useAppStore((s) => s.coaches.length);
  const drillsCount = useAppStore((s) => s.drills.length);
  const fixturesCount = useAppStore((s) => s.fixtures.length);
  const playersCount = useAppStore((s) => s.players.length);
  const clientIdInputRef = useRef<HTMLInputElement>(null);

  const handleSyncGoogleSheetFixtures = async () => {
    setIsSyncingSheet(true);
    try {
      if (sheetUrlInput.trim()) {
        GoogleSheetSyncService.setLinkedSheetUrl(sheetUrlInput.trim());
      }
      const summary = await GoogleSheetSyncService.syncToStore(sheetUrlInput);
      setLastSheetSyncSuccess(summary.timestamp);
      showToast(
        `Synced ${summary.importedCount + summary.updatedCount} Inter fixtures from Google Sheets! (Inter A–E)`
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Google Sheet sync failed.');
    } finally {
      setIsSyncingSheet(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const current = GoogleIntegrationService.getAuthStatus();
      setAuthStatus(current);
      setClientIdInput(GoogleIntegrationService.getClientId());
      setDirectorEmailInput(GoogleIntegrationService.getDirectorEmail());
      setSheetUrlInput(GoogleSheetSyncService.getLinkedSheetUrl());
      setSyncStatus(getSyncStatus());
      setConnectError(null);
      setIsClientIdMissing(false);
      if (current.isSignedIn) {
        loadDriveBackups();
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveClientId = () => {
    if (!clientIdInput.trim()) {
      setConnectError('Please enter a valid Google OAuth Client ID.');
      setIsClientIdMissing(true);
      return;
    }
    setConnectError(null);
    setIsClientIdMissing(false);
    GoogleIntegrationService.setClientId(clientIdInput);
    showToast('Google OAuth Client ID saved!');
  };

  const handleConnect = async () => {
    if (!clientIdInput.trim()) {
      const msg = 'Please enter your Google OAuth Client ID first.';
      setConnectError(msg);
      setIsClientIdMissing(true);
      setShowSetupGuide(true);
      showToast(msg);
      setTimeout(() => {
        clientIdInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        clientIdInputRef.current?.focus();
      }, 100);
      return;
    }
    setConnectError(null);
    setIsClientIdMissing(false);
    GoogleIntegrationService.setClientId(clientIdInput);
    setIsConnecting(true);
    try {
      const status = await GoogleIntegrationService.requestToken();
      setAuthStatus(status);
      showToast(`Connected as ${status.userEmail || configuredDirectorEmail || 'Google account'}!`);
      loadDriveBackups();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google authorization failed.';
      setConnectError(msg);
      showToast(msg);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    GoogleIntegrationService.signOut();
    setAuthStatus(GoogleIntegrationService.getAuthStatus());
    setDriveBackups([]);
    setConnectError(null);
    setIsClientIdMissing(false);
    showToast('Disconnected from Google.');
  };

  const loadDriveBackups = async () => {
    setIsLoadingBackups(true);
    try {
      const files = await GoogleIntegrationService.listBackupsFromDrive();
      setDriveBackups(files);
    } catch (err) {
      console.warn('Could not load drive backups:', err);
    } finally {
      setIsLoadingBackups(false);
    }
  };

  const handleBackupToDrive = async () => {
    if (!authStatus.isSignedIn) {
      showToast('Please connect your Google account first.');
      return;
    }
    setIsBackingUp(true);
    try {
      const uploaded = await pushVaultToDrive();
      setLastBackupSuccess(uploaded.name);
      setSyncStatus(getSyncStatus());
      showToast(`Vault successfully backed up to Google Drive folder "${DRIVE_FOLDER_NAME}"!`);
      loadDriveBackups();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to backup to Google Drive.');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreFromDrive = async (file: GoogleDriveBackupFile) => {
    const conflict = await checkRemoteBackupConflict();
    const confirmMsg = conflict.hasConflict
      ? `Warning: ${conflict.reason}\n\nRestore entire Hub vault from "${file.name}"?`
      : `Restore entire Hub vault from "${file.name}"? This will update your local schedule and coaching data.`;
    if (!window.confirm(confirmMsg)) {
      return;
    }
    try {
      const data = await pullVaultFromDrive(file.id);
      if (onRestoreFromBackup) onRestoreFromBackup(data);
      setSyncStatus(getSyncStatus());
      showToast('Hub successfully restored from Google Drive!');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore from Google Drive.');
    }
  };

  const configuredDirectorEmail = directorEmailInput.trim() || GoogleIntegrationService.getDirectorEmail();

  const handleSaveDirectorEmail = () => {
    GoogleIntegrationService.setDirectorEmail(directorEmailInput);
    setAuthStatus(GoogleIntegrationService.getAuthStatus());
    showToast(
      directorEmailInput.trim()
        ? `Director email updated to ${directorEmailInput.trim()}`
        : 'Cleared saved Director email.'
    );
  };

  const handleTestGmailCompose = () => {
    GoogleIntegrationService.openDirectGmail({
      to: configuredDirectorEmail || undefined,
      subject: 'Old Alex Coaching Hub — Test Message',
      body: 'Hi,\n\nYour Old Alex Coaching Hub Gmail integration is active and running at Milltown.\n\nWarm regards,\nDirector of Coaching',
    });
    showToast('Launched Gmail Web compose window!');
  };

  const isDirector =
    !configuredDirectorEmail ||
    !authStatus.userEmail ||
    authStatus.userEmail.toLowerCase() === configuredDirectorEmail.toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md cursor-pointer"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Google Workspace & Drive Sync"
    >
      <div
        className="bg-neutral-900 border border-neutral-800 rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-sans cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-neutral-800 flex items-center justify-between bg-black shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-950/80 border border-red-800/80 flex items-center justify-center text-red-400">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  Google Workspace & Drive Sync
                </h2>
                <span className="text-[10px] font-mono-data font-bold bg-red-950 text-red-300 px-2 py-0.5 rounded-full border border-red-800/60">
                  Director Personal
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Dedicated Gmail & Google Drive integration{configuredDirectorEmail ? ` (${configuredDirectorEmail})` : ' for Director of Coaching'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* Account Status Card */}
          <div
            className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-colors ${
              authStatus.isSignedIn
                ? isDirector
                  ? 'bg-emerald-950/30 border-emerald-800/50'
                  : 'bg-amber-950/30 border-amber-800/50'
                : connectError
                  ? 'bg-red-950/20 border-red-800/60'
                  : 'bg-neutral-950 border-neutral-800'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {authStatus.userPicture ? (
                  <img
                    src={authStatus.userPicture}
                    alt={authStatus.userName || 'Director'}
                    className="w-12 h-12 rounded-full border-2 border-emerald-500/60 shadow-md"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-neutral-850 border border-neutral-750 flex items-center justify-center text-neutral-400 font-bold text-base">
                    RC
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">
                      {authStatus.userName || 'Director of Coaching'}
                    </span>
                    {authStatus.isSignedIn ? (
                      <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded-full font-mono flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-400" /> Connected
                      </span>
                    ) : (
                      <span className="text-[10px] bg-amber-950/70 text-amber-300 border border-amber-700/70 px-2 py-0.5 rounded-full font-mono">
                        Not Connected — Local Only
                      </span>
                    )}
                    {syncStatus.hasUnsavedLocalChanges && (
                      <span className="text-[10px] bg-red-950/70 text-red-300 border border-red-800/70 px-2 py-0.5 rounded-full font-mono">
                        Unsaved local changes
                      </span>
                    )}
                  </div>
                  <p className="text-neutral-400 mt-0.5 font-mono">
                    {authStatus.userEmail || configuredDirectorEmail || 'No Director email configured yet'}
                  </p>
                  {!isDirector && configuredDirectorEmail && (
                    <p className="text-[11px] text-amber-400 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Notice: Authorized specifically for {configuredDirectorEmail}.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {authStatus.isSignedIn ? (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-neutral-850 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-750 transition-all cursor-pointer"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnect}
                    disabled={isConnecting}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    {isConnecting ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Cloud className="w-4 h-4" />
                    )}
                    <span>Connect Google Account</span>
                  </button>
                )}
              </div>
            </div>

            {/* Inline Error State Feedback */}
            {connectError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 bg-red-950/60 border border-red-800 rounded-xl text-red-200 text-xs animate-in fade-in"
              >
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-semibold">{connectError}</span>
                  {isClientIdMissing && (
                    <p className="text-[11px] text-red-300/90 mt-0.5">
                      OAuth Client ID is required to connect Google Drive and Gmail. Please enter your Client ID in the credentials section below.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Quick Features: Sheets Sync + Drive Backups + Gmail Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Google Sheets Fixtures Sync Card */}
            <div className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>Google Sheets Fixtures</span>
                  </div>
                  <span className="text-[10px] bg-emerald-950 border border-emerald-800 text-emerald-300 px-2 py-0.5 rounded font-mono font-bold">
                    {fixturesCount} Fixtures Loaded
                  </span>
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  Syncs Leinster match dates, venues, and pushbacks from your linked Google Sheet into the Hub store with change alerts.
                </p>
                <div className="space-y-1.5 pt-1">
                  <div className="text-[10px] text-neutral-400 font-semibold flex items-center justify-between">
                    <span>Linked Sheet URL:</span>
                    <button
                      type="button"
                      onClick={() => setSheetUrlInput(GoogleSheetSyncService.getLinkedSheetUrl())}
                      className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  <input
                    type="text"
                    value={sheetUrlInput}
                    onChange={(e) => setSheetUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full px-2.5 py-1.5 bg-neutral-900 border border-neutral-750 focus:border-emerald-500 rounded-lg font-mono text-[11px] text-white outline-none"
                  />
                </div>
                {lastSheetSyncSuccess && (
                  <p className="text-emerald-400 font-mono text-[11px] flex items-center gap-1.5 bg-emerald-950/40 p-2 rounded-lg border border-emerald-800/40">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    Synced: {new Date(lastSheetSyncSuccess).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-850">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncGoogleSheetFixtures}
                    disabled={isSyncingSheet}
                    className="flex-1 py-2.5 px-3 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-40 cursor-pointer"
                  >
                    {isSyncingSheet ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>{isSyncingSheet ? 'Syncing...' : 'Sync Fixtures Now'}</span>
                  </button>
                  <a
                    href={sheetUrlInput || GoogleSheetSyncService.getLinkedSheetUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-850 text-neutral-300 hover:text-white border border-neutral-800 transition-all flex items-center justify-center cursor-pointer"
                    title="Open sheet in Google Sheets"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
                <p className="text-[10px] text-neutral-500 text-center">
                  Live cloud sync without leaving the Coaching Hub.
                </p>
              </div>
            </div>

            {/* Google Drive Vault Card */}
            <div className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <HardDrive className="w-4 h-4 text-emerald-400" />
                    <span>Google Drive Vault</span>
                  </div>
                  <span className="text-[10px] bg-neutral-900 border border-neutral-800 text-neutral-400 px-2 py-0.5 rounded font-mono">
                    📂 {DRIVE_FOLDER_NAME}
                  </span>
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  Backs up your live browser store ({slotsCount} sessions, {coachesCount} coaches, {drillsCount} drills, {fixturesCount} fixtures, {playersCount} players) to your Google Drive folder.
                </p>
                {syncStatus.lastDriveBackupAt && (
                  <p className="text-[10px] text-neutral-300 font-mono">
                    Last Drive backup: {new Date(syncStatus.lastDriveBackupAt).toLocaleString('en-IE')}
                  </p>
                )}
                <label className="flex items-center gap-2 text-[11px] text-neutral-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={syncStatus.autoBackupEnabled}
                    onChange={(e) => {
                      setAutoBackupEnabled(e.target.checked);
                      setSyncStatus(getSyncStatus());
                    }}
                    className="rounded accent-emerald-600"
                  />
                  <span>Remind / flag auto-backup when local changes exist</span>
                </label>
                {lastBackupSuccess && (
                  <p className="text-emerald-400 font-mono text-[11px] flex items-center gap-1.5 bg-emerald-950/40 p-2 rounded-lg border border-emerald-800/40">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    Saved: {lastBackupSuccess}
                  </p>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-850">
                <button
                  type="button"
                  onClick={handleBackupToDrive}
                  disabled={isBackingUp || !authStatus.isSignedIn}
                  className="w-full py-2.5 px-4 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-40"
                >
                  {isBackingUp ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>Backup Vault to Google Drive Now</span>
                </button>

                {!authStatus.isSignedIn && (
                  <p className="text-[10px] text-neutral-500 text-center">
                    Connect Google account below to enable 1-tap Drive backup.
                  </p>
                )}
              </div>
            </div>

            {/* Gmail Web & API Card */}
            <div className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <Mail className="w-4 h-4 text-sky-400" />
                    <span>Gmail Compose & Dispatch</span>
                  </div>
                  <span className="text-[10px] bg-sky-950/80 border border-sky-800/80 text-sky-300 px-2 py-0.5 rounded font-mono">
                    Instant Zero-Setup
                  </span>
                </div>
                <p className="text-neutral-400 leading-relaxed">
                  Launch pre-filled timetable briefings, coach availability callouts, and parent circulars directly in your logged-in Gmail with 1 click.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-850">
                <button
                  type="button"
                  onClick={handleTestGmailCompose}
                  className="w-full py-2.5 px-4 text-xs font-bold rounded-xl bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-2 shadow-md transition-all active:scale-95"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open Gmail Web Compose (Test)</span>
                </button>
                <p className="text-[10px] text-neutral-500 text-center">
                  Works instantly in any browser without requiring API credentials.
                </p>
              </div>
            </div>
          </div>

          {/* Drive Backups History (If Connected) */}
          {authStatus.isSignedIn && (
            <div className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-white flex items-center gap-2">
                  <Download className="w-4 h-4 text-amber-400" />
                  <span>Google Drive Stored Backups</span>
                </h4>
                <button
                  type="button"
                  onClick={loadDriveBackups}
                  disabled={isLoadingBackups}
                  className="text-neutral-400 hover:text-white flex items-center gap-1 text-[11px]"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoadingBackups ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {isLoadingBackups ? (
                <div className="py-6 text-center text-neutral-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-neutral-400" />
                  <span>Scanning Google Drive folder...</span>
                </div>
              ) : driveBackups.length === 0 ? (
                <div className="py-6 text-center text-neutral-500 bg-neutral-900/50 rounded-xl border border-neutral-850">
                  No backup files found yet in folder &quot;{DRIVE_FOLDER_NAME}&quot;.
                  Tap &quot;Backup Vault to Google Drive Now&quot; above to create your first cloud snapshot.
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {driveBackups.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl flex items-center justify-between gap-3 hover:border-neutral-700"
                    >
                      <div>
                        <div className="font-mono text-white font-semibold text-[11px]">
                          {b.name}
                        </div>
                        <div className="text-[10px] text-neutral-400 mt-0.5">
                          Created {new Date(b.createdTime).toLocaleString('en-IE')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {b.webViewLink && (
                          <a
                            href={b.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800"
                            title="Open in Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRestoreFromDrive(b)}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-600/40"
                        >
                          Restore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Google Cloud API Client ID Configuration (Accordion) */}
          <div
            id="google-oauth-credentials-section"
            className={`p-5 bg-neutral-950 border rounded-2xl space-y-3 transition-colors ${
              isClientIdMissing
                ? 'border-red-500/80 ring-1 ring-red-500/40 shadow-lg shadow-red-950/20'
                : 'border-neutral-800'
            }`}
          >
            <button
              type="button"
              className="w-full flex items-center justify-between cursor-pointer text-left transition-all active:scale-95"
              onClick={() => setShowSetupGuide(!showSetupGuide)}
            >
              <div className="flex items-center gap-2 text-white font-bold">
                <Key className="w-4 h-4 text-amber-400" />
                <span>Google Cloud OAuth Credentials (Required for Account & Drive Sync)</span>
              </div>
              {showSetupGuide ? (
                <ChevronUp className="w-4 h-4 text-neutral-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-neutral-400" />
              )}
            </button>

            <p className="text-neutral-400 leading-relaxed">
              <strong>Direct Gmail Web Compose</strong> works instantly with zero setup. To connect your Google Account, enable 1-tap Google Drive vault backups, or dispatch via the Gmail API, enter your Google Cloud Client ID below.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="email"
                value={directorEmailInput}
                onChange={(e) => setDirectorEmailInput(e.target.value)}
                placeholder="Director email (e.g. director@oldalex.ie) — stored locally"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-900 border border-neutral-750 focus:border-red-500 text-white placeholder-neutral-500 font-mono text-xs focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={handleSaveDirectorEmail}
                className="px-4 py-2.5 text-xs font-bold rounded-xl bg-neutral-850 hover:bg-neutral-800 text-white border border-neutral-700 shrink-0 cursor-pointer"
              >
                Save Email
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                ref={clientIdInputRef}
                type="text"
                value={clientIdInput}
                onChange={(e) => {
                  setClientIdInput(e.target.value);
                  if (connectError) setConnectError(null);
                  if (isClientIdMissing) setIsClientIdMissing(false);
                }}
                placeholder="e.g. 123456789-abcdef.apps.googleusercontent.com"
                aria-invalid={isClientIdMissing}
                aria-describedby={isClientIdMissing ? 'client-id-inline-error' : undefined}
                className={`flex-1 px-3.5 py-2.5 rounded-xl bg-neutral-900 border text-white placeholder-neutral-500 font-mono text-xs focus:outline-none transition-colors ${
                  isClientIdMissing
                    ? 'border-red-500 focus:border-red-400'
                    : 'border-neutral-750 focus:border-red-500'
                }`}
              />
              <button
                type="button"
                onClick={handleSaveClientId}
                className="px-4 py-2.5 text-xs font-bold rounded-xl bg-neutral-850 hover:bg-neutral-800 text-white border border-neutral-700 shrink-0 cursor-pointer"
              >
                Save Client ID
              </button>
            </div>

            {isClientIdMissing && (
              <p id="client-id-inline-error" className="text-red-400 text-[11px] flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>OAuth Client ID is required to connect your Google Account. Enter your ID above or follow the setup guide below.</span>
              </p>
            )}

            {showSetupGuide && (
              <div className="p-4 bg-neutral-900/70 border border-neutral-800 rounded-xl space-y-2.5 text-neutral-300 text-[11px] leading-relaxed">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>How to create your free Google Cloud Client ID (2 Minutes):</span>
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 text-neutral-300">
                  <li>
                    Visit the{' '}
                    <a
                      href="https://console.cloud.google.com/apis/credentials"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-red-400 underline font-semibold"
                    >
                      Google Cloud Console Credentials Page
                    </a>{' '}
                    logged in with <span className="text-white font-mono">{configuredDirectorEmail || 'your Google account'}</span>.
                  </li>
                  <li>Click <strong>+ CREATE CREDENTIALS</strong> ➔ <strong>OAuth client ID</strong>.</li>
                  <li>Select Application type: <strong>Web application</strong>.</li>
                  <li>
                    Under <strong>Authorized JavaScript origins</strong>, add:
                    <div className="mt-1 font-mono text-[10px] bg-black p-2 rounded border border-neutral-800 text-emerald-400 select-all">
                      http://localhost:3000<br />
                      http://127.0.0.1:3000
                    </div>
                  </li>
                  <li>Click <strong>Create</strong> and copy your <strong>Client ID</strong> into the field above!</li>
                </ol>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-800 flex items-center justify-between bg-black shrink-0 text-xs">
          <span className="text-neutral-500 flex items-center gap-1 font-mono text-[11px]">
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            Configured exclusively for Richard Couse
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-neutral-850 hover:bg-neutral-800 text-white font-semibold transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
