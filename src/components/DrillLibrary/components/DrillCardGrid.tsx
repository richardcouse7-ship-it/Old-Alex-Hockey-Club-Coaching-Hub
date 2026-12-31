import React, { useMemo } from 'react';
import {
  Clock,
  Users,
  Play,
  Edit2,
  ChevronRight,
  BookOpen,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import { Drill, TechnicalFocusGroup } from '../../../types';
import { TacticalDiagram } from '../../TacticalBoard/TacticalDiagram';
import { TECHNICAL_FOCUS_GROUPS, inferDrillTaxonomy } from '../constants';
import { DrillLibraryViewMode } from './DrillFilterBar';

export interface DrillCardGridProps {
  drills: Drill[];
  viewMode?: DrillLibraryViewMode;
  onSelectDrill: (drill: Drill) => void;
  onAnimateDrill: (drill: Drill) => void;
  onEditDiagram: (drill: Drill) => void;
}

export const DrillCardGrid: React.FC<DrillCardGridProps> = ({
  drills,
  viewMode = 'grid',
  onSelectDrill,
  onAnimateDrill,
  onEditDiagram,
}) => {
  const groupedSections = useMemo(() => {
    if (viewMode !== 'grouped') return [];

    const buckets = new Map<TechnicalFocusGroup, Drill[]>();
    for (const drill of drills) {
      const groupId = drill.technicalFocusGroup || inferDrillTaxonomy(drill).technicalFocusGroup;
      const list = buckets.get(groupId) || [];
      list.push(drill);
      buckets.set(groupId, list);
    }

    return TECHNICAL_FOCUS_GROUPS.map((meta) => ({
      meta,
      drills: buckets.get(meta.id) || [],
    })).filter((section) => section.drills.length > 0);
  }, [drills, viewMode]);

  if (drills.length === 0) {
    return (
      <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-12 text-center">
        <BookOpen className="w-10 h-10 text-neutral-600 mx-auto mb-3" />
        <h3 className="text-base font-bold text-white mb-1">No drills match your filter criteria</h3>
        <p className="text-xs text-neutral-400 max-w-md mx-auto">
          Try resetting your search query, selecting &quot;All Skill Levels&quot;, or broadening the Technical Focus Group filter.
        </p>
      </div>
    );
  }

  const renderCard = (drill: Drill) => {
    const subGenre = drill.subGenre || inferDrillTaxonomy(drill).subGenre;

    return (
      <div
        key={drill.id}
        role="button"
        tabIndex={0}
        className="group bg-neutral-950 border border-neutral-800 hover:border-red-500 rounded-2xl p-5 flex flex-col justify-between transition-all hover:shadow-lg cursor-pointer active:scale-95 select-none"
        onClick={() => onSelectDrill(drill)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectDrill(drill);
          }
        }}
      >
        <div>
          {/* Badges */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                drill.pathway === 'Foundation'
                  ? 'bg-neutral-900 text-emerald-300 border border-emerald-800'
                  : drill.pathway === 'Development'
                  ? 'bg-neutral-900 text-white border border-neutral-700'
                  : 'bg-red-600/20 text-red-300 border border-red-500/50'
              }`}
            >
              {drill.pathway}
            </span>

            <div className="flex items-center gap-3 text-[11px] font-mono-data text-neutral-300">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-red-500" />
                {drill.durationMinutes}m
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-neutral-400" />
                {drill.minPlayers}–{drill.maxPlayers}
              </span>
            </div>
          </div>

          {/* Title & Sub-Genre */}
          <h3 className="text-base font-bold text-white group-hover:text-red-400 transition-colors">
            {drill.title}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-red-400 font-semibold">
              {subGenre}
            </span>
            {drill.competencyCategory && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-950/80 text-red-300 border border-red-800/80">
                {drill.competencyCategory}
              </span>
            )}
            {drill.leinsterLevel && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-neutral-900 text-sky-300 border border-sky-900/60">
                {drill.leinsterLevel}
              </span>
            )}
            {drill.source && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-300 font-medium inline-flex items-center gap-1"
                title={`Verified Source: ${drill.source.organization} — ${drill.source.referenceTitle}`}
              >
                <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                <span className="truncate max-w-[140px]">{drill.source.organization}</span>
              </span>
            )}
          </div>

          {/* Pitch Diagram */}
          {drill.diagramElements && (
            <div className="mt-3 relative group/diag">
              <TacticalDiagram
                elements={drill.diagramElements}
                height={160}
                title={`${drill.title}`}
              />
            </div>
          )}

          {/* Short setup */}
          <p className="text-xs text-neutral-300 mt-3 line-clamp-2 leading-relaxed">
            {drill.setup}
          </p>

          {/* Mastery Checkpoint Preview */}
          {drill.competencyCheckpoints && drill.competencyCheckpoints.length > 0 && (
            <div className="mt-2.5 text-[11px] text-emerald-300 bg-emerald-950/30 border border-emerald-900/40 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              <span className="text-emerald-400 font-bold shrink-0">✓ Checkpoint:</span>
              <span className="truncate text-neutral-300">{drill.competencyCheckpoints[0]}</span>
            </div>
          )}
        </div>

        {/* Card footer */}
        <div className="mt-4 pt-3 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAnimateDrill(drill);
              }}
              className="text-neutral-400 hover:text-white font-medium flex items-center gap-1 text-[11px]"
            >
              <Play className="w-3 h-3 fill-current text-red-500" />
              <span>Animate</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditDiagram(drill);
              }}
              className="text-neutral-400 hover:text-white font-medium flex items-center gap-1 text-[11px]"
            >
              <Edit2 className="w-3 h-3 text-neutral-400" />
              <span>Edit</span>
            </button>
          </div>
          <span className="text-red-400 hover:text-red-300 font-bold group-hover:underline flex items-center gap-1">
            View Details <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    );
  };

  if (viewMode === 'grouped') {
    return (
      <div className="space-y-8">
        {groupedSections.map(({ meta, drills: sectionDrills }) => (
          <section key={meta.id} className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-black border border-neutral-800 px-4 py-3 rounded-2xl">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-red-500" />
                  <h2 className="text-base font-bold text-white tracking-tight">{meta.label}</h2>
                  <span className="text-[11px] font-mono-data px-2 py-0.5 rounded-full bg-neutral-900 border border-neutral-800 text-neutral-300">
                    {sectionDrills.length} {sectionDrills.length === 1 ? 'drill' : 'drills'}
                  </span>
                </div>
                <p className="text-xs text-neutral-400 mt-0.5">{meta.description}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {meta.subGenres.map((sg) => {
                  const hasDrill = sectionDrills.some(
                    (d) => (d.subGenre || inferDrillTaxonomy(d).subGenre) === sg
                  );
                  if (!hasDrill) return null;
                  return (
                    <span
                      key={sg}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-300"
                    >
                      {sg}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {sectionDrills.map(renderCard)}
            </div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      {drills.map(renderCard)}
    </div>
  );
};
