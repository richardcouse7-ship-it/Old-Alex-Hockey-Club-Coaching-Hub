export type Pathway = 'Foundation' | 'Development' | 'Youth Performance';

export type AgeGroup =
  | 'PEN'
  | '1st Class'
  | '2nd Class'
  | '3rd Class'
  | '4th Class'
  | '5th Class'
  | '6th Class'
  | '1st Years'
  | 'Minors'
  | 'Inters';

export interface Coach {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  accentColor: string;
  initials: string;
  isActive: boolean;
}

export interface PitchSector {
  id: string;
  code: 'P1N' | 'P1S' | 'P2N' | 'P2S' | 'Pitch 3';
  name: string;
  description: string;
  pitch: 'Pitch 1' | 'Pitch 2' | 'Pitch 3';
  side: 'North' | 'South' | 'Full';
}

export interface DrillDiagramElement {
  type: 'player' | 'defender' | 'ball' | 'cone' | 'goal' | 'ladder' | 'pass_arrow' | 'run_arrow' | 'label';
  x: number;
  y: number;
  label?: string;
  toX?: number;
  toY?: number;
  color?: string;
}

export type TechnicalFocusGroup =
  | 'ball-mastery'
  | 'passing-receiving'
  | 'attacking-finishing'
  | 'defending-pressing'
  | 'set-pieces'
  | 'goalkeeping'
  | 'small-sided-tactical'
  | 'fun-warmups';

export interface DrillSource {
  organization: string;
  referenceTitle: string;
  url?: string;
  verifiedDate?: string;
}

export interface Drill {
  id: string;
  title: string;
  pathway: Pathway;
  skill: string;
  technicalFocusGroup?: TechnicalFocusGroup;
  subGenre?: string;
  source?: DrillSource;
  durationMinutes: number;
  minPlayers: number;
  maxPlayers: number;
  targetAgeGroups: AgeGroup[];
  setup: string;
  instructions: string;
  coachingPoints: string[];
  equipment: string[];
  diagramElements?: DrillDiagramElement[];
  diagramDescription?: string;
  animationFrames?: DrillAnimationFrame[];
  competencyCategory?: string;
  competencyCheckpoints?: string[];
  leinsterLevel?: 'Foundation (U8-U10)' | 'Development (U12-U14)' | 'Youth Performance (U16-Inters)';
}

export interface DrillAnimationFrame {
  id: string;
  frameNumber: number;
  title: string;
  description?: string;
  durationSeconds?: number;
  elements: DrillDiagramElement[];
}

export interface SessionSlot {
  id: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g. "10:45–12:00"
  startTime: string; // e.g. "10:45"
  endTime: string; // e.g. "12:00"
  pitchSectorId: string;
  ageGroupId: AgeGroup;
  pathway: Pathway;
  assignedCoachIds: string[];
  sessionTitle: string;
  sessionPurpose: string;
  coachNotes: string;
  attachedDrillIds: string[];
  drillIds?: string[];
  keyFocus?: string;
  externalPlanUrl?: string;
  externalPlanTitle?: string;
  runningOrder?: {
    activity: string;
    durationMins: number;
    notes?: string;
  }[];
  equipmentChecklist: {
    item: string;
    checked: boolean;
  }[];
  status: 'Ready' | 'Needs Coach' | 'Needs Plan' | 'Conflict';
  postSessionReflection?: {
    whatWorked: string;
    whatToChangeNextSunday: string;
    priorityForNextWeek: string;
    playersPresent?: number;
    missingKitNotes?: string;
  };
  isAway?: boolean;
  venueName?: string;
  opposition?: string;
  meetTime?: string;
  fixtureId?: string;
  transportNotes?: string;
  source?: 'seed' | 'manual' | 'template' | 'csv_import' | 'google_sheet' | 'cloned' | 'fixture_projection';
  stableKey?: string;
}

export interface ScheduleConflict {
  id: string;
  type:
    | 'COACH_DOUBLE_BOOKED'
    | 'PITCH_OVERBOOKED'
    | 'NO_COACH_ASSIGNED'
    | 'SAME_GROUP_OVERLAP';
  severity: 'high' | 'medium';
  title: string;
  description: string;
  slotIds: string[];
  timeSlot: string;
  affectedCoachId?: string;
  affectedPitchSectorId?: string;
}

export interface SundayPrepChecklist {
  id: string;
  label: string;
  category: 'logistics' | 'equipment' | 'coaches' | 'drills';
  checked: boolean;
}

export interface AppNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  type: 'pitch_change' | 'coach_sub' | 'schedule_update' | 'urgent';
  read: boolean;
  slotId?: string;
  date: string;
}

export interface PathwayRoadmapItem {
  ageGroup: AgeGroup;
  pathway: Pathway;
  seasonOutcome: string;
  technicalFocus: string;
  tacticalFocus: string;
  gameUnderstanding: string;
  personalHabit: string;
  checkpoint: string;
}

export type CoachAvailabilityStatus =
  | 'UNKNOWN'
  | 'AVAILABLE'
  | 'MORNING_ONLY'
  | 'AFTERNOON_ONLY'
  | 'SENIOR_MATCH'
  | 'AWAY';

export interface CoachAvailability {
  id: string;
  coachId: string;
  coachName: string;
  date: string;
  status: CoachAvailabilityStatus;
  preferredAgeGroup?: AgeGroup;
  notes?: string;
  source: 'google_form' | 'direct' | 'whatsapp_link';
  submittedAt: string;
}

export interface MatchFixture {
  id: string;
  date: string;
  pushbackTime: string;
  ageGroupOrTeam: string;
  competition: string; // e.g. 'Leinster League', 'EYHL Division 1', 'Leinster Cup', 'Friendly Blitz'
  opposition: string;
  isHome: boolean;
  venue: string;
  pitchSectorId?: string; // e.g. 'p1n', 'p1s', or 'p1-full'
  leadCoachOrManager: string;
  umpires: string[];
  notes?: string;
  result?: string;
  homeScore?: number;
  awayScore?: number;
  goalscorers?: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Postponed';
  trainingGroup?: AgeGroup;
  rankedTeam?: string;
  round?: string;
  source?: 'seed' | 'manual' | 'template' | 'csv_import' | 'google_sheet' | 'cloned' | 'fixture_projection';
  stableKey?: string;
}

export type WhatsAppTemplateType =
  | 'full_timetable'
  | 'coach_briefing'
  | 'parent_update'
  | 'matchday_squad'
  | 'availability_callout';

export interface SectorGearAllocation {
  id: string;
  sectorId: string;
  sectorCode: string;
  assignedAgeGroup: string;
  ballBagNumber: string;
  bibColor: string;
  conesCount: number;
  miniGoalsCount: number;
  laddersCount: number;
  checkedOutBy: string;
  isReturned: boolean;
  notes?: string;
}

export interface FirstAidIncident {
  id: string;
  date: string;
  time: string;
  ageGroupId: AgeGroup;
  pitchSectorId: string;
  playerName: string;
  incidentType:
    | 'Sprain / Twist'
    | 'Stick Strike'
    | 'Ball Contact'
    | 'Cut / Abrasion'
    | 'Head Knock (HIA Precaution)'
    | 'Other';
  treatment: string;
  parentNotified: boolean;
  loggedByCoach: string;
}

export interface SundayMasterTemplate {
  id: string;
  name: string;
  description: string;
  badge: string;
  pitchCoverage: string;
  focusSummary: string;
  isCustom?: boolean;
  slots: Omit<SessionSlot, 'id' | 'date'>[];
}

export interface ClubWhatsAppGroup {
  id: string;
  name: string;
  category: 'coaches' | 'parents' | 'fixtures' | 'safety' | 'general';
  ageGroupId?: AgeGroup;
  inviteLink?: string; // e.g. https://chat.whatsapp.com/...
  leadContactPhone?: string;
  leadContactName?: string;
  notes?: string;
}

export interface Player {
  id: string;
  name: string;
  ageGroupId: AgeGroup;
  parentName: string;
  parentPhone: string;
  medicalNotes?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  membershipStatus?: 'Active' | 'Trial' | 'Pending' | 'Unpaid';
  isActive: boolean;
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  ageGroupId: AgeGroup;
  playerId: string;
  status: 'present' | 'absent' | 'injured' | 'late';
  gearChecked: boolean; // mouthguard + shinguards confirmed
  notes?: string;
}

export interface BlitzTeam {
  id: string;
  name: string;
  color: string; // e.g. '#dc2626'
  coachName?: string;
}

export interface BlitzMatch {
  id: string;
  roundNumber: number;
  pitchSectorId: string; // 'sector-a', 'sector-b', etc.
  pitchSectorLabel: string; // 'Sector A (SW)', 'Sector B (NW)', etc.
  scheduledTime: string; // '10:00'
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  status: 'Scheduled' | 'Playing' | 'Completed';
}

export interface BlitzTournament {
  id: string;
  title: string;
  date: string;
  ageGroup: string; // e.g. '1st Class', 'Super 7s'
  matchDurationMinutes: number;
  breakDurationMinutes: number;
  startTime: string; // '09:30'
  teams: BlitzTeam[];
  matches: BlitzMatch[];
  isCompleted: boolean;
  notes?: string;
}

export interface BlitzStanding {
  teamId: string;
  teamName: string;
  teamColor: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}
export interface GoogleAuthStatus {
  isSignedIn: boolean;
  accessToken: string | null;
  expiresAt: number | null;
  userEmail: string | null;
  userName: string | null;
  userPicture: string | null;
}

export interface GoogleDriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
  webViewLink?: string;
}

export interface EapContact {
  id: string;
  label: string;
  roleBadge: string;
  description: string;
  phone: string;
  isPublicEmergency?: boolean;
  isVerified: boolean;
  verifiedAt?: string;
}

export interface EapConfig {
  contacts: EapContact[];
  aedLocation: string;
  aedAccessNotes: string;
  aedVerified: boolean;
  aedVerifiedAt?: string;
}

export interface MissingKitReport {
  id: string;
  date: string;
  ageGroupId: AgeGroup;
  sectorCode?: string;
  description: string;
  reportedBy?: string;
  resolved: boolean;
  createdAt?: string;
}

export interface KitInventoryState {
  icePacks: number;
  icePackLowThreshold: number;
  missingKitReports: MissingKitReport[];
}

export type CurriculumPhaseKey = 'phase1' | 'phase2' | 'phase3' | 'phase4';
export type CurriculumPhaseStatus = 'not_started' | 'in_progress' | 'signed_off';

export interface CurriculumGroupProgress {
  ageGroup: AgeGroup;
  phases: Record<CurriculumPhaseKey, CurriculumPhaseStatus>;
  signedOffBy?: string;
  signedOffDate?: string;
  evidenceNotes?: string;
}

export interface UnifiedAlert {
  id: string;
  source: 'conflict' | 'kit' | 'eap' | 'notification';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionTab?: string;
  notificationId?: string;
}

export interface HubBackupData {
  version: string;
  exportedAt: string;
  director: string;
  slots: SessionSlot[];
  drills: Drill[];
  coaches: Coach[];
  availability: CoachAvailability[];
  sectorGear: SectorGearAllocation[];
  firstAid: FirstAidIncident[];
  fixtures: MatchFixture[];
  players?: Player[];
  attendance?: Record<string, AttendanceRecord[]>;
  customSundayTemplates?: SundayMasterTemplate[];
  whatsAppGroups?: ClubWhatsAppGroup[];
  checklist?: SundayPrepChecklist[];
  blitzTournaments?: BlitzTournament[];
  eapConfig?: EapConfig;
  kitInventory?: KitInventoryState;
  curriculumProgress?: Record<string, CurriculumGroupProgress>;
}
