/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { useAppStore } from '../store';

/**
 * Custom hook to manage browser and window lifecycle concerns:
 * - Online / offline network connectivity state and user notifications
 * - Hash URL synchronization for Back/Forward navigation
 * - Body scroll lock management when mobile sidebar drawer is open
 */
export function useAppLifecycle() {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const showToast = useAppStore((s) => s.showToast);
  const mobileSidebarOpen = useAppStore((s) => s.mobileSidebarOpen);
  const syncTabFromHash = useAppStore((s) => s.syncTabFromHash);

  // Monitor connectivity
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Connection restored: Back online (changes saved locally on this device)');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Offline Mode Active: Changes saved to pitch cache');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  // Synchronize Zustand currentTab on browser Back/Forward hash navigation
  useEffect(() => {
    const handleHashChange = () => {
      syncTabFromHash();
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [syncTabFromHash]);

  // Lock body scroll when mobile drawer is open so touch scrolling targets the menu
  useEffect(() => {
    if (mobileSidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileSidebarOpen]);

  return { isOnline };
}
