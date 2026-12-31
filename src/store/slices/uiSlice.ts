import { AppSliceCreator, UiSlice, ActiveModalType } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';
import { NotificationService } from '../../services/notificationService';

export const createUiSlice: AppSliceCreator<UiSlice> = (set, get) => ({
  selectedSlotId: null,
  activeModal: null,
  modalPayload: null,
  notifications: NotificationService.getNotifications(),
  toastMessage: null,
  mobileSidebarOpen: false,

  setSelectedSlotId: (selectedSlotId: string | null) => {
    set({ selectedSlotId });
  },

  openModal: (activeModal: ActiveModalType, modalPayload?: Record<string, unknown>) => {
    set({ activeModal, modalPayload: modalPayload || null });
  },

  closeModal: () => {
    set({ activeModal: null, modalPayload: null });
  },

  showToast: (message: string) => {
    set({ toastMessage: message });
    setTimeout(() => {
      if (get().toastMessage === message) {
        set({ toastMessage: null });
      }
    }, 3500);
  },

  clearToast: () => {
    set({ toastMessage: null });
  },

  setMobileSidebarOpen: (mobileSidebarOpen: boolean) => {
    set({ mobileSidebarOpen });
  },

  triggerNotification: (title, message, type, slotId) => {
    const newNotif = NotificationService.triggerNotification(title, message, type, slotId);
    const next = [newNotif, ...get().notifications];
    set({ notifications: next });
    persistenceAdapter.saveKey('notifications', next);
  },

  markNotificationAsRead: (notificationId: string) => {
    const updated = get().notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    );
    set({ notifications: updated });
    persistenceAdapter.saveKey('notifications', updated);
  },

  markAllNotificationsRead: () => {
    const updated = get().notifications.map((n) => ({ ...n, read: true }));
    set({ notifications: updated });
    persistenceAdapter.saveKey('notifications', updated);
  },

  clearAllNotifications: () => {
    set({ notifications: [] });
    persistenceAdapter.saveKey('notifications', []);
  },
});
