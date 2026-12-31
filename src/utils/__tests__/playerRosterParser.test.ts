import { describe, expect, it } from 'vitest';
import { parsePlayerRosterCSV } from '../playerRosterParser';

describe('parsePlayerRosterCSV', () => {
  it('parses CSV rows with synthetic test data and reports merge diffs', () => {
    const csv = [
      'Name,Age Group,Parent Name,Parent Phone,Emergency Phone,Medical Notes,Membership Status',
      'Sample Player One,3rd Class,Guardian One,+353 87 000 0001,+353 87 000 0002,Asthma inhaler,Active',
      'Sample Player Two,U14,Guardian Two,+353 87 000 0003,,None,Pending',
    ].join('\n');

    const res = parsePlayerRosterCSV(csv, []);
    expect(res.errors).toHaveLength(0);
    expect(res.players).toHaveLength(2);
    expect(res.addedCount).toBe(2);
    expect(res.updatedCount).toBe(0);
    expect(res.players[0].ageGroupId).toBe('3rd Class');
    expect(res.players[1].ageGroupId).toBe('1st Years');
    expect(res.players[1].membershipStatus).toBe('Pending');
  });

  it('skips duplicate entries inside the same import batch and detects updates against existing roster', () => {
    const csv = [
      'Name,Age Group,Parent Name,Parent Phone',
      'Test Player A,4th Class,Test Guardian,+353 87 000 0010',
      'Test Player A,4th Class,Test Guardian,+353 87 000 0010',
    ].join('\n');

    const existing = [
      {
        id: 'ply-1',
        name: 'Test Player A',
        ageGroupId: '4th Class' as const,
        parentName: 'Test Guardian',
        parentPhone: '+353 87 000 0010',
        isActive: true,
      },
    ];

    const res = parsePlayerRosterCSV(csv, existing);
    expect(res.players).toHaveLength(1);
    expect(res.skippedCount).toBe(1);
    expect(res.updatedCount).toBe(1);
    expect(res.addedCount).toBe(0);
  });
});
