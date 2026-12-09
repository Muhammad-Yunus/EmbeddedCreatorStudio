export type McuId = 'esp32-s3' | 'esp32-c6' | 'esp32';

export type BuildBackendId = 'gpp-sdk' | 'platformio-cli' | 'espidf-cmake';

export interface BackendInfo {
  id: BuildBackendId;
  label: string;
  description: string;
  available: boolean;
  version?: string;
  binaryPath?: string;
}

export interface FirmwareImageSegment {
  name: string;
  offset: number;
  sizeBytes: number;
  base64: string;
}

export interface BuildResponse {
  success: boolean;
  backend: BuildBackendId;
  durationMs: number;
  logs: string[];
  diagnostics: {
    file: string;
    line: number;
    column: number;
    severity: 'error' | 'warning' | 'note';
    message: string;
  }[];
  metrics?: {
    textBytes: number;
    dataBytes: number;
    bssBytes: number;
    flashUsedBytes: number;
    sramUsedBytes: number;
    compiledFiles: number;
  };
  firmwareImages?: FirmwareImageSegment[];
}

export type SignalDomain = 'digital' | 'analog' | 'comms' | 'interrupt' | 'offchip';

export type ComponentCategory =
  | 'analog'
  | 'digital'
  | 'clock_comms'
  | 'dsp'
  | 'logic'
  | 'pins_offchip';

export type PinSide = 'left' | 'bottom' | 'right' | 'top';

export interface McuPinDef {
  packagePin: number;
  name: string;
  gpio?: number;
  side: PinSide;
  capabilities: {
    adc?: 'ADC1' | 'ADC2';
    touch?: boolean;
    dac?: boolean;
    usbJtag?: boolean;
    strapping?: boolean;
    inputOnly?: boolean;
    flashPsramConflict?: boolean;
    rtcWake?: boolean;
    power?: boolean;
  };
  notes?: string;
}

export interface McuTarget {
  id: McuId;
  label: string;
  shortLabel: string;
  packageType: string;
  pinCount: number;
  pioBoard: string;
  pioPlatform: string;
  idfTarget: string;
  flashBytes: number;
  sramBytes: number;
  cpuFreqMhz: number;
  pins: McuPinDef[];
}

export interface PortDef {
  id: string;
  label: string;
  side: 'left' | 'right' | 'top' | 'bottom';
  direction: 'in' | 'out' | 'bidir';
  domain: SignalDomain;
  dx: number;
  dy: number;
}

export interface ParamDef {
  key: string;
  label: string;
  type: 'number' | 'text' | 'select' | 'boolean';
  options?: string[];
  unit?: string;
  min?: number;
  max?: number;
  defaultValue: string | number | boolean;
}

export interface ComponentCatalogItem {
  type: string;
  title: string;
  defaultInstancePrefix: string;
  category: ComponentCategory;
  headerColor: string;
  headerTextColor: string;
  description: string;
  espIdfDriver: string;
  width: number;
  height: number;
  shape:
    | 'block'
    | 'gate_and'
    | 'gate_or'
    | 'gate_xor'
    | 'gate_not'
    | 'gate_nand'
    | 'gate_nor'
    | 'gate_xnor'
    | 'gate_buf'
    | 'gate_schmitt'
    | 'dff'
    | 'sr_latch'
    | 'mux'
    | 'demux'
    | 'pin'
    | 'isr'
    | 'vref'
    | 'vss'
    | 'vcc'
    | 'resistor'
    | 'capacitor'
    | 'inductor'
    | 'diode'
    | 'potentiometer'
    | 'crystal'
    | 'clock'
    | 'thermistor'
    | 'offchip_tag';
  ports: PortDef[];
  params: ParamDef[];
  flashEstimate: number;
  sramEstimate: number;
}

export interface SchematicComponent {
  id: string;
  type: string;
  instanceName: string;
  x: number;
  y: number;
  params: Record<string, string | number | boolean>;
  gpio?: number;
  pinMap?: Record<string, number>;
  signalAlias?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface SchematicWire {
  id: string;
  fromCompId: string;
  fromPortId: string;
  toCompId: string;
  toPortId: string;
  domain: SignalDomain;
  waypoints?: Point[];
  dashed?: boolean;
}

export interface ExampleTemplate {
  id: string;
  name: string;
  subtitle: string;
  projectName: string;
  targetMcu: McuId;
  components: SchematicComponent[];
  wires: SchematicWire[];
}

export interface DrcProblem {
  id: string;
  severity: 'error' | 'warning' | 'info';
  componentId?: string;
  instanceName?: string;
  gpio?: number;
  message: string;
  suggestion: string;
}

export interface GeneratedFile {
  path: string;
  language: 'cpp' | 'c' | 'ini' | 'h' | 'cmake';
  content: string;
}

export type CanvasMode = 'select' | 'wire' | 'probe';
export type ViewTab = 'design' | 'pin_planner' | 'code';
export type BottomTab = 'output' | 'terminal' | 'problems' | 'telemetry';
export type LeftDockPanel = 'catalog' | 'explorer' | 'examples' | 'dsp_logic' | 'settings' | null;

export interface SimSignalState {
  value: number;
  domain: SignalDomain;
  label: string;
}

export interface TelemetrySample {
  t: number;
  adcVoltage: number;
  pwmDuty: number;
  filteredVoltage: number;
  statusByte: number;
  dacOut: number;
}
