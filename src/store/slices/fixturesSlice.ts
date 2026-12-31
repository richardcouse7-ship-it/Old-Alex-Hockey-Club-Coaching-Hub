import { AppSliceCreator, FixturesSlice } from '../types';
import { persistenceAdapter } from '../persistence/LocalStoragePersistenceAdapter';
import { MatchFixture } from '../../types';
import {
  buildFixtureStableKey,
  dedupeFixtures,
  isSameMatchFixture,
} from '../../utils/dedupeUtils';

export const createFixturesSlice: AppSliceCreator<FixturesSlice> = (set, get) => ({
  fixtures: [],

  setFixtures: (fixtures: MatchFixture[]) => {
    const deduped = dedupeFixtures(fixtures);
    set({ fixtures: deduped });
    persistenceAdapter.saveKey('fixtures', deduped);
  },

  addFixture: (fixture: MatchFixture) => {
    const stamped: MatchFixture = {
      ...fixture,
      source: fixture.source || 'manual',
      stableKey: buildFixtureStableKey(fixture),
    };
    const next = dedupeFixtures([stamped, ...get().fixtures]);
    set({ fixtures: next });
    persistenceAdapter.saveKey('fixtures', next);
  },

  updateFixture: (fixture: MatchFixture) => {
    const stamped: MatchFixture = {
      ...fixture,
      stableKey: buildFixtureStableKey(fixture),
    };
    const next = get().fixtures.map((f) => (f.id === fixture.id ? stamped : f));
    set({ fixtures: next });
    persistenceAdapter.saveKey('fixtures', next);
  },

  recordMatchResult: (fixtureId, homeScore, awayScore, scorers) => {
    const next = get().fixtures.map((f) => {
      if (f.id === fixtureId) {
        return {
          ...f,
          homeScore,
          awayScore,
          goalscorers: scorers,
          result: `${homeScore} - ${awayScore}`,
          status: 'Completed' as const,
        };
      }
      return f;
    });
    set({ fixtures: next });
    persistenceAdapter.saveKey('fixtures', next);
  },

  importLeinsterSeasonFixtures: (importedFixtures, mode) => {
    const dedupedIncoming = dedupeFixtures(
      importedFixtures.map((f) => ({
        ...f,
        source: f.source || 'csv_import',
      }))
    );

    if (mode === 'replace') {
      set({ fixtures: dedupedIncoming });
      persistenceAdapter.saveKey('fixtures', dedupedIncoming);
      return {
        importedCount: dedupedIncoming.length,
        updatedCount: 0,
        totalCount: dedupedIncoming.length,
      };
    }

    const currentFixtures = dedupeFixtures(get().fixtures);
    let updatedCount = 0;
    let importedCount = 0;

    for (const item of dedupedIncoming) {
      const existingIdx = currentFixtures.findIndex((curr) => isSameMatchFixture(curr, item));
      if (existingIdx !== -1) {
        const existing = currentFixtures[existingIdx];
        const hasIncomingScore = item.homeScore !== undefined || item.awayScore !== undefined;
        const incomingLead =
          item.leadCoachOrManager && item.leadCoachOrManager.trim().toUpperCase() !== 'TBC'
            ? item.leadCoachOrManager
            : '';
        currentFixtures[existingIdx] = {
          ...existing,
          ...item,
          id: existing.id, // retain primary key
          homeScore: hasIncomingScore ? item.homeScore : existing.homeScore,
          awayScore: hasIncomingScore ? item.awayScore : existing.awayScore,
          result: hasIncomingScore ? item.result : existing.result,
          goalscorers: item.goalscorers || existing.goalscorers,
          status: hasIncomingScore ? item.status : existing.status,
          umpires: item.umpires && item.umpires.length > 0 ? item.umpires : existing.umpires,
          leadCoachOrManager: incomingLead || existing.leadCoachOrManager || 'TBC',
          stableKey: buildFixtureStableKey(item),
        };
        updatedCount++;
      } else {
        currentFixtures.push(item);
        importedCount++;
      }
    }

    set({ fixtures: currentFixtures });
    persistenceAdapter.saveKey('fixtures', currentFixtures);
    return {
      importedCount,
      updatedCount,
      totalCount: currentFixtures.length,
    };
  },
});
