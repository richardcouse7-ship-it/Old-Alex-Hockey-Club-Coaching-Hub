import { describe, it, expect } from 'vitest';
import { DRILLS } from '../../data/initialData';
import { TECHNICAL_FOCUS_GROUPS } from '../../data/drillTaxonomy';
import {
  escapeHtml,
  formatSimpleSteps,
  getProgressionTips,
  renderPitchDiagramSvg,
  buildSingleDrillHtml,
  buildCategoryBookletHtml,
  buildMasterIndexHtml,
} from '../drillPdfTemplate';

describe('Drill PDF Template & SVG Renderer', () => {
  it('escapeHtml neutralizes HTML and attribute injection characters', () => {
    expect(escapeHtml(`<script>alert("x&'y")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;'
    );
  });

  it('formatSimpleSteps splits prose and multi-routine instructions into crisp numbered steps', () => {
    const routineSteps = formatSimpleSteps(
      'Run 3 distinct PC variations in sequence: Routine 1: Clean inject, stop outside the circle. Routine 2: Slip right to runner. Routine 3: Hit directed at left post.'
    );
    expect(routineSteps.length).toBeGreaterThanOrEqual(3);
    expect(routineSteps.some((s) => s.includes('Routine 1:'))).toBe(true);

    const proseSteps = formatSimpleSteps(
      'Attacker drives into D. GK sprints out to top of arc. Reset stance before strike.'
    );
    expect(proseSteps.length).toBeGreaterThanOrEqual(2);
  });

  it('getProgressionTips returns concrete Easier and Harder tips for every focus group', () => {
    for (const group of TECHNICAL_FOCUS_GROUPS) {
      const sample = DRILLS.find((d) => d.technicalFocusGroup === group.id)!;
      expect(sample).toBeDefined();
      const tips = getProgressionTips(sample);
      expect(tips.easier.length).toBeGreaterThanOrEqual(2);
      expect(tips.harder.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('renderPitchDiagramSvg produces light-turf SVG with 460x240 viewBox and symbol legend', () => {
    const svgHtml = renderPitchDiagramSvg(DRILLS[0].diagramElements);
    expect(svgHtml).toContain('viewBox="0 0 460 240"');
    expect(svgHtml).toContain('Attacker / Player');
    expect(svgHtml).toContain('Defender / GK');
    expect(svgHtml).toContain('Agility Ladder');
  });

  it('buildSingleDrillHtml generates complete print-ready HTML for all drills', () => {
    for (let i = 0; i < DRILLS.length; i++) {
      const drill = DRILLS[i];
      const html = buildSingleDrillHtml(drill, i + 1);
      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain(escapeHtml(drill.title));
      expect(html).toContain('How to Run It (Step-by-Step)');
      expect(html).toContain('Make It Easier');
      expect(html).toContain('Make It Harder');
      expect(html).toContain(escapeHtml(drill.source!.organization));
    }
  });

  it('buildCategoryBookletHtml and buildMasterIndexHtml include all categories and drills', () => {
    const group0 = TECHNICAL_FOCUS_GROUPS[0];
    const groupDrills = DRILLS.filter((d) => d.technicalFocusGroup === group0.id);
    const booklet = buildCategoryBookletHtml(group0, groupDrills, 1);
    expect(booklet).toContain(escapeHtml(group0.label));
    for (const d of groupDrills) {
      expect(booklet).toContain(escapeHtml(d.title));
    }

    const master = buildMasterIndexHtml(DRILLS);
    expect(master).toContain(`${DRILLS.length} Total Verified Drills`);
    for (const group of TECHNICAL_FOCUS_GROUPS) {
      expect(master).toContain(escapeHtml(group.label));
    }
  });
});
