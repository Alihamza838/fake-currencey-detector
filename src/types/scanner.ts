export type ScanVerdict = 'IDLE' | 'SCANNING' | 'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT';

export type CameraPermissionStatus = 'GRANTED' | 'DENIED' | 'PENDING' | 'NOT_SUPPORTED';

export interface SecurityMarks {
  fluorescentThread: boolean;
  paperInkReflection: boolean;
  watermarkPresence: boolean;
  microprinting: boolean;
  colorShiftInk: boolean;
}

export interface ScanResult {
  verdict: ScanVerdict;
  confidence: number;
  currency: string;
  denomination: number;
  securityMarks: SecurityMarks;
  timestamp: number;
  rawLuminance?: number;
  colorDominance?: string;
  greenWhiteRatio?: number;
}

export interface AppState {
  permission: CameraPermissionStatus;
  isTorchOn: boolean;
  isUVSimulationActive: boolean;
  activeResult: ScanResult | null;
  history: ScanResult[];
}
