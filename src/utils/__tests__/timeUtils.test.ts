import { describe, expect, it } from 'vitest';
import { computeSlotDurationMinutes, formatDurationMinutes } from '../timeUtils';

describe('timeUtils duration calculations', () => {
  it('computes exact minutes from startTime/endTime', () => {
    expect(computeSlotDurationMinutes({ startTime: '09:30', endTime: '11:00' })).toBe(90);
    expect(computeSlotDurationMinutes({ startTime: '12:00', endTime: '13:00' })).toBe(60);
    expect(computeSlotDurationMinutes({ startTime: '10:45', endTime: '12:00' })).toBe(75);
  });

  it('parses timeSlot range strings with en-dash or hyphen', () => {
    expect(computeSlotDurationMinutes('11:00–12:00')).toBe(60);
    expect(computeSlotDurationMinutes('13:45-15:30')).toBe(105);
  });

  it('falls back safely on missing or inverted times', () => {
    expect(computeSlotDurationMinutes(undefined, 75)).toBe(75);
    expect(computeSlotDurationMinutes({ startTime: '12:00', endTime: '11:00' }, 60)).toBe(60);
  });

  it('formats durations cleanly', () => {
    expect(formatDurationMinutes(60)).toBe('60 min');
    expect(formatDurationMinutes(90)).toBe('90 min');
  });
});
