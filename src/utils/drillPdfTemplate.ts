import { Drill, DrillDiagramElement, TechnicalFocusGroup } from '../types';
import {
  TECHNICAL_FOCUS_GROUPS,
  TechnicalFocusGroupMeta,
  getFocusGroupMeta,
  inferDrillTaxonomy,
} from '../data/drillTaxonomy';

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats raw drill instructions into 2-5 numbered, plain-English coach steps
 * so less experienced coaches can scan and run the activity immediately pitchside.
 */
export function formatSimpleSteps(instructions: string): string[] {
  const normalized = (instructions || '').replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return ['Set up the pitch grid and brief players on the main objective.', 'Run the drill smoothly and rotate roles regularly.'];
  }

  // Split first on explicit Phase / Routine / Step / Call markers if present
  const markerSplit = normalized
    .split(/(?=(?:Routine|Phase|Step|Call)\s+[A-Z0-9]+\s*:)/gi)
    .map((s) => s.trim())
    .filter(Boolean);

  let rawParts: string[] = [];
  if (markerSplit.length > 1) {
    rawParts = markerSplit;
  } else {
    // Split cleanly on sentence endings while avoiding splitting decimals like 1.5m or 0.5s
    rawParts = normalized
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Merge overly tiny trailing fragments (< 18 chars) or cap at 5 crisp steps
  const steps: string[] = [];
  for (const part of rawParts) {
    const clean = part.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    if (steps.length > 0 && clean.length < 22) {
      steps[steps.length - 1] = `${steps[steps.length - 1]} ${clean}`;
    } else if (steps.length < 5) {
      steps.push(clean);
    } else {
      steps[steps.length - 1] = `${steps[steps.length - 1]} ${clean}`;
    }
  }

  if (steps.length === 1 && steps[0].includes(';')) {
    const semi = steps[0]
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    if (semi.length >= 2) return semi.slice(0, 5);
  }

  if (steps.length === 1 && /,\s*then\s+/i.test(steps[0])) {
    const clauses = steps[0]
      .split(/,\s*(?=then\s+)/i)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
    if (clauses.length >= 2) return clauses.slice(0, 5);
  }

  return steps.length > 0 ? steps : [normalized];
}

const GROUP_PROGRESSIONS: Record<
  TechnicalFocusGroup,
  { easier: [string, string]; harder: [string, string] }
> = {
  'ball-mastery': {
    easier: [
      'Widen cone spacing by 1–2m and let players walk/jog first until ball control is steady.',
      'Remove or pause active defenders so players focus purely on two-handed stick control and head-up scanning.',
    ],
    harder: [
      'Add a time limit or 1v1 shadow defender to force faster changes of speed and direction.',
      'Require a skill move (V-drag, pull-back, or 5cm lift) before exiting the zone or passing.',
    ],
  },
  'passing-receiving': {
    easier: [
      'Shorten passing distance by 2–3m and allow two touches (stop dead first, then pass).',
      'Use stationary targets before introducing angled runs or passive defender pressure.',
    ],
    harder: [
      'Limit players to 1–2 touches or add a live interceptor to press the receiving pocket.',
      'Challenge players to receive open on their reverse side and release within 2 seconds.',
    ],
  },
  'attacking-finishing': {
    easier: [
      'Give attackers a 2m head start or have the defender start on a knee/behind the play.',
      'Start with unopposed finishing or a slower feeder pass so strikers master body alignment.',
    ],
    harder: [
      'Add a recovering defender from behind and enforce a strict 6-second shot clock inside the circle.',
      'Award bonus points only for first-time finishes, deflections, or goals into bottom corners.',
    ],
  },
  'defending-pressing': {
    easier: [
      'Narrow the channel by 1–2m and ask attackers to carry at 70% speed while defenders learn footwork.',
      'Start with flat-stick channeling only (no lunging) before allowing full tackles.',
    ],
    harder: [
      'Widen the channel and give attackers full speed with 2v1 or 2v2 support options.',
      'Reward defenders with bonus points for steering attackers onto reverse stick and winning clean possession.',
    ],
  },
  'set-pieces': {
    easier: [
      'Walk through injector-stopper-striker timing without defensive runners first.',
      'Allow an extra touch on the trap or self-pass to build confidence and accuracy.',
    ],
    harder: [
      'Add full-speed defensive runners (wearing PC masks) and track 1.6s injection-to-strike timing.',
      'Call live routine switches (direct strike vs slip vs deflection) just before injection.',
    ],
  },
  goalkeeping: {
    easier: [
      'Announce the shooting cone/angle beforehand and slow feed tempo between saves.',
      'Start with single shots and controlled resets before adding rebound follow-ups.',
    ],
    harder: [
      'Disguise shot direction with a live tipper/deflector and shorten recovery time between balls.',
      'Require every save to be cleared cleanly outside the sideline target gates.',
    ],
  },
  'small-sided-tactical': {
    easier: [
      'Add 1–2 neutral bounce players in bibs so the team in possession always has an easy outlet.',
      'Allow unlimited touches and widen target goals to encourage early success and scanning.',
    ],
    harder: [
      'Enforce a 3-touch maximum or require switching the ball across channels before scoring.',
      'Shrink pitch dimensions slightly or add a 5-second counter-press rule on every turnover.',
    ],
  },
  'fun-warmups': {
    easier: [
      'Enlarge the playing grid by 3–4m or reduce the number of taggers so players have extra time on the ball.',
      'Allow players to stop the ball before passing or turning, and keep skill forfeits short (5 seconds).',
    ],
    harder: [
      'Shrink the grid size or add an extra tagger to speed up scanning and ball protection.',
      'Require reverse-stick pulls, weak-side turns, or 1–2 touch passes to score or rescue teammates.',
    ],
  },
};

export function getProgressionTips(drill: Drill): { easier: string[]; harder: string[] } {
  const groupId = drill.technicalFocusGroup || inferDrillTaxonomy(drill).technicalFocusGroup;
  const base = GROUP_PROGRESSIONS[groupId] || GROUP_PROGRESSIONS['ball-mastery'];

  const easier = [...base.easier];
  const harder = [...base.harder];

  if (drill.pathway === 'Foundation') {
    easier[0] = easier[0].replace('1–2m', '2m');
  } else if (drill.pathway === 'Youth Performance') {
    harder[0] = `${harder[0]} Keep match-pace intensity and verbal communication high.`;
  }

  return { easier, harder };
}

function renderLegendItem(swatchHtml: string, label: string): string {
  return `<span class="legend-item">${swatchHtml}<span>${escapeHtml(label)}</span></span>`;
}

/**
 * Renders a high-contrast, light-turf SVG schematic matching TacticalDiagram's 460x240
 * coordinate system, optimized for crisp A4 printing and email/PDF readability.
 */
export function renderPitchDiagramSvg(elements: DrillDiagramElement[] = []): string {
  const width = 460;
  const height = 240;

  const layerOrder: Record<DrillDiagramElement['type'], number> = {
    pass_arrow: 1,
    run_arrow: 1,
    ladder: 2,
    cone: 3,
    goal: 4,
    ball: 5,
    player: 6,
    defender: 6,
    label: 7,
  };

  const sortedElements = [...elements].sort(
    (a, b) => (layerOrder[a.type] ?? 5) - (layerOrder[b.type] ?? 5)
  );

  const renderedElements = sortedElements
    .map((el) => {
      if (el.type === 'ladder') {
        const rungs = [20, 40, 60, 80, 100]
          .map(
            (rx) =>
              `<line x1="${rx}" y1="0" x2="${rx}" y2="30" stroke="#0f172a" stroke-width="1.5" />`
          )
          .join('');
        return `<g transform="translate(${el.x}, ${el.y})">
          <rect x="0" y="0" width="130" height="30" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" rx="4" />
          ${rungs}
          <text x="65" y="19" fill="#78350f" font-size="9.5" font-weight="700" text-anchor="middle">Agility Ladder</text>
        </g>`;
      }

      if (el.type === 'goal') {
        const label = escapeHtml(el.label || 'GOAL');
        return `<g transform="translate(${el.x - 18}, ${el.y - 13})">
          <rect x="0" y="0" width="36" height="26" fill="#e0f2fe" stroke="#0369a1" stroke-width="2" rx="3" />
          <line x1="6" y1="0" x2="6" y2="26" stroke="#bae6fd" stroke-width="1" />
          <line x1="18" y1="0" x2="18" y2="26" stroke="#bae6fd" stroke-width="1" />
          <line x1="30" y1="0" x2="30" y2="26" stroke="#bae6fd" stroke-width="1" />
          <text x="18" y="16" fill="#0c4a6e" font-size="8.5" font-weight="800" text-anchor="middle">${label}</text>
        </g>`;
      }

      if (el.type === 'pass_arrow' && el.toX !== undefined && el.toY !== undefined) {
        const stroke = el.color && el.color !== '#38bdf8' ? el.color : '#0284c7';
        return `<line x1="${el.x}" y1="${el.y}" x2="${el.toX}" y2="${el.toY}" stroke="${escapeHtml(stroke)}" stroke-width="2.4" marker-end="url(#pdf-arrow-pass)" />`;
      }

      if (el.type === 'run_arrow' && el.toX !== undefined && el.toY !== undefined) {
        const stroke = el.color || '#7c3aed';
        return `<line x1="${el.x}" y1="${el.y}" x2="${el.toX}" y2="${el.toY}" stroke="${escapeHtml(stroke)}" stroke-width="2.1" stroke-dasharray="5 3" marker-end="url(#pdf-arrow-run)" />`;
      }

      if (el.type === 'cone') {
        const fill = el.color || '#f97316';
        return `<g transform="translate(${el.x}, ${el.y})">
          <polygon points="0,-8 7,6 -7,6" fill="${escapeHtml(fill)}" stroke="#1e293b" stroke-width="1.1" />
        </g>`;
      }

      if (el.type === 'ball') {
        return `<g transform="translate(${el.x}, ${el.y})">
          <circle cx="0" cy="0" r="5.5" fill="#ffffff" stroke="#0f172a" stroke-width="1.6" />
          <circle cx="-1.5" cy="-1.5" r="1.4" fill="#94a3b8" />
        </g>`;
      }

      if (el.type === 'player') {
        const rawLabel = el.label || 'P';
        const shortCode = rawLabel.length <= 4 ? rawLabel : rawLabel.slice(0, 3).toUpperCase();
        const extraPill =
          rawLabel.length > 4
            ? `<rect x="${-Math.min(54, rawLabel.length * 3.1)}" y="14" width="${Math.min(108, rawLabel.length * 6.2)}" height="13" rx="3" fill="#ffffff" fill-opacity="0.92" stroke="#cbd5e1" stroke-width="0.8" />
               <text x="0" y="23.5" fill="#0f172a" font-size="8" font-weight="700" text-anchor="middle">${escapeHtml(rawLabel)}</text>`
            : '';
        return `<g transform="translate(${el.x}, ${el.y})">
          <circle cx="0" cy="0" r="11.5" fill="#1d4ed8" stroke="#ffffff" stroke-width="2" />
          <text x="0" y="3.5" fill="#ffffff" font-size="8.5" font-weight="800" text-anchor="middle">${escapeHtml(shortCode)}</text>
          ${extraPill}
        </g>`;
      }

      if (el.type === 'defender') {
        const rawLabel = el.label || 'D';
        const shortCode = rawLabel.length <= 4 ? rawLabel : rawLabel.slice(0, 3).toUpperCase();
        const extraPill =
          rawLabel.length > 4
            ? `<rect x="${-Math.min(54, rawLabel.length * 3.1)}" y="14" width="${Math.min(108, rawLabel.length * 6.2)}" height="13" rx="3" fill="#ffffff" fill-opacity="0.92" stroke="#fecaca" stroke-width="0.8" />
               <text x="0" y="23.5" fill="#991b1b" font-size="8" font-weight="700" text-anchor="middle">${escapeHtml(rawLabel)}</text>`
            : '';
        return `<g transform="translate(${el.x}, ${el.y})">
          <circle cx="0" cy="0" r="11.5" fill="#dc2626" stroke="#ffffff" stroke-width="2" />
          <text x="0" y="3.5" fill="#ffffff" font-size="8.5" font-weight="800" text-anchor="middle">${escapeHtml(shortCode)}</text>
          ${extraPill}
        </g>`;
      }

      if (el.type === 'label' && el.label) {
        const w = Math.min(130, el.label.length * 6.2 + 10);
        return `<g>
          <rect x="${el.x - w / 2}" y="${el.y - 10}" width="${w}" height="14" rx="3" fill="#ffffff" fill-opacity="0.88" stroke="#cbd5e1" stroke-width="0.7" />
          <text x="${el.x}" y="${el.y}" fill="#0f172a" font-size="9.5" font-weight="700" text-anchor="middle">${escapeHtml(el.label)}</text>
        </g>`;
      }

      return '';
    })
    .join('\n');

  const legend = `<div class="diagram-legend">
    ${renderLegendItem('<span class="swatch swatch-att"></span>', 'Attacker / Player')}
    ${renderLegendItem('<span class="swatch swatch-def"></span>', 'Defender / GK')}
    ${renderLegendItem('<span class="swatch swatch-ball"></span>', 'Ball')}
    ${renderLegendItem('<span class="swatch swatch-cone"></span>', 'Cone')}
    ${renderLegendItem('<span class="swatch swatch-goal"></span>', 'Goal / Gate')}
    ${renderLegendItem('<span class="swatch swatch-pass"></span>', 'Pass Arrow')}
    ${renderLegendItem('<span class="swatch swatch-run"></span>', 'Player Run')}
  </div>`;

  return `<div class="diagram-box">
    <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" class="pitch-svg">
      <defs>
        <pattern id="pdf-turf-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="#ecfdf5" />
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#d1fae5" stroke-width="0.8" />
        </pattern>
        <marker id="pdf-arrow-pass" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#0284c7" />
        </marker>
        <marker id="pdf-arrow-run" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#7c3aed" />
        </marker>
      </defs>
      <rect width="${width}" height="${height}" rx="8" fill="url(#pdf-turf-grid)" />
      <rect x="14" y="14" width="${width - 28}" height="${height - 28}" fill="none" stroke="#6ee7b7" stroke-width="1.6" />
      <line x1="${width / 2}" y1="14" x2="${width / 2}" y2="${height - 14}" stroke="#6ee7b7" stroke-width="1.3" stroke-dasharray="6 4" />
      ${renderedElements}
    </svg>
    ${legend}
  </div>`;
}

const SHARED_PRINT_CSS = `
  @page {
    size: A4 portrait;
    margin: 10mm;
  }
  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 11px;
    line-height: 1.38;
  }
  .drill-page {
    width: 100%;
    max-width: 190mm;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  .club-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #0f172a;
    color: #ffffff;
    padding: 8px 12px;
    border-radius: 8px;
    border-left: 5px solid #dc2626;
  }
  .club-banner-brand {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #f8fafc;
  }
  .club-banner-sub {
    font-size: 9px;
    color: #cbd5e1;
  }
  .pathway-pill {
    font-size: 9.5px;
    font-weight: 700;
    padding: 3px 9px;
    border-radius: 999px;
    background: #dc2626;
    color: #ffffff;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .title-block {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 9px 12px;
    background: #f8fafc;
  }
  .taxonomy-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 4px;
    font-size: 9.5px;
    font-weight: 700;
  }
  .tag-pillar {
    background: #fee2e2;
    color: #991b1b;
    padding: 2px 7px;
    border-radius: 4px;
  }
  .tag-subgenre {
    background: #e2e8f0;
    color: #1e293b;
    padding: 2px 7px;
    border-radius: 4px;
  }
  .drill-title {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    color: #0f172a;
    letter-spacing: -0.01em;
  }
  .meta-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    margin-top: 7px;
  }
  .meta-cell {
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 4px 7px;
  }
  .meta-label {
    font-size: 8px;
    font-weight: 700;
    text-transform: uppercase;
    color: #64748b;
    letter-spacing: 0.05em;
  }
  .meta-value {
    font-size: 10.5px;
    font-weight: 700;
    color: #0f172a;
    margin-top: 1px;
  }
  .diagram-box {
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 6px;
    background: #ffffff;
  }
  .pitch-svg {
    width: 100%;
    height: auto;
    max-height: 64mm;
    display: block;
    border-radius: 6px;
    border: 1px solid #a7f3d0;
  }
  .diagram-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding-top: 5px;
    font-size: 8.8px;
    font-weight: 600;
    color: #334155;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .swatch {
    display: inline-block;
    width: 9px;
    height: 9px;
  }
  .swatch-att { border-radius: 50%; background: #1d4ed8; }
  .swatch-def { border-radius: 50%; background: #dc2626; }
  .swatch-ball { border-radius: 50%; background: #ffffff; border: 1.5px solid #0f172a; }
  .swatch-cone { width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 9px solid #f97316; }
  .swatch-goal { background: #e0f2fe; border: 1.5px solid #0369a1; border-radius: 2px; }
  .swatch-pass { width: 14px; height: 2.5px; background: #0284c7; }
  .swatch-run { width: 14px; height: 0; border-top: 2.5px dashed #7c3aed; }

  .two-col {
    display: grid;
    grid-template-columns: 1fr 1.25fr;
    gap: 8px;
  }
  .card {
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 8px 10px;
    background: #ffffff;
  }
  .card-title {
    margin: 0 0 5px 0;
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #991b1b;
    border-bottom: 1px solid #f1f5f9;
    padding-bottom: 3px;
  }
  .setup-text {
    margin: 0 0 7px 0;
    font-size: 10.5px;
    color: #1e293b;
  }
  .equip-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: 1fr;
    gap: 3px;
  }
  .equip-list li {
    font-size: 10px;
    color: #1e293b;
    display: flex;
    align-items: flex-start;
    gap: 5px;
  }
  .checkbox-box {
    display: inline-block;
    width: 10px;
    height: 10px;
    border: 1.2px solid #475569;
    border-radius: 2px;
    margin-top: 2px;
    flex-shrink: 0;
  }
  .steps-list {
    margin: 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .steps-list li {
    font-size: 10.5px;
    color: #0f172a;
  }
  .cues-box {
    border: 1px solid #fecaca;
    background: #fff5f5;
    border-radius: 8px;
    padding: 8px 10px;
  }
  .cues-grid {
    margin: 0;
    padding-left: 15px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 12px;
  }
  .cues-grid li {
    font-size: 10px;
    color: #1e293b;
    font-weight: 500;
  }
  .scaling-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .scale-easy {
    border: 1px solid #a7f3d0;
    background: #ecfdf5;
    border-radius: 8px;
    padding: 7px 10px;
  }
  .scale-hard {
    border: 1px solid #bfdbfe;
    background: #eff6ff;
    border-radius: 8px;
    padding: 7px 10px;
  }
  .scale-easy h4 {
    margin: 0 0 4px 0;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    color: #065f46;
  }
  .scale-hard h4 {
    margin: 0 0 4px 0;
    font-size: 9.5px;
    font-weight: 800;
    text-transform: uppercase;
    color: #1e40af;
  }
  .scale-list {
    margin: 0;
    padding-left: 14px;
    display: flex;
    flex-direction: column;
    gap: 2.5px;
  }
  .scale-list li {
    font-size: 9.8px;
    color: #1e293b;
  }
  .source-footer {
    border-top: 1px solid #cbd5e1;
    padding-top: 5px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 8.8px;
    color: #475569;
  }
  .source-footer strong {
    color: #0f172a;
  }

  /* Cover & Master Index Styles */
  .cover-hero {
    background: #0f172a;
    color: #ffffff;
    border-radius: 10px;
    padding: 18px 20px;
    border-left: 6px solid #dc2626;
    margin-bottom: 12px;
  }
  .cover-hero h1 {
    margin: 4px 0 6px 0;
    font-size: 22px;
    font-weight: 800;
  }
  .cover-hero p {
    margin: 0;
    font-size: 11.5px;
    color: #cbd5e1;
  }
  .index-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
    font-size: 9.8px;
  }
  .index-table th {
    background: #f1f5f9;
    color: #0f172a;
    text-align: left;
    padding: 6px 8px;
    border-bottom: 2px solid #cbd5e1;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .index-table td {
    padding: 5px 8px;
    border-bottom: 1px solid #e2e8f0;
    vertical-align: top;
  }
  .group-heading {
    margin: 12px 0 5px 0;
    font-size: 12.5px;
    font-weight: 800;
    color: #991b1b;
    border-bottom: 1.5px solid #fecaca;
    padding-bottom: 3px;
  }
`;

export function renderDrillCardBody(drill: Drill, indexLabel?: string): string {
  const resolved =
    drill.technicalFocusGroup && drill.subGenre
      ? { technicalFocusGroup: drill.technicalFocusGroup, subGenre: drill.subGenre }
      : inferDrillTaxonomy(drill);
  const groupMeta = getFocusGroupMeta(resolved.technicalFocusGroup);
  const steps = formatSimpleSteps(drill.instructions);
  const { easier, harder } = getProgressionTips(drill);
  const ages = (drill.targetAgeGroups || []).join(', ') || 'All Ages';
  const sourceOrg = drill.source?.organization || 'Old Alex Coaching Staff';
  const sourceRef = drill.source?.referenceTitle || drill.skill;
  const sourceUrl = drill.source?.url || '';

  return `<article class="drill-page">
    <header class="club-banner">
      <div>
        <div class="club-banner-brand">Old Alexandra Hockey Club · Coach Field Card${indexLabel ? ` · ${escapeHtml(indexLabel)}` : ''}</div>
        <div class="club-banner-sub">Milltown AstroTurf · Dublin 6 · Ready-to-Run Pitchside Guide</div>
      </div>
      <span class="pathway-pill">${escapeHtml(drill.pathway)}</span>
    </header>

    <section class="title-block">
      <div class="taxonomy-row">
        <span class="tag-pillar">${escapeHtml(groupMeta?.label || 'Technical Focus')}</span>
        <span class="tag-subgenre">${escapeHtml(resolved.subGenre)}</span>
      </div>
      <h1 class="drill-title">${escapeHtml(drill.title)}</h1>
      <div class="meta-strip">
        <div class="meta-cell">
          <div class="meta-label">Age Groups</div>
          <div class="meta-value">${escapeHtml(ages)}</div>
        </div>
        <div class="meta-cell">
          <div class="meta-label">Players Needed</div>
          <div class="meta-value">${drill.minPlayers}–${drill.maxPlayers} players</div>
        </div>
        <div class="meta-cell">
          <div class="meta-label">Duration</div>
          <div class="meta-value">${drill.durationMinutes} minutes</div>
        </div>
        <div class="meta-cell">
          <div class="meta-label">Primary Skill</div>
          <div class="meta-value">${escapeHtml(drill.skill)}</div>
        </div>
      </div>
    </section>

    ${renderPitchDiagramSvg(drill.diagramElements || [])}

    <section class="two-col">
      <div class="card">
        <h2 class="card-title">1. Quick Setup &amp; Equipment</h2>
        <p class="setup-text">${escapeHtml(drill.setup)}</p>
        <ul class="equip-list">
          ${(drill.equipment || [])
            .map(
              (item) =>
                `<li><span class="checkbox-box"></span><span>${escapeHtml(item)}</span></li>`
            )
            .join('')}
        </ul>
      </div>

      <div class="card">
        <h2 class="card-title">2. How to Run It (Step-by-Step)</h2>
        <ol class="steps-list">
          ${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
        </ol>
      </div>
    </section>

    <section class="cues-box">
      <h2 class="card-title" style="border-bottom-color:#fecaca;">3. What to Say &amp; Look For (Coaching Cues)</h2>
      <ul class="cues-grid">
        ${(drill.coachingPoints || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
      </ul>
    </section>

    <section class="scaling-grid">
      <div class="scale-easy">
        <h4>Make It Easier (If Players Struggle)</h4>
        <ul class="scale-list">
          ${easier.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
        </ul>
      </div>
      <div class="scale-hard">
        <h4>Make It Harder (Step Up Challenge)</h4>
        <ul class="scale-list">
          ${harder.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
        </ul>
      </div>
    </section>

    <footer class="source-footer">
      <div>
        <strong>Verified Source:</strong> ${escapeHtml(sourceOrg)} — ${escapeHtml(sourceRef)}
      </div>
      <div>${sourceUrl ? escapeHtml(sourceUrl) : 'Old Alex Coaching Curriculum'}</div>
    </footer>
  </article>`;
}

export function buildSingleDrillHtml(drill: Drill, indexNumber?: number): string {
  const indexLabel = indexNumber !== undefined ? `#${String(indexNumber).padStart(2, '0')}` : undefined;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(drill.title)} — Old Alex Hockey Club</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  ${renderDrillCardBody(drill, indexLabel)}
</body>
</html>`;
}

export function buildCategoryBookletHtml(
  groupMeta: TechnicalFocusGroupMeta,
  drills: Drill[],
  folderNumber?: number
): string {
  const packPrefix = folderNumber !== undefined ? `Pack ${String(folderNumber).padStart(2, '0')} · ` : '';

  const tocRows = drills
    .map((d, idx) => {
      const subGenre = d.subGenre || inferDrillTaxonomy(d).subGenre;
      return `<tr>
        <td><strong>${String(idx + 1).padStart(2, '0')}</strong></td>
        <td><strong>${escapeHtml(d.title)}</strong></td>
        <td>${escapeHtml(subGenre)}</td>
        <td>${escapeHtml(d.pathway)}</td>
        <td>${escapeHtml((d.targetAgeGroups || []).join(', '))}</td>
        <td>${d.durationMinutes}m</td>
      </tr>`;
    })
    .join('');

  const coverHtml = `<div class="drill-page">
    <div class="cover-hero">
      <div class="club-banner-brand">Old Alexandra Hockey Club · Coaching Drill Pack</div>
      <h1>${escapeHtml(packPrefix)}${escapeHtml(groupMeta.label)}</h1>
      <p>${escapeHtml(groupMeta.description)} (${drills.length} Coach-Ready Field Cards)</p>
    </div>
    <div class="card">
      <h2 class="card-title">How to Use This Pack Pitchside</h2>
      <p class="setup-text">
        Each following page is a standalone 1-page drill card designed for rapid reading on mobile or clipboard.
        Follow the numbered steps in <strong>How to Run It</strong>, call out 2–3 cues from <strong>What to Say &amp; Look For</strong>,
        and use the <strong>Make It Easier / Harder</strong> boxes to match your squad&apos;s pace.
      </p>
    </div>
    <table class="index-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Drill Title</th>
          <th>Sub-Genre</th>
          <th>Pathway</th>
          <th>Age Groups</th>
          <th>Time</th>
        </tr>
      </thead>
      <tbody>${tocRows}</tbody>
    </table>
    <footer class="source-footer">
      <div><strong>Old Alexandra Hockey Club</strong> · Milltown, Dublin 6</div>
      <div>${drills.length} Verified Drills</div>
    </footer>
  </div>`;

  const cardsHtml = drills
    .map(
      (d, idx) =>
        `<div class="page-break"></div>\n${renderDrillCardBody(d, `${String(idx + 1).padStart(2, '0')} of ${String(drills.length).padStart(2, '0')}`)}`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(groupMeta.label)} — Old Alex Drill Pack</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  ${coverHtml}
  ${cardsHtml}
</body>
</html>`;
}

export function buildMasterIndexHtml(drills: Drill[]): string {
  const sections = TECHNICAL_FOCUS_GROUPS.map((group, groupIdx) => {
    const folderName = `${String(groupIdx + 1).padStart(2, '0')} - ${group.label}`;
    const groupDrills = drills.filter(
      (d) => (d.technicalFocusGroup || inferDrillTaxonomy(d).technicalFocusGroup) === group.id
    );
    const rows = groupDrills
      .map((d, idx) => {
        const subGenre = d.subGenre || inferDrillTaxonomy(d).subGenre;
        return `<tr>
          <td>${String(idx + 1).padStart(2, '0')}</td>
          <td><strong>${escapeHtml(d.title)}</strong></td>
          <td>${escapeHtml(subGenre)}</td>
          <td>${escapeHtml(d.pathway)}</td>
          <td>${escapeHtml((d.targetAgeGroups || []).join(', '))}</td>
          <td>${d.durationMinutes}m</td>
          <td>${escapeHtml(d.source?.organization || 'Old Alex')}</td>
        </tr>`;
      })
      .join('');

    return `<section>
      <h2 class="group-heading">${escapeHtml(folderName)} (${groupDrills.length} Drills)</h2>
      <table class="index-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Drill Title</th>
            <th>Sub-Genre</th>
            <th>Pathway</th>
            <th>Age Groups</th>
            <th>Duration</th>
            <th>Verified Source</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Old Alex Drill Library — Master Index</title>
  <style>${SHARED_PRINT_CSS}</style>
</head>
<body>
  <div class="drill-page">
    <div class="cover-hero">
      <div class="club-banner-brand">Old Alexandra Hockey Club · Milltown, Dublin 6</div>
      <h1>Old Alex Drill Library — Master Coach Index</h1>
      <p>${drills.length} Verified Field Hockey Drills organized across 7 Technical Focus Folders for easy emailing, printing, and pitchside coaching.</p>
    </div>
    ${sections}
    <footer class="source-footer">
      <div><strong>Old Alexandra Hockey Club</strong> · Coaching Hub Drill Export</div>
      <div>${drills.length} Total Verified Drills</div>
    </footer>
  </div>
</body>
</html>`;
}
