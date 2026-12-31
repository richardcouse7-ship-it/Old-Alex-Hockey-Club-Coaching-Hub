import { AppSliceCreator, PreferencesSlice } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';

const RETIRED_DEFAULT_PIN_HASH = 'bdb26af4'; // FNV-1a 32-bit hash of retired default PIN

function hashPinToken(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function isRetiredDefaultPin(pin: string): boolean {
  return hashPinToken(pin.trim()) === RETIRED_DEFAULT_PIN_HASH;
}

export function isValidPrivatePin(pin: string): boolean {
  const trimmed = pin.trim();
  return trimmed.length >= 4 && !isRetiredDefaultPin(trimmed);
}

export const createPreferencesSlice: AppSliceCreator<PreferencesSlice> = (set, get) => ({
  isSunMode: false,
  isSidebarCollapsed: false,
  isSimulatingOffline: false,
  isDirectorUnlocked: false,
  directorPin: '',

  toggleSunMode: () => {
    const next = !get().isSunMode;
    set({ isSunMode: next });
    persistenceAdapter.saveKey('isSunMode', next);
  },

  toggleSidebarCollapse: () => {
    const next = !get().isSidebarCollapsed;
    set({ isSidebarCollapsed: next });
    persistenceAdapter.saveKey('isSidebarCollapsed', next);
  },

  toggleOfflineSim: () => {
    const next = !get().isSimulatingOffline;
    set({ isSimulatingOffline: next });
    persistenceAdapter.saveKey('isSimulatingOffline', next);
  },

  unlockDirector: (pin: string) => {
    const currentPin = get().directorPin;
    const candidate = pin.trim();
    if (!isValidPrivatePin(currentPin)) {
      return false;
    }
    if (candidate === currentPin) {
      set({ isDirectorUnlocked: true });
      persistenceAdapter.saveKey('isDirectorUnlocked', true);
      return true;
    }
    return false;
  },

  lockDirector: () => {
    set({ isDirectorUnlocked: false });
    persistenceAdapter.saveKey('isDirectorUnlocked', false);
  },

  setDirectorUnlocked: (unlocked: boolean) => {
    set({ isDirectorUnlocked: unlocked });
    persistenceAdapter.saveKey('isDirectorUnlocked', unlocked);
  },

  setDirectorPin: (newPin: string) => {
    const trimmed = newPin.trim();
    if (isValidPrivatePin(trimmed)) {
      set({ directorPin: trimmed });
      persistenceAdapter.saveKey('directorPin', trimmed);
    }
  },
});
