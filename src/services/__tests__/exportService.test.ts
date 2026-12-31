import { describe, it, expect } from 'vitest';
import { ExportService, escapeHtml } from '../exportService';
import { Coach, Drill, PitchSector, SessionSlot } from '../../types';

describe('ExportService Security & Backup Integrity', () => {
  const sector: PitchSector = {
    id: 'p1n',
    code: 'P1N',
    name: 'Pitch 1 North',
    description: 'Main Turf',
    pitch: 'Pitch 1',
    side: 'North',
  };

  const coach: Coach = {
    id: 'c-xss',
    name: 'Coach <script>alert(1)</script>',
    role: 'Lead',
    phone: '0870000000',
    email: 'coach@oldalex.ie',
    accentColor: '#dc2626',
    initials: 'CX',
    isActive: true,
  };

  const drill: Drill = {
    id: 'd-xss',
    title: '2v1 <img src=x onerror=alert(1)>',
    pathway: 'Development',
    skill: 'Passing & Receiving',
    durationMinutes: 15,
    minPlayers: 6,
    maxPlayers: 12,
    targetAgeGroups: ['4th Class'],
    setup: 'Cones <b>grid</b>',
    instructions: 'Pass sharply',
    coachingPoints: ['Keep stick low & head up <script>'],
    equipment: ['Balls'],
  };

  const slot: SessionSlot = {
    id: 'slot-xss',
    date: '2026-09-13',
    timeSlot: '10:45–12:00',
    startTime: '10:45',
    endTime: '12:00',
    pitchSectorId: 'p1n',
    ageGroupId: '4th Class',
    pathway: 'Development',
    assignedCoachIds: ['c-xss'],
    sessionTitle: 'Counterpress "<script>evil()</script>"',
    sessionPurpose: 'Decision making & vision',
    coachNotes: '<img src=x onerror="steal()">',
    attachedDrillIds: ['d-xss'],
    equipmentChecklist: [{ item: 'Balls & <cones>', checked: true }],
    status: 'Ready',
  };

  it('escapeHtml neutralizes HTML tags, quotes, and ampersands', () => {
    expect(escapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
    );
  });

  it('escapes user-controlled strings in PDF and rich HTML email outputs', () => {
    const masterPdf = ExportService.generateSundayMasterPDFHtml(
      '2026-09-13',
      [slot],
      [coach],
      [sector],
      [drill],
      '<script>alert("notice")</script>'
    );
    expect(masterPdf).not.toContain('<script>');
    expect(masterPdf).toContain('&lt;script&gt;alert(&quot;notice&quot;)&lt;/script&gt;');

    const slotCardPdf = ExportService.generateSlot1PagePDFHtml(
      slot,
      [coach],
      sector,
      [drill],
      '2026-09-13'
    );
    expect(slotCardPdf).not.toContain('<script>');
    expect(slotCardPdf).not.toContain('<img src=x');
    expect(slotCardPdf).toContain('&lt;img src=x onerror=&quot;steal()&quot;&gt;');

    const masterEmail = ExportService.generateSundayMasterEmail(
      '2026-09-13',
      [slot],
      [coach],
      [sector],
      [drill]
    );
    expect(masterEmail.html).not.toContain('<script>');
    expect(masterEmail.html).toContain('&lt;script&gt;');
  });

  it('validateAndParseBackup accepts both JSON strings and pre-parsed objects and preserves attendance & templates', () => {
    const rawBackup = {
      version: '2.0.0',
      exportedAt: '2026-09-13T09:00:00.000Z',
      director: 'Director of Coaching',
      slots: [slot],
      drills: [drill],
      coaches: [coach],
      availability: [],
      sectorGear: [],
      firstAid: [],
      fixtures: [],
      attendance: {
        '2026-09-13': [
          {
            id: 'att-1',
            date: '2026-09-13',
            ageGroupId: '4th Class',
            playerId: 'p-1',
            status: 'present',
            gearChecked: true,
          },
        ],
      },
      customSundayTemplates: [
        {
          id: 'tmpl-custom',
          name: 'Rainy Sunday',
          description: 'Compact',
          badge: 'Custom',
          pitchCoverage: 'P1N',
          focusSummary: 'Short',
          slots: [],
        },
      ],
    };

    const fromString = ExportService.validateAndParseBackup(JSON.stringify(rawBackup));
    expect(fromString).not.toBeNull();
    expect(fromString?.attendance?.['2026-09-13']).toHaveLength(1);
    expect(fromString?.customSundayTemplates).toHaveLength(1);

    const fromObject = ExportService.validateAndParseBackup(rawBackup);
    expect(fromObject).not.toBeNull();
    expect(fromObject?.slots).toHaveLength(1);
    expect(fromObject?.attendance?.['2026-09-13']).toHaveLength(1);

    expect(ExportService.validateAndParseBackup('not valid json')).toBeNull();
    expect(ExportService.validateAndParseBackup({ missingSlots: true })).toBeNull();
  });
});
