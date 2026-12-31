/**
 * Utility functions for session and timetable time calculations
 */

export function addMinutesToTime(timeStr: string, minutesToAdd: number): string {
  const parts = timeStr.split(':');
  let h = parseInt(parts[0] || '0', 10);
  let m = parseInt(parts[1] || '0', 10);
  if (isNaN(h)) h = 10;
  if (isNaN(m)) m = 0;

  let totalMinutes = h * 60 + m + minutesToAdd;
  if (totalMinutes < 0) totalMinutes = 0;
  if (totalMinutes >= 24 * 60) totalMinutes = 23 * 60 + 59;

  const newH = Math.floor(totalMinutes / 60);
  const newM = totalMinutes % 60;
  return `${newH < 10 ? '0' : ''}${newH}:${newM < 10 ? '0' : ''}${newM}`;
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  return addMinutesToTime(startTime, durationMinutes);
}

function parseWallClockMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(mins) || hours > 23 || mins > 59) return null;
  return hours * 60 + mins;
}

/**
 * Computes exact duration in minutes from startTime/endTime or a timeSlot range string
 * (e.g. "10:45–12:00" -> 75, "12:00–13:00" -> 60, "09:30–11:00" -> 90).
 */
export function computeSlotDurationMinutes(
  input?: { startTime?: string; endTime?: string; timeSlot?: string } | string | null,
  fallbackMinutes = 75
): number {
  if (!input) return fallbackMinutes;

  let startStr = '';
  let endStr = '';

  if (typeof input === 'string') {
    const parts = input.split(/[–-]/).map((p) => p.trim());
    startStr = parts[0] || '';
    endStr = parts[1] || '';
  } else {
    startStr = input.startTime || '';
    endStr = input.endTime || '';
    if ((!startStr || !endStr) && input.timeSlot) {
      const parts = input.timeSlot.split(/[–-]/).map((p) => p.trim());
      if (!startStr) startStr = parts[0] || '';
      if (!endStr) endStr = parts[1] || '';
    }
  }

  const startMin = parseWallClockMinutes(startStr);
  const endMin = parseWallClockMinutes(endStr);
  if (startMin !== null && endMin !== null && endMin > startMin) {
    return endMin - startMin;
  }

  return fallbackMinutes;
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  return `${safe} min`;
}
