import { useAppStore } from '../store';
import {
  fetchGoogleSheetContent,
  parseLeinsterFixturesCSV,
  GoogleSheetTab,
  LeinsterParseResult,
} from '../utils/leinsterFixturesParser';
import { MatchFixture } from '../types';
import { STORAGE_KEYS, safeGetStorage, safeSetStorage } from '../store/persistence/migration';

export interface ConfiguredSheetTab extends GoogleSheetTab {
  squad?: string;
}

const ENV_DEFAULT_SHEET_URL =
  ((import.meta.env?.VITE_DEFAULT_FIXTURES_SHEET_URL as string | undefined) || '').trim();
const ENV_DEFAULT_GID =
  ((import.meta.env?.VITE_DEFAULT_FIXTURES_GID as string | undefined) || '').trim();

function parseEnvTabs(): ConfiguredSheetTab[] {
  const raw = (import.meta.env?.VITE_DEFAULT_FIXTURES_TABS as string | undefined) || '';
  if (!raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (t): t is ConfiguredSheetTab =>
          Boolean(t && typeof t.name === 'string' && typeof t.gid === 'string')
      );
    }
  } catch {
    // Ignore malformed env JSON
  }
  return [];
}

export const DEFAULT_INTER_SHEET_URL = ENV_DEFAULT_SHEET_URL;
export const DEFAULT_INTER_GID = ENV_DEFAULT_GID;
export const DEFAULT_INTER_TAB_NAME = 'Fixtures';
export const PRIMARY_OLD_ALEX_TABS: ConfiguredSheetTab[] = parseEnvTabs();

export interface SheetSyncSummary {
  success: boolean;
  importedCount: number;
  updatedCount: number;
  totalCount: number;
  fixtures: MatchFixture[];
  rankedTeamBreakdown: Record<string, number>;
  discoveredTabs: GoogleSheetTab[];
  sheetName?: string;
  timestamp: string;
  error?: string;
}

function readRawOrJsonString(key: string): string {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return '';
    // Support both legacy plain strings and JSON-encoded strings seamlessly
    try {
      const parsed = JSON.parse(raw);
      return typeof parsed === 'string' ? parsed.trim() : raw.trim();
    } catch {
      return raw.trim();
    }
  } catch {
    return '';
  }
}

export class GoogleSheetSyncService {
  /**
   * Retrieves the currently linked Google Sheet URL (user-configured in localStorage,
   * or optional build-time VITE_DEFAULT_FIXTURES_SHEET_URL).
   */
  public static getLinkedSheetUrl(): string {
    const stored = readRawOrJsonString(STORAGE_KEYS.LINKED_GOOGLE_SHEET);
    if (stored) return stored;
    return DEFAULT_INTER_SHEET_URL;
  }

  /**
   * Updates the linked Google Sheet URL
   */
  public static setLinkedSheetUrl(url: string): void {
    const trimmed = url.trim();
    try {
      if (!trimmed) {
        localStorage.removeItem(STORAGE_KEYS.LINKED_GOOGLE_SHEET);
      } else {
        localStorage.setItem(STORAGE_KEYS.LINKED_GOOGLE_SHEET, trimmed);
      }
    } catch (e) {
      console.warn('Could not persist linked Google Sheet URL:', e);
    }
  }

  /**
   * Retrieves the currently linked tab GID
   */
  public static getLinkedTabGid(): string {
    const stored = readRawOrJsonString(STORAGE_KEYS.LINKED_GOOGLE_SHEET_GID);
    if (stored) return stored;
    return DEFAULT_INTER_GID;
  }

  /**
   * Saves the chosen tab GID
   */
  public static setLinkedTabGid(gid: string): void {
    const trimmed = gid.trim();
    try {
      if (!trimmed) {
        localStorage.removeItem(STORAGE_KEYS.LINKED_GOOGLE_SHEET_GID);
      } else {
        localStorage.setItem(STORAGE_KEYS.LINKED_GOOGLE_SHEET_GID, trimmed);
      }
    } catch (e) {
      console.warn('Could not persist linked Google Sheet GID:', e);
    }
  }

  /**
   * Retrieves configured multi-squad tabs (localStorage overrides build-time env defaults)
   */
  public static getConfiguredTabs(): ConfiguredSheetTab[] {
    const stored = safeGetStorage<ConfiguredSheetTab[]>(
      STORAGE_KEYS.LINKED_GOOGLE_SHEET_TABS,
      []
    );
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return PRIMARY_OLD_ALEX_TABS;
  }

  /**
   * Saves configured multi-squad tabs
   */
  public static setConfiguredTabs(tabs: ConfiguredSheetTab[]): void {
    safeSetStorage(STORAGE_KEYS.LINKED_GOOGLE_SHEET_TABS, tabs);
  }

  /**
   * Retrieves the last successful sync timestamp
   */
  public static getLastSyncTimestamp(): string | null {
    const stored = readRawOrJsonString(STORAGE_KEYS.LAST_GOOGLE_SHEET_SYNC);
    return stored || null;
  }

  /**
   * Records a sync timestamp
   */
  public static setLastSyncTimestamp(isoTimestamp: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.LAST_GOOGLE_SHEET_SYNC, isoTimestamp);
    } catch (e) {
      console.warn('Could not persist sync timestamp:', e);
    }
  }

  /**
   * Fetches and parses the Leinster fixtures spreadsheet from Google Sheets
   */
  public static async fetchAndParse(
    url?: string,
    specificGid?: string
  ): Promise<{
    parsedResult: LeinsterParseResult;
    sheetName?: string;
    discoveredTabs: GoogleSheetTab[];
  }> {
    const targetUrl = (url && url.trim()) || this.getLinkedSheetUrl();
    if (!targetUrl) {
      throw new Error(
        'No Google Sheet URL is linked yet. Paste your shared Google Sheets URL in Import Fixtures or Google Workspace Settings (or use Paste / CSV Upload).'
      );
    }

    const explicitGid = specificGid !== undefined ? specificGid : this.getLinkedTabGid();
    const targetGid = explicitGid.trim() ? explicitGid.trim() : undefined;

    const fetchResult = await fetchGoogleSheetContent(targetUrl, targetGid);
    const parsedResult = parseLeinsterFixturesCSV(fetchResult.csvText);

    return {
      parsedResult,
      sheetName: fetchResult.sheetName,
      discoveredTabs: fetchResult.discoveredTabs,
    };
  }

  /**
   * 1-Click Sync: Fetches the Google Sheet, parses official fixtures,
   * merges into Zustand store, and records the sync timestamp.
   */
  public static async syncToStore(
    url?: string,
    specificGid?: string,
    mode: 'merge' | 'replace' = 'merge'
  ): Promise<SheetSyncSummary> {
    const targetUrl = (url && url.trim()) || this.getLinkedSheetUrl();
    if (!targetUrl) {
      throw new Error(
        'No Google Sheet URL is linked yet. Paste your shared Google Sheets URL in Import Fixtures or Google Workspace Settings (or use Paste / CSV Upload).'
      );
    }

    const explicitGid = specificGid !== undefined ? specificGid : this.getLinkedTabGid();
    const targetGid = explicitGid.trim() ? explicitGid.trim() : undefined;

    const { parsedResult, sheetName, discoveredTabs } = await this.fetchAndParse(
      targetUrl,
      targetGid
    );

    if (parsedResult.fixtures.length === 0) {
      throw new Error(
        'No valid match fixtures were found in the specified Google Sheet. Please check the sheet columns or selected tab.'
      );
    }

    this.setLinkedSheetUrl(targetUrl);
    if (targetGid) this.setLinkedTabGid(targetGid);

    const store = useAppStore.getState();
    const beforeFixtures = store.fixtures;
    const { importedCount, updatedCount, totalCount } = store.importLeinsterSeasonFixtures(
      parsedResult.fixtures,
      mode
    );

    // Detect meaningful schedule changes for updated fixtures and raise a unified notification
    const changes: string[] = [];
    for (const incoming of parsedResult.fixtures) {
      const prev = beforeFixtures.find(
        (f) =>
          f.date === incoming.date &&
          (f.rankedTeam || f.ageGroupOrTeam).toLowerCase() ===
            (incoming.rankedTeam || incoming.ageGroupOrTeam).toLowerCase() &&
          f.opposition.toLowerCase() === incoming.opposition.toLowerCase()
      );
      if (!prev) continue;
      const diffs: string[] = [];
      if (prev.pushbackTime !== incoming.pushbackTime) {
        diffs.push(`time ${prev.pushbackTime}→${incoming.pushbackTime}`);
      }
      if (prev.venue !== incoming.venue) {
        diffs.push(`venue ${prev.venue}→${incoming.venue}`);
      }
      if (prev.isHome !== incoming.isHome) {
        diffs.push(incoming.isHome ? 'moved HOME' : 'moved AWAY');
      }
      if (prev.status !== incoming.status) {
        diffs.push(`status ${prev.status}→${incoming.status}`);
      }
      if (diffs.length > 0) {
        changes.push(`${incoming.rankedTeam || incoming.ageGroupOrTeam} vs ${incoming.opposition} (${diffs.join(', ')})`);
      }
    }

    if (changes.length > 0 && typeof store.triggerNotification === 'function') {
      store.triggerNotification(
        `Fixtures Changed (${changes.length})`,
        changes.slice(0, 3).join('; ') + (changes.length > 3 ? ` +${changes.length - 3} more` : ''),
        'schedule_update'
      );
    }

    const now = new Date().toISOString();
    this.setLastSyncTimestamp(now);

    return {
      success: true,
      importedCount,
      updatedCount,
      totalCount,
      fixtures: parsedResult.fixtures,
      rankedTeamBreakdown: parsedResult.rankedTeamBreakdown,
      discoveredTabs,
      sheetName,
      timestamp: now,
    };
  }

  /**
   * Syncs all configured Old Alex tabs (or falls back to syncing the linked sheet tab
   * when no multi-tab GID list is configured).
   */
  public static async syncAllOldAlexTabs(
    url?: string,
    mode: 'merge' | 'replace' = 'merge'
  ): Promise<SheetSyncSummary> {
    const targetUrl = (url && url.trim()) || this.getLinkedSheetUrl();
    if (!targetUrl) {
      throw new Error(
        'No Google Sheet URL is linked yet. Paste your shared Google Sheets URL in Import Fixtures first.'
      );
    }

    const configuredTabs = this.getConfiguredTabs();
    if (configuredTabs.length === 0) {
      return this.syncToStore(targetUrl, undefined, mode);
    }

    const allFixtures: MatchFixture[] = [];
    const aggregatedBreakdown: Record<string, number> = {};
    let combinedDiscoveredTabs: GoogleSheetTab[] = [];

    for (const tab of configuredTabs) {
      try {
        const { parsedResult, discoveredTabs } = await this.fetchAndParse(targetUrl, tab.gid);
        if (discoveredTabs.length > 0 && combinedDiscoveredTabs.length === 0) {
          combinedDiscoveredTabs = discoveredTabs;
        }
        allFixtures.push(...parsedResult.fixtures);
        Object.entries(parsedResult.rankedTeamBreakdown).forEach(([team, count]) => {
          aggregatedBreakdown[team] = (aggregatedBreakdown[team] || 0) + count;
        });
      } catch (tabErr) {
        console.warn(`Could not sync tab ${tab.name} (${tab.gid}):`, tabErr);
      }
    }

    if (allFixtures.length === 0) {
      throw new Error('Could not parse any fixtures from the configured Google Sheet tabs.');
    }

    this.setLinkedSheetUrl(targetUrl);

    const store = useAppStore.getState();
    const { importedCount, updatedCount, totalCount } = store.importLeinsterSeasonFixtures(
      allFixtures,
      mode
    );

    const now = new Date().toISOString();
    this.setLastSyncTimestamp(now);

    return {
      success: true,
      importedCount,
      updatedCount,
      totalCount,
      fixtures: allFixtures,
      rankedTeamBreakdown: aggregatedBreakdown,
      discoveredTabs: combinedDiscoveredTabs,
      sheetName: 'All Configured Squads',
      timestamp: now,
    };
  }
}
