import { AppSliceCreator, NavigationSlice } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';
import { getUpcomingSunday } from '../../utils/dateUtils';

export const VALID_TABS = new Set([
  'dashboard',
  'timetable',
  'attendance',
  'planner',
  'fixtures',
  'drills',
  'availability',
  'coaches',
  'kitshed',
  'reviews',
  'blitz',
  'season',
]);

/**
 * Extracts a validated tab ID from the current browser hash (e.g. "#/timetable" -> "timetable").
 */
export function parseTabFromHash(hash?: string): string | null {
  const rawHash =
    hash !== undefined
      ? hash
      : typeof window !== 'undefined'
      ? window.location.hash
      : '';
  const cleaned = rawHash.replace(/^#\/?/, '').split(/[?#]/)[0].trim().toLowerCase();
  if (cleaned && VALID_TABS.has(cleaned)) {
    return cleaned;
  }
  return null;
}

function writeTabToHash(tab: string): void {
  if (typeof window === 'undefined' || !VALID_TABS.has(tab)) return;
  const targetHash = `#/${tab}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}

export const createNavigationSlice: AppSliceCreator<NavigationSlice> = (set) => {
  const initialSelectedDate =
    persistenceAdapter.loadKey?.('selectedDate') || getUpcomingSunday();
  const initialTab = parseTabFromHash() || 'dashboard';

  return {
    currentTab: initialTab,
    selectedDate: initialSelectedDate,

    setCurrentTab: (currentTab: string) => {
      const normalized = VALID_TABS.has(currentTab) ? currentTab : 'dashboard';
      set({ currentTab: normalized });
      writeTabToHash(normalized);
    },

    setSelectedDate: (selectedDate: string) => {
      set({ selectedDate });
      persistenceAdapter.saveKey('selectedDate', selectedDate);
    },

    syncTabFromHash: () => {
      const hashTab = parseTabFromHash();
      set({ currentTab: hashTab || 'dashboard' });
    },
  };
};
