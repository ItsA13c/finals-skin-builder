import type {
  BodyType,
  ContestantLoadout,
  CosmeticCatalog,
  CosmeticItem,
  CosmeticSlot,
  SavedOutfit,
} from '../types';
import { FACE_PRESETS, SLOT_DEFINITIONS } from '../types';

const STORAGE_KEY = 'finals_skin_builder_saved_outfits_v1';
const CODE_PREFIX = 'FINALS1:';

export function encodeLoadoutCode(loadout: ContestantLoadout): string {
  const payload = {
    n: loadout.name,
    b: loadout.bodyType,
    f: loadout.facePresetId,
    e: loadout.equipped,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return CODE_PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeLoadoutCode(raw: string): ContestantLoadout | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith(CODE_PREFIX)) return null;
  try {
    const b64 = trimmed.slice(CODE_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      n?: string;
      b?: BodyType;
      f?: string;
      e?: Partial<Record<CosmeticSlot, string>>;
    };
    const bodyType: BodyType =
      parsed.b === 'light' || parsed.b === 'heavy' ? parsed.b : 'medium';
    return {
      name: typeof parsed.n === 'string' && parsed.n.trim() ? parsed.n.trim() : 'Imported Build',
      bodyType,
      facePresetId: typeof parsed.f === 'string' ? parsed.f : FACE_PRESETS[0].id,
      equipped: parsed.e && typeof parsed.e === 'object' ? parsed.e : {},
    };
  } catch {
    return null;
  }
}

export function loadSavedOutfits(): SavedOutfit[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedOutfit[]) : [];
  } catch {
    return [];
  }
}

export function persistSavedOutfits(outfits: SavedOutfit[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(outfits));
  } catch {
    // Ignore storage quota errors
  }
}

export function randomizeLoadout(
  catalog: CosmeticCatalog,
  currentBodyType: BodyType
): ContestantLoadout {
  const equipped: Partial<Record<CosmeticSlot, string>> = {};
  const bySlot = new Map<CosmeticSlot, CosmeticItem[]>();

  for (const item of catalog.items) {
    if (!item.bodyTypes.includes(currentBodyType)) continue;
    const list = bySlot.get(item.slot) ?? [];
    list.push(item);
    bySlot.set(item.slot, list);
  }

  const requiredSlots = new Set<CosmeticSlot>(['upper_body', 'lower_body', 'feet', 'hair']);

  for (const slotDef of SLOT_DEFINITIONS) {
    if (slotDef.id === 'face') continue;
    const pool = bySlot.get(slotDef.id);
    if (!pool || pool.length === 0) continue;

    if (requiredSlots.has(slotDef.id) || Math.random() > 0.45) {
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      equipped[slotDef.id] = chosen.id;
    }
  }

  const randomFace = FACE_PRESETS[Math.floor(Math.random() * FACE_PRESETS.length)];
  const codeNames = ['Arena', 'Cashout', 'Vault', 'Seoul', 'Monaco', 'Kyoto', 'Vegas', 'Apex'];
  const roles = ['Striker', 'Phantom', 'Breaker', 'Runner', 'Vanguard', 'Spec'];
  const name = `${codeNames[Math.floor(Math.random() * codeNames.length)]} ${roles[Math.floor(Math.random() * roles.length)]}`;

  return {
    name,
    bodyType: currentBodyType,
    facePresetId: randomFace.id,
    equipped,
  };
}

export async function loadCatalogFromFiles(files: FileList): Promise<CosmeticCatalog | null> {
  const fileArray = Array.from(files);
  const blobUrls = new Map<string, string>();
  let catalogFile: File | null = null;

  for (const f of fileArray) {
    const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/').toLowerCase();
    if (rel.endsWith('catalog.json')) {
      catalogFile = f;
    }
    if (rel.endsWith('.glb') || rel.endsWith('.gltf') || rel.endsWith('.png') || rel.endsWith('.webp')) {
      const url = URL.createObjectURL(f);
      blobUrls.set(rel, url);
      blobUrls.set(f.name.toLowerCase(), url);
    }
  }

  // Case 1: Full extracted folder with catalog.json
  if (catalogFile) {
    const text = await catalogFile.text();
    const parsed = JSON.parse(text) as CosmeticCatalog;
    parsed.source = 'local-folder';

    const resolveBlob = (assetUrl?: string | null): string | null | undefined => {
      if (!assetUrl) return assetUrl;
      const cleaned = assetUrl.replace(/^\/?extracted\//i, '').toLowerCase();
      for (const [key, blob] of blobUrls.entries()) {
        if (key.endsWith(cleaned) || key === cleaned.split('/').pop()) {
          return blob;
        }
      }
      return assetUrl;
    };

    if (parsed.baseBodies) {
      (['light', 'medium', 'heavy'] as BodyType[]).forEach((bt) => {
        const mapped = resolveBlob(parsed.baseBodies?.[bt]);
        if (mapped) parsed.baseBodies![bt] = mapped;
      });
    }

    parsed.items = parsed.items.map((item) => ({
      ...item,
      modelUrl: resolveBlob(item.modelUrl),
      iconUrl: resolveBlob(item.iconUrl),
    }));

    return parsed;
  }

  // Case 2: Raw folder of .glb/.gltf files without catalog.json
  const glbFiles = fileArray.filter((f) => /\.(glb|gltf)$/i.test(f.name));
  if (glbFiles.length === 0) return null;

  const items: CosmeticItem[] = glbFiles.map((f, idx) => {
    const baseName = f.name.replace(/\.(glb|gltf)$/i, '');
    const lower = (f.webkitRelativePath || f.name).toLowerCase();
    const slot = inferSlotFromFilename(lower);
    return {
      id: `local-${idx}-${baseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: baseName.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      slot,
      bodyTypes: ['light', 'medium', 'heavy'],
      rarity: 'rare',
      modelUrl: blobUrls.get(f.name.toLowerCase()) ?? URL.createObjectURL(f),
      packagePath: f.webkitRelativePath || f.name,
      tags: [slot, 'local'],
    };
  });

  return {
    schemaVersion: 1,
    source: 'local-folder',
    gameVersion: 'Local GLB Import',
    items,
  };
}

function inferSlotFromFilename(lower: string): CosmeticSlot {
  if (/(hat|helmet|cap|beanie|hood|crown|headwear)/.test(lower)) return 'headwear';
  if (/(mask|bandana|respirator|facewear)/.test(lower)) return 'facewear';
  if (/(glass|goggle|visor|shade|eyewear)/.test(lower)) return 'eyewear';
  if (/(beard|mustache|facial)/.test(lower)) return 'facial_hair';
  if (/(hair|mohawk|ponytail|afro)/.test(lower)) return 'hair';
  if (/(glove|hand|gauntlet|wrist)/.test(lower)) return 'hands';
  if (/(boot|shoe|sneaker|feet|foot)/.test(lower)) return 'feet';
  if (/(pant|trouser|short|skirt|lower_body|lowerbody|leg)/.test(lower)) return 'lower_body';
  if (/(wing|backpack|cape|upper_back|upperback)/.test(lower)) return 'upper_back';
  if (/(tail|hippack|lower_back|lowerback|pouch)/.test(lower)) return 'lower_back';
  if (/(sling|crossbody|bandolier)/.test(lower)) return 'crossbody';
  if (/(nail)/.test(lower)) return 'nails';
  return 'upper_body';
}
