import { describe, it, expect } from 'vitest';
import { DRILLS } from '../initialData';
import {
  TECHNICAL_FOCUS_GROUPS,
  getFocusGroupMeta,
  inferDrillTaxonomy,
} from '../drillTaxonomy';

describe('Old Alex Drill Library Curriculum & Taxonomy Audit', () => {
  it('contains 72 verified hockey drills with unique IDs', () => {
    expect(DRILLS).toHaveLength(72);
    const ids = DRILLS.map((d) => d.id);
    expect(new Set(ids).size).toBe(72);
  });

  it('preserves all legacy drill-1 through drill-45 IDs used by Sunday templates', () => {
    const idSet = new Set(DRILLS.map((d) => d.id));
    for (let i = 1; i <= 45; i++) {
      expect(idSet.has(`drill-${i}`)).toBe(true);
    }
  });

  it('assigns every drill a valid Technical Focus Group, matching Sub-Genre, and verified HTTPS source', () => {
    for (const drill of DRILLS) {
      expect(drill.technicalFocusGroup).toBeTruthy();
      const groupMeta = getFocusGroupMeta(drill.technicalFocusGroup);
      expect(groupMeta).toBeDefined();
      expect(drill.subGenre).toBeTruthy();
      expect(groupMeta?.subGenres).toContain(drill.subGenre);

      expect(drill.source).toBeDefined();
      expect(drill.source?.organization.trim().length).toBeGreaterThan(0);
      expect(drill.source?.referenceTitle.trim().length).toBeGreaterThan(0);
      expect(drill.source?.url).toMatch(/^https:\/\//);
    }
  });

  it('covers all 8 Technical Focus Groups with multiple drills', () => {
    for (const group of TECHNICAL_FOCUS_GROUPS) {
      const count = DRILLS.filter((d) => d.technicalFocusGroup === group.id).length;
      expect(count).toBeGreaterThanOrEqual(5);
    }
  });

  it('eliminates non-hockey terminology, unsafe cues, and FIH rule errors identified in audit', () => {
    const forbiddenPatterns = [
      /toe taps/i,
      /direct kicking/i,
      /sticks upside down/i,
      /cushion ball inside circle line/i,
      /Full-Court/i,
      /16m Long-Corner/i,
      /Specialist smooth flick balls/i,
    ];

    for (const drill of DRILLS) {
      const combined = [
        drill.title,
        drill.setup,
        drill.instructions,
        ...drill.coachingPoints,
        ...drill.equipment,
      ].join(' ');
      for (const pattern of forbiddenPatterns) {
        expect(combined).not.toMatch(pattern);
      }
    }
  });

  it('inferDrillTaxonomy deterministically classifies legacy custom drills into valid group + sub-genre', () => {
    const samples = [
      {
        title: 'Custom GK Angle Drill',
        skill: 'Goalkeeping',
        setup: 'Goalmouth with 4 cones',
        instructions: 'GK works on arc footwork and low kicker clearances.',
        expectedGroup: 'goalkeeping',
      },
      {
        title: 'Custom Penalty Corner Slip',
        skill: 'Set Piece',
        setup: 'Attacking D',
        instructions: 'Injector feeds stopper outside circle for drag flick.',
        expectedGroup: 'set-pieces',
      },
      {
        title: 'Custom 2v1 Channel',
        skill: 'Attacking Overload',
        setup: '25m channel',
        instructions: '2 attackers commit defender for 2v1 circle entry.',
        expectedGroup: 'attacking-finishing',
      },
      {
        title: 'Custom Jab Tackle Box',
        skill: '1v1 Defending',
        setup: '5m square',
        instructions: 'Defender uses low stance and clean jab tackle.',
        expectedGroup: 'defending-pressing',
      },
      {
        title: 'Custom Knockout Ring',
        skill: 'Warm-Up Game',
        setup: '15m cone ring',
        instructions: 'Players protect their ball and knock others out.',
        expectedGroup: 'fun-warmups',
      },
    ] as const;

    for (const sample of samples) {
      const result = inferDrillTaxonomy(sample);
      expect(result.technicalFocusGroup).toBe(sample.expectedGroup);
      const groupMeta = getFocusGroupMeta(result.technicalFocusGroup);
      expect(groupMeta?.subGenres).toContain(result.subGenre);
    }
  });
});
