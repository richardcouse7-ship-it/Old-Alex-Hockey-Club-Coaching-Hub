import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  GoogleSheetSyncService,
  DEFAULT_INTER_SHEET_URL,
  DEFAULT_INTER_GID,
} from '../googleSheetSyncService';
import { useAppStore } from '../../store';

const TEST_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/testSheetId1234567890abcd/edit?usp=sharing';

const MOCK_INTERS_CSV = `"","Date","Team","Round","Home Team","Away Team","Venue","Opponent"
"","04/10/2026","Old Alex Inter 1","Round 1","YMCA Inter 1","Old Alex Inter 1","Away","YMCA Inter 1"
"","04/10/2026","Old Alex Inter 2","Round 1","Old Alex Inter 2","Pembroke Wanderers Inter 3","Home","Pembroke Wanderers Inter 3"`;

const MOCK_MINORS_CSV = `"","Date","Team","Round","Home Team","Away Team","Venue","Opponent"
"","11/10/2026","Old Alex Minor 1","Round 2","Old Alex Minor 1","Loreto Minor 1","Home","Loreto Minor 1"`;

describe('GoogleSheetSyncService (Deterministic Mocked Suite)', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().setFixtures([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns configured env default URL and GID when localStorage is empty', () => {
    expect(GoogleSheetSyncService.getLinkedSheetUrl()).toBe(DEFAULT_INTER_SHEET_URL);
    expect(GoogleSheetSyncService.getLinkedTabGid()).toBe(DEFAULT_INTER_GID);
  });

  it('persists and retrieves custom linked Google Sheet URL, GID, and tabs', () => {
    const customUrl = 'https://docs.google.com/spreadsheets/d/abc123xyz-custom/edit#gid=999';
    GoogleSheetSyncService.setLinkedSheetUrl(`  ${customUrl}  `);
    expect(GoogleSheetSyncService.getLinkedSheetUrl()).toBe(customUrl);

    GoogleSheetSyncService.setLinkedTabGid('999');
    expect(GoogleSheetSyncService.getLinkedTabGid()).toBe('999');

    GoogleSheetSyncService.setConfiguredTabs([
      { name: 'Inters', gid: '100', squad: 'Inters' },
      { name: 'Minors', gid: '200', squad: 'Minors' },
    ]);
    expect(GoogleSheetSyncService.getConfiguredTabs()).toHaveLength(2);
  });

  it('persists and retrieves last sync timestamp', () => {
    expect(GoogleSheetSyncService.getLastSyncTimestamp()).toBeNull();

    const timestamp = '2026-10-09T01:30:00.000Z';
    GoogleSheetSyncService.setLastSyncTimestamp(timestamp);
    expect(GoogleSheetSyncService.getLastSyncTimestamp()).toBe(timestamp);
  });

  it('throws a clear actionable error when syncing without a configured Google Sheet URL', async () => {
    if (!DEFAULT_INTER_SHEET_URL) {
      await expect(GoogleSheetSyncService.syncToStore()).rejects.toThrow(
        /No Google Sheet URL is linked yet/
      );
    }
  });

  it('syncs fetched fixtures from a single tab into the Zustand store', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => MOCK_INTERS_CSV,
    } as Response);

    const summary = await GoogleSheetSyncService.syncToStore(TEST_SHEET_URL, '100', 'merge');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toContain('/gviz/tq?tqx=out:csv&gid=100');
    expect(summary.success).toBe(true);
    expect(summary.fixtures).toHaveLength(2);
    expect(summary.totalCount).toBe(2);
    expect(GoogleSheetSyncService.getLastSyncTimestamp()).toBeTruthy();

    const stateFixtures = useAppStore.getState().fixtures;
    const interA = stateFixtures.find((f) => f.rankedTeam === 'Inter A');
    expect(interA).toBeDefined();
    expect(interA?.opposition).toBe('YMCA Inter 1');
    expect(interA?.isHome).toBe(false);
  });

  it('syncs multiple configured tabs and aggregates squad breakdowns without network calls', async () => {
    GoogleSheetSyncService.setConfiguredTabs([
      { name: 'OLD ALEX (Inters)', gid: '100', squad: 'Inters' },
      { name: 'OLD ALEX MINOR', gid: '200', squad: 'Minors' },
    ]);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const csv = url.includes('gid=200') ? MOCK_MINORS_CSV : MOCK_INTERS_CSV;
      return {
        ok: true,
        text: async () => csv,
      } as Response;
    });

    const summary = await GoogleSheetSyncService.syncAllOldAlexTabs(TEST_SHEET_URL, 'merge');

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(summary.success).toBe(true);
    expect(summary.fixtures).toHaveLength(3);
    expect(summary.rankedTeamBreakdown['Inter A']).toBe(1);
    expect(summary.rankedTeamBreakdown['Inter B']).toBe(1);
    expect(summary.rankedTeamBreakdown['Minor A']).toBe(1);
  });

  it('rejects cleanly when sheet returns empty/unparseable CSV', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => 'Header1,Header2\n',
    } as Response);

    await expect(
      GoogleSheetSyncService.syncToStore(TEST_SHEET_URL, '100', 'merge')
    ).rejects.toThrow(/No valid match fixtures were found/);
  });
});
