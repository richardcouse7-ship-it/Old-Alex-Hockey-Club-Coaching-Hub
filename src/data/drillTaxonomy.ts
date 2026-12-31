import { Drill, TechnicalFocusGroup } from '../types';

export interface TechnicalFocusGroupMeta {
  id: TechnicalFocusGroup;
  label: string;
  shortLabel: string;
  description: string;
  subGenres: readonly string[];
}

export const TECHNICAL_FOCUS_GROUPS: readonly TechnicalFocusGroupMeta[] = [
  {
    id: 'ball-mastery',
    label: 'Ball Mastery & Elimination',
    shortLabel: 'Ball Mastery',
    description: 'Close ball control, Indian dribbling, 3D lifts, V-drags, and body shielding.',
    subGenres: [
      'Ball Carrying & Agility',
      'Indian Dribble & Stick Speed',
      '3D Skills & Lifts',
      '1v1 Elimination & V-Drags',
      'Shielding & Ball Protection',
    ],
  },
  {
    id: 'passing-receiving',
    label: 'Passing, Receiving & Distribution',
    shortLabel: 'Passing & Receiving',
    description: 'Push/slap passing, cushioned first touch, overlaps, aerials, and backline outletting.',
    subGenres: [
      'Push & Slap Passing',
      'First Touch & Reception',
      'Give-and-Go & Overlaps',
      'Aerials & Overheads',
      'Backline Outleting & Switching',
    ],
  },
  {
    id: 'attacking-finishing',
    label: 'Attacking Principles & Finishing',
    shortLabel: 'Attacking & Finishing',
    description: '2v1/3v2 overloads, circle entry cutbacks, striking, deflections, and 8-second shootouts.',
    subGenres: [
      '2v1 & 3v2 Overloads',
      'Circle Entry & Cutbacks',
      'Striking & Reverse-Stick',
      'Deflections & Rebounds',
      '8-Second Shootouts',
    ],
  },
  {
    id: 'defending-pressing',
    label: 'Defending & Pressing',
    shortLabel: 'Defending & Pressing',
    description: '1v1 jab/block tackling, sideline channeling, man-to-man handovers, and zonal presses.',
    subGenres: [
      '1v1 Tackling & Jab/Block',
      'Sideline Channeling & 2v2',
      'Man-to-Man & Handovers',
      'Zonal & Counter-Pressing',
    ],
  },
  {
    id: 'set-pieces',
    label: 'Set Pieces',
    shortLabel: 'Set Pieces',
    description: 'Attacking and defensive penalty corners, drag flicking, and 23m / free-hit restarts.',
    subGenres: [
      'Attacking Penalty Corners',
      'Drag Flicking',
      'Defensive Penalty Corners',
      '23m Restarts & Free Hits',
    ],
  },
  {
    id: 'goalkeeping',
    label: 'Goalkeeping',
    shortLabel: 'Goalkeeping',
    description: 'Arc footwork, angle narrowing, shot-stopping clearances, rebounds, and 1v1 smothering.',
    subGenres: [
      'Footwork, Set Position & Angles',
      'Shot-Stopping & Clearing',
      'Rebounds & Circle Scrambles',
      '1v1 Shootout Defending',
    ],
  },
  {
    id: 'small-sided-tactical',
    label: 'Small-Sided & Tactical Games',
    shortLabel: 'Games & Tactics',
    description: 'Foundation Fun4s, Super 7s conditioned games, transition waves, and 11v11 systems.',
    subGenres: [
      'Foundation Fun Games (Fun4s)',
      'Conditioned Games (Super 7s)',
      'Transition Waves & Rondos',
      '11v11 Systems & Formations',
    ],
  },
  {
    id: 'fun-warmups',
    label: 'Fun Warm-Up Games',
    shortLabel: 'Warm-Up Games',
    description: 'High-energy stick-and-ball tag, relay, target, and activation games for all ages.',
    subGenres: [
      'Tag & Invasion Games',
      'Relay & Treasure Games',
      'Target & Skittles Games',
      'Passing & Vision Activation',
    ],
  },
] as const;

export const VERIFIED_SOURCE_URLS = {
  HOCKEY_IRELAND: 'https://www.hockey.ie/',
  FIH_ACADEMY: 'https://academy.fih.hockey/',
  FIH_RULES: 'https://www.fih.hockey/',
  ENGLAND_HOCKEY_HUB: 'https://hockeyhub.englandhockey.co.uk/',
  LEINSTER_HOCKEY: 'https://www.leinsterhockey.ie/',
  HOCKEY_AUSTRALIA: 'https://www.hockey.org.au/',
  USA_FIELD_HOCKEY: 'https://www.usafieldhockey.com/',
  KNHB: 'https://www.knhb.nl/',
  DUTCH_DRILLS: 'https://dutch-fieldhockey-drills.com/',
  SCOTTISH_HOCKEY: 'https://www.scottish-hockey.org.uk/',
  FIELD_HOCKEY_CANADA: 'https://fieldhockey.ca/',
  SPORT_SESSION_PLANNER: 'https://www.sportsessionplanner.com/',
  SPORTPLAN_MOVING: 'https://www.sportplan.net/drills/Field-Hockey/Moving-with-the-ball-drills.jsp',
  SPORTPLAN_PASSING: 'https://www.sportplan.net/drills/Field-Hockey/Passing-drills.jsp',
  SPORTPLAN_TACKLING: 'https://www.sportplan.net/drills/Field-Hockey/Tackling-drills.jsp',
  SPORTPLAN_GK: 'https://www.sportplan.net/drills/Field-Hockey/Goal-keeping-drills.jsp',
} as const;

export function getFocusGroupMeta(
  groupId?: TechnicalFocusGroup
): TechnicalFocusGroupMeta | undefined {
  if (!groupId) return undefined;
  return TECHNICAL_FOCUS_GROUPS.find((g) => g.id === groupId);
}

/**
 * Deterministic fallback classifier for legacy custom drills saved in localStorage
 * without explicit technicalFocusGroup / subGenre metadata.
 */
export function inferDrillTaxonomy(
  drill: Pick<Drill, 'title' | 'skill' | 'setup' | 'instructions'>
): { technicalFocusGroup: TechnicalFocusGroup; subGenre: string } {
  const text = `${drill.title} ${drill.skill} ${drill.setup} ${drill.instructions}`.toLowerCase();

  if (/\b(tail catch|foxes & tails|clean the yard|pebble dash|knockout|king of the ring|jailbreak|skittles|warm-up game|warmup game)\b/.test(text)) {
    if (/\b(skittles|target)\b/.test(text)) {
      return { technicalFocusGroup: 'fun-warmups', subGenre: 'Target & Skittles Games' };
    }
    if (/\b(clean the yard|pebble dash|vision|talking)\b/.test(text)) {
      return { technicalFocusGroup: 'fun-warmups', subGenre: 'Passing & Vision Activation' };
    }
    if (/\b(relay|treasure)\b/.test(text)) {
      return { technicalFocusGroup: 'fun-warmups', subGenre: 'Relay & Treasure Games' };
    }
    return { technicalFocusGroup: 'fun-warmups', subGenre: 'Tag & Invasion Games' };
  }

  if (/\b(goalkeeper|goalkeeping|gk|kicker|smother|shot-stopping|arc footwork)\b/.test(text)) {
    if (/\b(rebound|scramble)\b/.test(text)) {
      return { technicalFocusGroup: 'goalkeeping', subGenre: 'Rebounds & Circle Scrambles' };
    }
    if (/\b(shootout|1v1|smother|sliding)\b/.test(text)) {
      return { technicalFocusGroup: 'goalkeeping', subGenre: '1v1 Shootout Defending' };
    }
    if (/\b(footwork|angle|arc|set position)\b/.test(text)) {
      return { technicalFocusGroup: 'goalkeeping', subGenre: 'Footwork, Set Position & Angles' };
    }
    return { technicalFocusGroup: 'goalkeeping', subGenre: 'Shot-Stopping & Clearing' };
  }

  if (/\b(penalty corner|pc|drag flick|injector|stopper|long corner|long-corner|23m restart|free hit|self-pass)\b/.test(text)) {
    if (/\b(drag flick|flicker)\b/.test(text)) {
      return { technicalFocusGroup: 'set-pieces', subGenre: 'Drag Flicking' };
    }
    if (/\b(defensive pc|1st runner|post player|lockdown)\b/.test(text)) {
      return { technicalFocusGroup: 'set-pieces', subGenre: 'Defensive Penalty Corners' };
    }
    if (/\b(long corner|long-corner|23m restart|free hit|self-pass)\b/.test(text)) {
      return { technicalFocusGroup: 'set-pieces', subGenre: '23m Restarts & Free Hits' };
    }
    return { technicalFocusGroup: 'set-pieces', subGenre: 'Attacking Penalty Corners' };
  }

  if (/\b(tackle|tackling|jab|block tackle|channeling|channelling|containment|counterpress|counter-press|zone press|zonal press|man-to-man|handover|defending|defense)\b/.test(text)) {
    if (/\b(counterpress|counter-press|zone press|zonal press|press structure)\b/.test(text)) {
      return { technicalFocusGroup: 'defending-pressing', subGenre: 'Zonal & Counter-Pressing' };
    }
    if (/\b(man-to-man|handover|switch)\b/.test(text)) {
      return { technicalFocusGroup: 'defending-pressing', subGenre: 'Man-to-Man & Handovers' };
    }
    if (/\b(channeling|channelling|2v2|sideline)\b/.test(text)) {
      return { technicalFocusGroup: 'defending-pressing', subGenre: 'Sideline Channeling & 2v2' };
    }
    return { technicalFocusGroup: 'defending-pressing', subGenre: '1v1 Tackling & Jab/Block' };
  }

  if (/\b(fun4s|super 7s|11v11|3-5-2|rondo|transition wave|fast-break|conditioned game|small-sided)\b/.test(text)) {
    if (/\b(fun4s|dual-gate)\b/.test(text)) {
      return { technicalFocusGroup: 'small-sided-tactical', subGenre: 'Foundation Fun Games (Fun4s)' };
    }
    if (/\b(super 7s|conditioned)\b/.test(text)) {
      return { technicalFocusGroup: 'small-sided-tactical', subGenre: 'Conditioned Games (Super 7s)' };
    }
    if (/\b(11v11|3-5-2|system of play|flying fullbacks)\b/.test(text)) {
      return { technicalFocusGroup: 'small-sided-tactical', subGenre: '11v11 Systems & Formations' };
    }
    return { technicalFocusGroup: 'small-sided-tactical', subGenre: 'Transition Waves & Rondos' };
  }

  if (/\b(2v1|3v2|overload|circle entry|cutback|tomahawk|reverse-stick|upright reverse|deflection|shootout|shooting|finishing|circle penetration)\b/.test(text)) {
    if (/\b(shootout|8-second)\b/.test(text)) {
      return { technicalFocusGroup: 'attacking-finishing', subGenre: '8-Second Shootouts' };
    }
    if (/\b(deflection|far post)\b/.test(text)) {
      return { technicalFocusGroup: 'attacking-finishing', subGenre: 'Deflections & Rebounds' };
    }
    if (/\b(tomahawk|reverse-stick|upright reverse|striking)\b/.test(text)) {
      return { technicalFocusGroup: 'attacking-finishing', subGenre: 'Striking & Reverse-Stick' };
    }
    if (/\b(2v1|3v2|overload)\b/.test(text)) {
      return { technicalFocusGroup: 'attacking-finishing', subGenre: '2v1 & 3v2 Overloads' };
    }
    return { technicalFocusGroup: 'attacking-finishing', subGenre: 'Circle Entry & Cutbacks' };
  }

  if (/\b(pass|passing|slap|receiving|reception|first touch|first-touch|overlap|aerial|overhead|outlet|outletting|16m|backline switch)\b/.test(text)) {
    if (/\b(aerial|overhead)\b/.test(text)) {
      return { technicalFocusGroup: 'passing-receiving', subGenre: 'Aerials & Overheads' };
    }
    if (/\b(outlet|outletting|16m|backline|2-3-2-3|thirds)\b/.test(text)) {
      return { technicalFocusGroup: 'passing-receiving', subGenre: 'Backline Outleting & Switching' };
    }
    if (/\b(overlap|give-and-go|y passing)\b/.test(text)) {
      return { technicalFocusGroup: 'passing-receiving', subGenre: 'Give-and-Go & Overlaps' };
    }
    if (/\b(first touch|first-touch|receiving|reception)\b/.test(text)) {
      return { technicalFocusGroup: 'passing-receiving', subGenre: 'First Touch & Reception' };
    }
    return { technicalFocusGroup: 'passing-receiving', subGenre: 'Push & Slap Passing' };
  }

  if (/\b(indian dribble|stick speed|slalom)\b/.test(text)) {
    return { technicalFocusGroup: 'ball-mastery', subGenre: 'Indian Dribble & Stick Speed' };
  }
  if (/\b(3d|lift|jink|aerial pop)\b/.test(text)) {
    return { technicalFocusGroup: 'ball-mastery', subGenre: '3D Skills & Lifts' };
  }
  if (/\b(v-drag|elimination)\b/.test(text)) {
    return { technicalFocusGroup: 'ball-mastery', subGenre: '1v1 Elimination & V-Drags' };
  }
  if (/\b(shield|shielding|treasure)\b/.test(text)) {
    return { technicalFocusGroup: 'ball-mastery', subGenre: 'Shielding & Ball Protection' };
  }
  return { technicalFocusGroup: 'ball-mastery', subGenre: 'Ball Carrying & Agility' };
}
