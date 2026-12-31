import React from 'react';
import { Bell, X, Clock, AlertTriangle, User, MapPin, ShieldAlert, Package, ArrowRight } from 'lucide-react';
import { AppNotification, UnifiedAlert } from '../types';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  unifiedAlerts?: UnifiedAlert[];
  onJumpToAlert?: (actionTab?: UnifiedAlert['actionTab']) => void;
  onMarkAllAsRead: () => void;
  onClearAll: () => void;
  onOpenBroadcastModal: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  unifiedAlerts = [],
  onJumpToAlert,
  onMarkAllAsRead,
  onClearAll,
  onOpenBroadcastModal,
}) => {
  if (!isOpen) return null;

  const liveAlerts = unifiedAlerts.filter((a) => a.source !== 'notification');
  const conflictAlerts = liveAlerts.filter((a) => a.source === 'conflict');
  const hardConflictCount = conflictAlerts.filter((a) => a.severity === 'critical').length;
  const softConflictCount = conflictAlerts.filter((a) => a.severity !== 'critical').length;
  const conflictSummaryText =
    conflictAlerts.length === 0
      ? null
      : hardConflictCount > 0 && softConflictCount > 0
      ? `${hardConflictCount} Hard Clash${hardConflictCount === 1 ? '' : 'es'} · ${softConflictCount} Warning${softConflictCount === 1 ? '' : 's'}`
      : hardConflictCount > 0
      ? `${hardConflictCount} Hard Clash${hardConflictCount === 1 ? '' : 'es'}`
      : `${softConflictCount} Warning${softConflictCount === 1 ? '' : 's'}`;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-black/80 backdrop-blur-sm cursor-pointer"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Staff Pitch Alerts"
    >
      <div className="absolute inset-y-0 right-0 flex max-w-full pl-10 pointer-events-none">
        <div
          className="relative w-screen max-w-md bg-black border-l border-neutral-800 shadow-2xl flex flex-col pointer-events-auto cursor-default"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-5 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-md">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Staff Pitch Alerts</h3>
                <p className="text-[11px] text-neutral-400">Real-time schedule and turf updates</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-900 transition-all active:scale-95 cursor-pointer"
              aria-label="Close pitch alerts"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action bar */}
          <div className="px-5 py-2.5 bg-neutral-950 border-b border-neutral-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onOpenBroadcastModal}
              className="font-bold text-red-500 hover:text-red-400 transition-all active:scale-95 cursor-pointer min-h-[36px] flex items-center"
            >
              + Broadcast New Alert
            </button>
            <div className="flex items-center gap-3 text-neutral-400">
              <button
                type="button"
                onClick={onMarkAllAsRead}
                className="hover:text-white transition-all active:scale-95 cursor-pointer min-h-[36px] flex items-center"
                title="Mark all as read"
              >
                Mark read
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="hover:text-red-400 transition-all active:scale-95 cursor-pointer min-h-[36px] flex items-center"
                title="Clear all notifications"
              >
                Clear
              </button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-black">
            {/* Section 1: Live Pitchside Alerts (EAP, Conflicts, Kit) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-[11px] font-mono-data font-bold uppercase tracking-wider text-amber-400">
                  Live Pitchside Alerts ({liveAlerts.length})
                </h4>
                {conflictSummaryText && (
                  <span className="text-[10px] font-mono-data font-bold text-neutral-300 bg-neutral-900 border border-neutral-800 px-2 py-0.5 rounded-full">
                    {conflictSummaryText}
                  </span>
                )}
              </div>
              {liveAlerts.length === 0 ? (
                <div className="p-3.5 rounded-2xl bg-neutral-950 border border-neutral-800 text-neutral-400 text-xs">
                  No active schedule conflicts, kit warnings, or safety checks outstanding.
                </div>
              ) : (
                liveAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                      alert.severity === 'critical'
                        ? 'bg-red-950/30 border-red-700/70 text-white'
                        : alert.severity === 'warning'
                        ? 'bg-amber-950/25 border-amber-700/60 text-white'
                        : 'bg-neutral-950 border-neutral-800 text-neutral-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold flex items-center gap-1.5">
                        {alert.source === 'eap' && (
                          <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        )}
                        {alert.source === 'conflict' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        {alert.source === 'kit' && (
                          <Package className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        )}
                        <span>{alert.title}</span>
                      </span>
                      <span className="text-[10px] font-mono-data text-neutral-400 whitespace-nowrap">
                        {alert.timestamp}
                      </span>
                    </div>
                    <p className="text-neutral-300 leading-relaxed">{alert.message}</p>
                    {alert.actionTab && onJumpToAlert && (
                      <button
                        type="button"
                        onClick={() => onJumpToAlert(alert.actionTab)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-red-400 hover:text-white underline cursor-pointer"
                      >
                        <span>
                          {alert.actionTab === 'emergency'
                            ? 'Open Emergency EAP'
                            : alert.actionTab === 'kitshed'
                            ? 'Open Kit Shed'
                            : alert.actionTab === 'fixtures'
                            ? 'Open Fixtures'
                            : 'Resolve in Timetable'}
                        </span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Section 2: Broadcasts & Activity Log */}
            <div className="space-y-2.5 pt-2 border-t border-neutral-850">
              <h4 className="text-[11px] font-mono-data font-bold uppercase tracking-wider text-neutral-400">
                Broadcasts &amp; Activity Log ({notifications.length})
              </h4>
              {notifications.length === 0 ? (
                <div className="text-center py-6 text-neutral-400 text-xs bg-neutral-950 border border-neutral-800 rounded-2xl">
                  No recent staff broadcasts logged.
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3.5 rounded-2xl border text-xs transition-colors ${
                      notif.read
                        ? 'bg-neutral-950 border-neutral-800 text-neutral-300'
                        : 'bg-neutral-950 border-red-500 shadow-sm text-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        {notif.type === 'pitch_change' && (
                          <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        )}
                        {notif.type === 'coach_sub' && (
                          <User className="w-3.5 h-3.5 text-white shrink-0" />
                        )}
                        {notif.type === 'schedule_update' && (
                          <Clock className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
                        )}
                        {notif.type === 'urgent' && (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        )}
                        {notif.title}
                      </span>
                      <span className="text-[10px] font-mono-data text-neutral-400 whitespace-nowrap">
                        {notif.timestamp}
                      </span>
                    </div>
                    <p className="text-neutral-300 mt-1.5 leading-relaxed">{notif.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
