export type AccessoryCategory = 'BACK_CASE' | 'SCREEN_GUARD';

export type CompatibilityStatus =
  | 'VERIFIED_FIT'
  | 'SUPPLIER_CONFIRMED'
  | 'POSSIBLE_FIT'
  | 'NOT_COMPATIBLE'
  | 'INSUFFICIENT_EVIDENCE';

export type MarketRegion = 'INDIA' | 'WORLDWIDE';

export interface PhoneVariant {
  id: string;
  brand: string;
  modelName: string;
  fullName: string;
  releaseYear: string;
  network: string;
  region: string;
  modelNumber: string;
  alternativeNames: string[];
  marketPriority: MarketRegion;
}

export interface PhonePhotoSet {
  frontImageUrl: string | null;
  rearImageUrl: string | null;
  imageSourceUrl: string | null;
  imageSourceTitle: string | null;
  frontCaption: string | null;
  rearCaption: string | null;
  unavailableReason: string | null;
}

export interface PhysicalSpecs {
  heightMm: string;
  widthMm: string;
  thicknessMm: string;
  displaySize: string;
  displayAspectRatio: string;
  bodyShape: string;
  cornerRadius: string;
  cameraLayout: string;
  buttonPositions: string;
  portAndCutoutPositions: string;
  frontGlassAndNotch: string;
}

export interface SourceReference {
  title: string;
  url: string;
  domain: string;
}

export interface BackCaseSubtypeSupport {
  flexibleTpu: string;
  silicone: string;
  rigidHardCase: string;
  notes: string;
}

export interface ScreenGuardSubtypeSupport {
  clearTemperedGlass: string;
  fullCoverageTemperedGlass: string;
  blackBorderTemperedGlass: string;
  privacyGlass: string;
  hydrogelProtector: string;
  notes: string;
}

export interface CompatibleModelResult {
  id: string;
  brand: string;
  modelName: string;
  releaseYear: string;
  networkVariant: string;
  regionMarket: MarketRegion;
  modelNumber: string;
  status: CompatibilityStatus;
  isSameBrand: boolean;
  isRebrandedEquivalent: boolean;
  accessoryCategory: AccessoryCategory;
  compatibleSubtypes: string[];
  backCaseSubtypeSupport?: BackCaseSubtypeSupport;
  screenGuardSubtypeSupport?: ScreenGuardSubtypeSupport;
  compatibilityExplanation: string;
  supportingEvidence: string;
  matchingSpecifications: string[];
  importantDifferences: string[];
  specs: PhysicalSpecs;
  photos: PhonePhotoSet;
  sourceUrls: SourceReference[];
}

export interface CompatibilitySearchResult {
  searchedPhone: {
    variant: PhoneVariant;
    specs: PhysicalSpecs;
    photos: PhonePhotoSet;
    sourceUrls: SourceReference[];
  };
  accessoryCategory: AccessoryCategory;
  compatibleModels: CompatibleModelResult[];
  researchTimestamp: string;
  searchQueriesExecuted: string[];
  searchLimitations: string[];
  allGroundingSources: SourceReference[];
}

export type ResearchStageKey =
  | 'identifying'
  | 'searching_listings'
  | 'finding_models'
  | 'comparing_specs'
  | 'checking_evidence'
  | 'retrieving_photos'
  | 'preparing_results';

export interface ResearchProgressEvent {
  type: 'stage' | 'result' | 'error';
  stage?: ResearchStageKey;
  status?: 'active' | 'completed';
  detail?: string;
  data?: CompatibilitySearchResult;
  error?: {
    code: string;
    message: string;
  };
}

export type ServiceConnectionStatus =
  | 'idle'
  | 'connected'
  | 'degraded'
  | 'error'
  | 'unconfigured';

export interface ApiServiceDiagnostic {
  configured: boolean;
  status: ServiceConnectionStatus;
  httpStatus: number | null;
  lastCheckedAt: string | null;
  sanitizedMessage: string | null;
}

export interface ApiDiagnosticsSnapshot {
  gemini: ApiServiceDiagnostic & {
    activeModel: string | null;
    alternativeModel: string | null;
    availableModels: string[];
    groundingDisabled: boolean;
  };
  serper: ApiServiceDiagnostic;
  optionalGoogleCseConfigured: boolean;
}

