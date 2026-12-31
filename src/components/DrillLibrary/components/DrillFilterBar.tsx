import React, { useMemo } from 'react';
import { Search, Users, Clock, X, Layers, LayoutGrid, FolderKanban } from 'lucide-react';
import { AgeGroup, Drill, Pathway, TechnicalFocusGroup } from '../../../types';
import {
  ALL_AGE_GROUPS,
  DurationFilter,
  TECHNICAL_FOCUS_GROUPS,
  getFocusGroupMeta,
  inferDrillTaxonomy,
} from '../constants';

export type DrillLibraryViewMode = 'grouped' | 'grid';

export interface DrillFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedPathway: Pathway | 'ALL';
  onPathwayChange: (pathway: Pathway | 'ALL') => void;
  selectedAgeGroup: AgeGroup | 'ALL';
  onAgeGroupChange: (ageGroup: AgeGroup | 'ALL') => void;
  selectedDuration: DurationFilter;
  onDurationChange: (duration: DurationFilter) => void;
  selectedFocusGroup: TechnicalFocusGroup | 'ALL';
  onFocusGroupChange: (focusGroup: TechnicalFocusGroup | 'ALL') => void;
  selectedSubGenre: string;
  onSubGenreChange: (subGenre: string) => void;
  viewMode: DrillLibraryViewMode;
  onViewModeChange: (mode: DrillLibraryViewMode) => void;
  totalDrillsCount: number;
  filteredDrillsCount: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  baseFilteredDrills: Drill[];
}

export const DrillFilterBar: React.FC<DrillFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedPathway,
  onPathwayChange,
  selectedAgeGroup,
  onAgeGroupChange,
  selectedDuration,
  onDurationChange,
  selectedFocusGroup,
  onFocusGroupChange,
  selectedSubGenre,
  onSubGenreChange,
  viewMode,
  onViewModeChange,
  totalDrillsCount,
  filteredDrillsCount,
  hasActiveFilters,
  onResetFilters,
  baseFilteredDrills,
}) => {
  const { focusGroupCounts, subGenreCounts } = useMemo(() => {
    const fgCounts = new Map<TechnicalFocusGroup, number>();
    const sgCounts = new Map<string, number>();

    for (const drill of baseFilteredDrills) {
      const resolved =
        drill.technicalFocusGroup && drill.subGenre
          ? { technicalFocusGroup: drill.technicalFocusGroup, subGenre: drill.subGenre }
          : inferDrillTaxonomy(drill);

      fgCounts.set(resolved.technicalFocusGroup, (fgCounts.get(resolved.technicalFocusGroup) || 0) + 1);

      if (selectedFocusGroup === 'ALL' || resolved.technicalFocusGroup === selectedFocusGroup) {
        sgCounts.set(resolved.subGenre, (sgCounts.get(resolved.subGenre) || 0) + 1);
      }
    }

    return { focusGroupCounts: fgCounts, subGenreCounts: sgCounts };
  }, [baseFilteredDrills, selectedFocusGroup]);

  const activeFocusGroupMeta =
    selectedFocusGroup !== 'ALL' ? getFocusGroupMeta(selectedFocusGroup) : undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search drills by skill, sub-genre, source, or keywords..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full min-h-[44px] bg-neutral-900 border border-neutral-750 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-red-500"
          />
        </div>

        {/* Pathway Segmented Tabs (wrapped so nothing clips horizontally) */}
        <div className="flex flex-wrap items-center gap-1 bg-black p-1 rounded-xl border border-neutral-800">
          {(['ALL', 'Foundation', 'Development', 'Youth Performance'] as const).map((pw) => (
            <button
              key={pw}
              type="button"
              onClick={() => onPathwayChange(pw)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                selectedPathway === pw
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {pw === 'ALL' ? 'All Skill Levels' : pw}
            </button>
          ))}
        </div>
      </div>

      {/* Secondary Filter Row: Age Group, Duration, View Mode, and Quick Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900/60 border border-neutral-800 p-2.5 rounded-xl text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Age Group Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono-data text-neutral-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-red-500" />
              <span>Age Group:</span>
            </span>
            <select
              aria-label="Filter drills by age group"
              value={selectedAgeGroup}
              onChange={(e) => onAgeGroupChange(e.target.value as AgeGroup | 'ALL')}
              className="min-h-[36px] bg-black border border-neutral-750 text-white text-xs rounded-lg px-2.5 py-1 focus:outline-none focus:border-red-500 cursor-pointer font-medium"
            >
              <option value="ALL">All Age Groups (PEN to Inters)</option>
              {ALL_AGE_GROUPS.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          {/* Duration Selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono-data text-neutral-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-red-500" />
              <span>Duration:</span>
            </span>
            <div className="flex items-center bg-black p-0.5 rounded-lg border border-neutral-800">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'short', label: '≤ 10m' },
                  { id: 'standard', label: '11–15m' },
                  { id: 'extended', label: '16m+' },
                ] as const
              ).map((dur) => (
                <button
                  key={dur.id}
                  type="button"
                  onClick={() => onDurationChange(dur.id)}
                  className={`min-h-[32px] px-2.5 py-0.5 text-[11px] font-medium rounded transition-colors ${
                    selectedDuration === dur.id
                      ? 'bg-neutral-800 text-white font-bold'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {dur.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* View Mode Toggle, Active Status & Reset */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Drill library layout mode"
            className="flex items-center bg-black p-0.5 rounded-xl border border-neutral-800"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grouped')}
              className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'grouped'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Grouped</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <span className="text-[11px] font-mono-data text-neutral-400">
            Showing <strong className="text-white">{filteredDrillsCount}</strong> of {totalDrillsCount} drills
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[36px] px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-950/70 border border-red-800/60 rounded-lg flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Tier 1: Technical Focus Group Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 pb-1 text-xs">
        <span className="text-[10px] font-mono-data text-red-500 font-bold uppercase tracking-wider shrink-0 flex items-center gap-1 mr-1">
          <Layers className="w-3.5 h-3.5 text-red-500" />
          <span>Focus Group:</span>
        </span>
        <button
          type="button"
          onClick={() => onFocusGroupChange('ALL')}
          className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
            selectedFocusGroup === 'ALL'
              ? 'bg-red-600 text-white shadow-md'
              : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
          }`}
        >
          <span>All Focus Groups</span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono-data ${
              selectedFocusGroup === 'ALL' ? 'bg-red-800 text-white' : 'bg-neutral-800 text-neutral-400'
            }`}
          >
            {baseFilteredDrills.length}
          </span>
        </button>

        {TECHNICAL_FOCUS_GROUPS.map((group) => {
          const isSelected = selectedFocusGroup === group.id;
          const count = focusGroupCounts.get(group.id) || 0;

          return (
            <button
              key={group.id}
              type="button"
              onClick={() => onFocusGroupChange(group.id)}
              className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                isSelected
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-neutral-900 text-neutral-300 hover:text-white border border-neutral-800'
              }`}
            >
              <span>{group.shortLabel}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono-data ${
                  isSelected ? 'bg-red-800 text-white' : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tier 2: Contextual Sub-Genre Chips when a Focus Group is selected */}
      {activeFocusGroupMeta && (
        <div className="flex flex-wrap items-center gap-1.5 pb-1 pl-1 text-xs">
          <span className="text-[10px] font-mono-data text-neutral-400 font-bold uppercase tracking-wider shrink-0 mr-1">
            Sub-Genre:
          </span>
          <button
            type="button"
            onClick={() => onSubGenreChange('ALL')}
            className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
              selectedSubGenre === 'ALL'
                ? 'bg-neutral-800 text-white border border-red-500/70'
                : 'bg-black text-neutral-400 hover:text-white border border-neutral-800'
            }`}
          >
            <span>All {activeFocusGroupMeta.shortLabel}</span>
            <span className="text-[10px] font-mono-data text-neutral-400">
              {focusGroupCounts.get(activeFocusGroupMeta.id) || 0}
            </span>
          </button>

          {activeFocusGroupMeta.subGenres.map((sg) => {
            const isSelected = selectedSubGenre === sg;
            const count = subGenreCounts.get(sg) || 0;
            return (
              <button
                key={sg}
                type="button"
                onClick={() => onSubGenreChange(sg)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 shrink-0 ${
                  isSelected
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-black text-neutral-300 hover:text-white border border-neutral-800'
                }`}
              >
                <span>{sg}</span>
                <span
                  className={`text-[10px] px-1.5 rounded-full font-mono-data ${
                    isSelected ? 'bg-red-800 text-white' : 'bg-neutral-900 text-neutral-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
