export type BodyType = 'light' | 'medium' | 'heavy';

export type CosmeticSlot =
  | 'face'
  | 'hair'
  | 'facial_hair'
  | 'body_paint'
  | 'headwear'
  | 'facewear'
  | 'eyewear'
  | 'upper_body'
  | 'lower_body'
  | 'hands'
  | 'feet'
  | 'upper_back'
  | 'lower_back'
  | 'crossbody'
  | 'nails';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CameraPreset = 'full' | 'portrait' | 'back' | 'hero';

export type LightingPreset = 'arena' | 'monaco' | 'vegas' | 'studio';

export interface ProceduralStyle {
  shape: string;
  primaryColor: string;
  secondaryColor?: string;
  accentColor?: string;
  metalness?: number;
  roughness?: number;
  emissiveColor?: string;
  emissiveIntensity?: number;
}

export interface CosmeticItem {
  id: string;
  name: string;
  slot: CosmeticSlot;
  bodyTypes: BodyType[];
  rarity: Rarity;
  setName?: string | null;
  sponsor?: string | null;
  modelUrl?: string | null;
  iconUrl?: string | null;
  packagePath?: string;
  hidesSlots?: CosmeticSlot[];
  tags?: string[];
  procedural?: ProceduralStyle;
}

export interface CosmeticCatalog {
  schemaVersion: number;
  source: 'demo' | 'extracted' | 'local-folder' | 'scanned';
  generatedAt?: string;
  gameVersion?: string;
  totalArchiveFiles?: number;
  baseBodies?: Partial<Record<BodyType, string>>;
  items: CosmeticItem[];
}

export interface FacePreset {
  id: string;
  name: string;
  skinColor: string;
  undertone: string;
  eyeColor: string;
  browStyle: 'sharp' | 'soft' | 'thick';
}

export interface ContestantLoadout {
  name: string;
  bodyType: BodyType;
  facePresetId: string;
  equipped: Partial<Record<CosmeticSlot, string>>;
}

export interface SavedOutfit {
  id: string;
  createdAt: string;
  loadout: ContestantLoadout;
}

export interface SlotMeta {
  id: CosmeticSlot;
  label: string;
  shortLabel: string;
  group: 'appearance' | 'head' | 'body' | 'accessories';
}

export const SLOT_DEFINITIONS: SlotMeta[] = [
  { id: 'face', label: 'Face Preset', shortLabel: 'Face', group: 'appearance' },
  { id: 'hair', label: 'Hair', shortLabel: 'Hair', group: 'appearance' },
  { id: 'facial_hair', label: 'Facial Hair', shortLabel: 'Facial Hair', group: 'appearance' },
  { id: 'body_paint', label: 'Body Paint', shortLabel: 'Body Paint', group: 'appearance' },
  { id: 'headwear', label: 'Headwear', shortLabel: 'Headwear', group: 'head' },
  { id: 'facewear', label: 'Facewear', shortLabel: 'Facewear', group: 'head' },
  { id: 'eyewear', label: 'Eyewear', shortLabel: 'Eyewear', group: 'head' },
  { id: 'upper_body', label: 'Upper Body', shortLabel: 'Upper Body', group: 'body' },
  { id: 'lower_body', label: 'Lower Body', shortLabel: 'Lower Body', group: 'body' },
  { id: 'hands', label: 'Hands & Gloves', shortLabel: 'Hands', group: 'body' },
  { id: 'feet', label: 'Feet & Boots', shortLabel: 'Feet', group: 'body' },
  { id: 'upper_back', label: 'Upper Back', shortLabel: 'Upper Back', group: 'accessories' },
  { id: 'lower_back', label: 'Lower Back', shortLabel: 'Lower Back', group: 'accessories' },
  { id: 'crossbody', label: 'Crossbody', shortLabel: 'Crossbody', group: 'accessories' },
  { id: 'nails', label: 'Nails', shortLabel: 'Nails', group: 'accessories' },
];

export const FACE_PRESETS: FacePreset[] = [
  { id: 'face-01', name: 'Contestant 01 — Classic', skinColor: '#d9a98b', undertone: '#c48f70', eyeColor: '#3b6ea5', browStyle: 'sharp' },
  { id: 'face-02', name: 'Contestant 02 — Warm', skinColor: '#b77d59', undertone: '#9a6343', eyeColor: '#4c3422', browStyle: 'thick' },
  { id: 'face-03', name: 'Contestant 03 — Deep', skinColor: '#6f4734', undertone: '#573626', eyeColor: '#2a1d15', browStyle: 'sharp' },
  { id: 'face-04', name: 'Contestant 04 — Fair', skinColor: '#ecc5ad', undertone: '#d9ab8f', eyeColor: '#4d7c5b', browStyle: 'soft' },
  { id: 'face-05', name: 'Contestant 05 — Olive', skinColor: '#c99c77', undertone: '#ae815e', eyeColor: '#5c4632', browStyle: 'soft' },
  { id: 'face-06', name: 'Contestant 06 — Synth', skinColor: '#cfd5df', undertone: '#9ba5b5', eyeColor: '#f6c915', browStyle: 'sharp' },
];
