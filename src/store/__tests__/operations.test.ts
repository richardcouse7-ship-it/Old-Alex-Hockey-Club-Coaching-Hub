import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore, selectUnifiedAlerts, selectActiveAlertsCount } from '../index';
import { isRetiredDefaultPin, isValidPrivatePin } from '../slices/preferencesSlice';
import {
  DEFAULT_EAP_CONFIG,
  DEFAULT_KIT_INVENTORY,
  STORAGE_KEYS,
  loadValidatedDomainData,
} from '../persistence/migration';
import { Sidebar } from '../../components/Sidebar';

describe('operations slice, security PIN hardening, and unified alerts', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({
      directorPin: '',
      isDirectorUnlocked: false,
      eapConfig: DEFAULT_EAP_CONFIG,
      kitInventory: DEFAULT_KIT_INVENTORY,
      curriculumProgress: {},
      notifications: [],
      slots: [],
      sectorGear: [],
      players: [],
      checklist: [
        { id: 'c1', label: 'Unlock gates', checked: true, category: 'equipment' },
        { id: 'c2', label: 'Check AED', checked: false, category: 'logistics' },
      ],
    });
  });

  it('rejects the retired default PIN for both unlock and setup without shipping plaintext', () => {
    const retiredPin = String(1800 + 93);
    expect(isRetiredDefaultPin(retiredPin)).toBe(true);
    expect(isValidPrivatePin(retiredPin)).toBe(false);
    expect(isValidPrivatePin('12')).toBe(false);
    expect(isValidPrivatePin('8426')).toBe(true);

    expect(useAppStore.getState().unlockDirector(retiredPin)).toBe(false);
    useAppStore.getState().setDirectorPin(retiredPin);
    expect(useAppStore.getState().directorPin).toBe('');

    useAppStore.getState().setDirectorPin('8426');
    expect(useAppStore.getState().directorPin).toBe('8426');
    expect(useAppStore.getState().unlockDirector('8426')).toBe(true);
    expect(useAppStore.getState().isDirectorUnlocked).toBe(true);
    useAppStore.getState().lockDirector();
    expect(useAppStore.getState().isDirectorUnlocked).toBe(false);
    expect(useAppStore.getState().unlockDirector('8426')).toBe(true);
  });

  it('scrubs a persisted retired default PIN on hydration while preserving other data', () => {
    const retiredPin = String(1800 + 93);
    localStorage.setItem(STORAGE_KEYS.DIRECTOR_PIN, JSON.stringify(retiredPin));
    localStorage.setItem(STORAGE_KEYS.DIRECTOR_UNLOCKED, JSON.stringify(true));
    localStorage.setItem(STORAGE_KEYS.SUN_MODE, JSON.stringify(true));

    const loaded = loadValidatedDomainData();
    expect(loaded.directorPin).toBe('');
    expect(loaded.isDirectorUnlocked).toBe(false);
    expect(loaded.isSunMode).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.DIRECTOR_PIN) || '""')).toBe('');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.DIRECTOR_UNLOCKED) || 'true')).toBe(false);
  });

  it('renders Sidebar navigation drawer with no PIN exposed in markup, titles, or aria attributes', () => {
    const retiredPin = String(1800 + 93);
    const html = renderToStaticMarkup(
      createElement(Sidebar, {
        currentTab: 'dashboard',
        onSelectTab: () => {},
        isOpenMobile: false,
        onCloseMobile: () => {},
        isOnline: true,
        isSimulatingOffline: false,
        onToggleSimulateOffline: () => {},
        unreadNotificationsCount: 0,
        onOpenNotifications: () => {},
        onOpenReport: () => {},
        onOpenDirectorPack: () => {},
      })
    );

    expect(html).not.toMatch(/PIN\s*\d/i);
    expect(html).not.toContain(retiredPin);
    expect(html).toContain('title="Director Master Pack"');
  });

  it('resets reusable checklist items', () => {
    useAppStore.getState().resetChecklist();
    expect(useAppStore.getState().checklist.every((i) => !i.checked)).toBe(true);
  });

  it('tracks kit inventory ice packs and missing-kit reports and surfaces unified alerts', () => {
    const initialAlerts = selectUnifiedAlerts(useAppStore.getState());
    expect(initialAlerts.some((a) => a.id === 'alert-eap-unverified')).toBe(true);
    expect(initialAlerts.some((a) => a.id === 'alert-kit-icepacks-low')).toBe(true);

    useAppStore.getState().setIcePackCount(10);
    expect(
      selectUnifiedAlerts(useAppStore.getState()).some((a) => a.id === 'alert-kit-icepacks-low')
    ).toBe(false);

    useAppStore.getState().addMissingKitReport({
      date: '2027-01-10',
      ageGroupId: '3rd Class',
      description: '3 orange cones cracked',
    });
    const withReport = selectUnifiedAlerts(useAppStore.getState());
    expect(withReport.some((a) => a.title.includes('Missing/Damaged Kit'))).toBe(true);

    const reportId = useAppStore.getState().kitInventory.missingKitReports[0].id;
    useAppStore.getState().toggleMissingKitReportResolved(reportId);
    expect(
      selectUnifiedAlerts(useAppStore.getState()).some((a) => a.title.includes('Missing/Damaged Kit'))
    ).toBe(false);

    expect(selectActiveAlertsCount(useAppStore.getState())).toBe(
      selectUnifiedAlerts(useAppStore.getState()).filter((a) => !a.read).length
    );
  });

  it('updates and persists curriculum progress per age group', () => {
    useAppStore.getState().updateCurriculumProgress('3rd Class', {
      phases: {
        phase1: 'signed_off',
        phase2: 'in_progress',
        phase3: 'not_started',
        phase4: 'not_started',
      },
      signedOffBy: 'Coach A',
      evidenceNotes: 'Term 1 checkpoints done',
    });
    const saved = useAppStore.getState().curriculumProgress['3rd Class'];
    expect(saved.phases.phase1).toBe('signed_off');
    expect(saved.signedOffBy).toBe('Coach A');
  });

  it('merges player roster without duplicates', () => {
    const res1 = useAppStore.getState().mergePlayers([
      {
        id: 'p1',
        name: 'Sample One',
        ageGroupId: '3rd Class',
        parentName: 'Guardian One',
        parentPhone: '+353 87 000 0001',
        isActive: true,
      },
    ]);
    expect(res1).toEqual({ addedCount: 1, updatedCount: 0 });

    const res2 = useAppStore.getState().mergePlayers([
      {
        id: 'p1-new',
        name: 'Sample One',
        ageGroupId: '3rd Class',
        parentName: 'Guardian One Updated',
        parentPhone: '+353 87 000 0001',
        isActive: true,
      },
    ]);
    expect(res2).toEqual({ addedCount: 0, updatedCount: 1 });
    expect(useAppStore.getState().players).toHaveLength(1);
    expect(useAppStore.getState().players[0].parentName).toBe('Guardian One Updated');
  });
});
