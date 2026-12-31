import { AgeGroup, Player } from '../types';

export interface PlayerRosterImportResult {
  players: Player[];
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: string[];
}

function splitCsvLine(line: string, delimiter: string): string[] {
  if (delimiter === '\t') return line.split('\t').map((c) => c.trim());
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizePlayerAgeGroup(raw: string): AgeGroup {
  const lower = (raw || '').trim().toLowerCase();
  if (lower.includes('inter') || lower.includes('u18')) return 'Inters';
  if (lower.includes('minor') || lower.includes('u16')) return 'Minors';
  if (lower.includes('1st year') || lower.includes('first year') || lower.includes('1st yr') || lower.includes('u14')) return '1st Years';
  if (lower.includes('6th') || lower.includes('sixth') || lower.includes('u12')) return '6th Class';
  if (lower.includes('5th') || lower.includes('fifth') || lower.includes('u11')) return '5th Class';
  if (lower.includes('4th') || lower.includes('fourth') || lower.includes('u10')) return '4th Class';
  if (lower.includes('3rd') || lower.includes('third') || lower.includes('u9')) return '3rd Class';
  if (lower.includes('2nd') || lower.includes('second') || lower.includes('u8')) return '2nd Class';
  if (lower.includes('1st') || lower.includes('first')) return '1st Class';
  if (lower.includes('pen') || lower.includes('prep')) return 'PEN';
  return '3rd Class';
}

function normalizeMembershipStatus(raw: string): Player['membershipStatus'] {
  const lower = (raw || '').trim().toLowerCase();
  if (lower.includes('trial')) return 'Trial';
  if (lower.includes('unpaid') || lower.includes('due') || lower.includes('overdue')) return 'Unpaid';
  if (lower.includes('pending')) return 'Pending';
  return 'Active';
}

/**
 * Parses CSV or pasted Google Sheets TSV rows into Player records and computes a merge diff
 * against the existing roster. Zero real player/parent PII is ever embedded in source code.
 */
export function parsePlayerRosterCSV(
  rawText: string,
  existingPlayers: Player[] = []
): PlayerRosterImportResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { players: [], addedCount: 0, updatedCount: 0, skippedCount: 0, errors: [] };
  }

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = splitCsvLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const hasHeader = firstCols.some(
    (c) =>
      c.includes('name') ||
      c.includes('player') ||
      c.includes('age') ||
      c.includes('parent') ||
      c.includes('guardian') ||
      c.includes('medical')
  );

  let nameIdx = 0;
  let ageIdx = 1;
  let parentNameIdx = 2;
  let parentPhoneIdx = 3;
  let emergencyPhoneIdx = 4;
  let medicalIdx = 5;
  let membershipIdx = 6;

  if (hasHeader) {
    const findCol = (preds: string[], fallback: number) => {
      const idx = firstCols.findIndex((col) => preds.some((p) => col.includes(p)));
      return idx >= 0 ? idx : fallback;
    };
    nameIdx = findCol(['player name', 'player', 'child', 'name'], 0);
    ageIdx = findCol(['age group', 'group', 'squad', 'class', 'team'], 1);
    parentNameIdx = findCol(['parent/guardian', 'parent name', 'guardian', 'parent'], 2);
    parentPhoneIdx = findCol(['parent phone', 'mobile', 'phone', 'contact number'], 3);
    emergencyPhoneIdx = findCol(['emergency'], 4);
    medicalIdx = findCol(['medical', 'allergy', 'welfare', 'health'], 5);
    membershipIdx = findCol(['membership', 'fee', 'status', 'paid'], 6);
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const parsedPlayers: Player[] = [];
  const errors: string[] = [];
  let skippedCount = 0;

  const seenBatch = new Set<string>();
  const existingKeys = new Set(
    existingPlayers.map((p) => `${p.name.trim().toLowerCase()}|${p.ageGroupId}`)
  );

  let addedCount = 0;
  let updatedCount = 0;

  dataLines.forEach((line, idx) => {
    const cols = splitCsvLine(line, delimiter);
    const name = (cols[nameIdx] || '').trim();
    if (!name) {
      skippedCount++;
      errors.push(`Row ${idx + 1}: Missing player name.`);
      return;
    }

    const ageGroupId = normalizePlayerAgeGroup(cols[ageIdx] || '');
    const key = `${name.toLowerCase()}|${ageGroupId}`;
    if (seenBatch.has(key)) {
      skippedCount++;
      return;
    }
    seenBatch.add(key);

    const parentName = (cols[parentNameIdx] || '').trim() || 'TBC';
    const parentPhone = (cols[parentPhoneIdx] || '').trim();
    const emergencyContactPhone = (cols[emergencyPhoneIdx] || '').trim() || parentPhone || undefined;
    const medicalNotes = (cols[medicalIdx] || '').trim() || 'None';
    const membershipStatus = normalizeMembershipStatus(cols[membershipIdx] || '');

    const existing = existingPlayers.find(
      (p) => `${p.name.trim().toLowerCase()}|${p.ageGroupId}` === key
    );

    if (existingKeys.has(key)) {
      updatedCount++;
    } else {
      addedCount++;
    }

    parsedPlayers.push({
      id: existing?.id || `ply-${Date.now()}-${idx}`,
      name,
      ageGroupId,
      parentName,
      parentPhone,
      emergencyContactPhone,
      medicalNotes,
      membershipStatus,
      isActive: true,
    });
  });

  return {
    players: parsedPlayers,
    addedCount,
    updatedCount,
    skippedCount,
    errors,
  };
}
