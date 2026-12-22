import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Copy,
  Dices,
  FolderInput,
  Maximize2,
  Minimize2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_LOADOUT, DEMO_CATALOG } from './data/demoCatalog';
import { Viewport3D } from './components/Viewport3D';
import { AssetImportModal } from './components/AssetImportModal';
import { SavedOutfitsDrawer } from './components/SavedOutfitsDrawer';
import type {
  BodyType,
  ContestantLoadout,
  CosmeticCatalog,
  CosmeticSlot,
  Rarity,
  SavedOutfit,
} from './types';
import { FACE_PRESETS, SLOT_DEFINITIONS } from './types';
import {
  encodeLoadoutCode,
  loadCatalogFromFiles,
  loadSavedOutfits,
  persistSavedOutfits,
  randomizeLoadout,
} from './utils/loadoutCodec';

const BODY_TYPES: { id: BodyType; label: string; height: string }[] = [
  { id: 'light', label: 'Light', height: 'Agile · 150 HP' },
  { id: 'medium', label: 'Medium', height: 'Balanced · 250 HP' },
  { id: 'heavy', label: 'Heavy', height: 'Tank · 350 HP' },
];

const SLOT_GROUPS: { id: 'appearance' | 'head' | 'body' | 'accessories'; label: string }[] = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'head', label: 'Head' },
  { id: 'body', label: 'Apparel' },
  { id: 'accessories', label: 'Gear' },
];

export default function App() {
  const [catalog, setCatalog] = useState<CosmeticCatalog>(DEMO_CATALOG);
  const [loadout, setLoadout] = useState<ContestantLoadout>(DEFAULT_LOADOUT);
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('upper_body');
  const [searchQuery, setSearchQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [sponsorFilter, setSponsorFilter] = useState<string>('all');
  const [showroomMode, setShowroomMode] = useState(false);

  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>(() => loadSavedOutfits());
  const [showImportModal, setShowImportModal] = useState(false);
  const [showLockerDrawer, setShowLockerDrawer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Auto-detect extracted game catalog if the user ran `finals-extract extract`
  useEffect(() => {
    let cancelled = false;
    fetch('/extracted/catalog.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CosmeticCatalog | null) => {
        if (!cancelled && data && Array.isArray(data.items) && data.items.length > 0) {
          setCatalog(data);
          setLoadout({
            name: 'Extracted Contestant',
            bodyType: 'medium',
            facePresetId: FACE_PRESETS[0].id,
            equipped: {},
          });
          notify(`Loaded ${data.items.length} extracted game cosmetics`);
        }
      })
      .catch(() => {
        // No extracted catalog present yet — stay in Preview Rig mode
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const sponsors = useMemo(() => {
    const set = new Set<string>();
    catalog.items.forEach((it) => {
      if (it.sponsor) set.add(it.sponsor);
    });
    return Array.from(set).sort();
  }, [catalog]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.items.filter((item) => {
      if (item.slot !== activeSlot) return false;
      if (!item.bodyTypes.includes(loadout.bodyType)) return false;
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      if (sponsorFilter !== 'all' && item.sponsor !== sponsorFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.sponsor ?? ''} ${item.setName ?? ''} ${(item.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, activeSlot, loadout.bodyType, rarityFilter, sponsorFilter, searchQuery]);

  const activeSlotMeta = SLOT_DEFINITIONS.find((s) => s.id === activeSlot)!;
  const currentSlotEquippedId = loadout.equipped[activeSlot];

  const handleSelectItem = (slot: CosmeticSlot, itemId: string) => {
    setLoadout((prev) => {
      const nextEquipped = { ...prev.equipped };
      if (nextEquipped[slot] === itemId) {
        delete nextEquipped[slot];
      } else {
        nextEquipped[slot] = itemId;
      }
      return { ...prev, equipped: nextEquipped };
    });
  };

  const handleClearSlot = (slot: CosmeticSlot) => {
    setLoadout((prev) => {
      const nextEquipped = { ...prev.equipped };
      delete nextEquipped[slot];
      return { ...prev, equipped: nextEquipped };
    });
  };

  const handleRandomize = () => {
    const next = randomizeLoadout(catalog, loadout.bodyType);
    setLoadout(next);
    notify(`Randomized "${next.name}"`);
  };

  const handleClearAll = () => {
    setLoadout((prev) => ({ ...prev, equipped: {} }));
    notify('Cleared all cosmetic slots');
  };

  const handleCopyCode = async () => {
    const code = encodeLoadoutCode(loadout);
    await navigator.clipboard.writeText(code);
    notify('Copied shareable loadout code to clipboard');
  };

  const handleSaveCurrent = () => {
    const entry: SavedOutfit = {
      id: `outfit-${Date.now()}`,
      createdAt: new Date().toISOString(),
      loadout: {
        ...loadout,
        name: loadout.name.trim() || 'Untitled Build',
        equipped: { ...loadout.equipped },
      },
    };
    const next = [entry, ...savedOutfits];
    setSavedOutfits(next);
    persistSavedOutfits(next);
    notify(`Saved "${entry.loadout.name}" to Locker`);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedOutfits.filter((o) => o.id !== id);
    setSavedOutfits(next);
    persistSavedOutfits(next);
  };

  const handleImportFiles = async (files: FileList) => {
    try {
      const imported = await loadCatalogFromFiles(files);
      if (!imported || imported.items.length === 0) {
        notify('No catalog.json or .glb/.gltf models found in selection');
        return;
      }
      setCatalog(imported);
      const firstItem = imported.items[0];
      setActiveSlot(firstItem.slot);
      setLoadout({
        name: 'Extracted Contestant',
        bodyType: loadout.bodyType,
        facePresetId: loadout.facePresetId,
        equipped: { [firstItem.slot]: firstItem.id },
      });
      notify(`Loaded ${imported.items.length} local 3D asset(s)`);
    } catch (err) {
      console.error(err);
      notify('Failed to parse selected asset files');
    }
  };

  return (
    <div className="app-shell">
      {/* Top Broadcast Header */}
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">TF</div>
          <div className="brand-titles">
            <h1>THE FINALS Showroom</h1>
            <span className="brand-subtitle">3D Contestant Skin Builder</span>
          </div>
          <span className={`source-badge ${catalog.source !== 'demo' ? 'extracted' : ''}`}>
            <span className="source-dot" />
            {catalog.source === 'demo'
              ? 'Preview Showroom'
              : `Game Assets (${catalog.items.length})`}
          </span>
        </div>

        <div className="top-actions">
          <button
            type="button"
            id="btn-randomize"
            className="btn"
            onClick={handleRandomize}
            title="Randomize outfit"
          >
            <Dices size={14} />
            Randomize
          </button>

          <button
            type="button"
            id="btn-copy-code"
            className="btn"
            onClick={handleCopyCode}
            title="Copy shareable FINALS1 loadout code"
          >
            <Copy size={14} />
            Copy Code
          </button>

          <button
            type="button"
            id="btn-locker"
            className="btn"
            onClick={() => setShowLockerDrawer(true)}
          >
            <Bookmark size={14} />
            Locker ({savedOutfits.length})
          </button>

          <button
            type="button"
            id="btn-showroom-toggle"
            className={`btn ${showroomMode ? 'btn-accent' : ''}`}
            onClick={() => setShowroomMode((v) => !v)}
            title="Toggle full-screen 3D showroom"
          >
            {showroomMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            {showroomMode ? 'Show Wardrobe' : 'Showroom'}
          </button>

          <button
            type="button"
            id="btn-import-assets"
            className="btn btn-primary"
            onClick={() => setShowImportModal(true)}
          >
            <FolderInput size={14} />
            Game Files
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className={`workspace ${showroomMode ? 'showroom-mode' : ''}`}>
        {!showroomMode && (
          <aside className="wardrobe-panel" aria-label="Contestant Wardrobe">
            <div className="build-header">
              <div className="build-name-row">
                <input
                  id="input-build-name"
                  type="text"
                  className="build-name-input"
                  value={loadout.name}
                  onChange={(e) => setLoadout((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Contestant Build Name"
                  aria-label="Contestant Build Name"
                />
                <button
                  type="button"
                  id="btn-clear-all"
                  className="btn btn-icon"
                  onClick={handleClearAll}
                  title="Strip all cosmetics"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="body-type-tabs" role="radiogroup" aria-label="Contestant Body Type">
                {BODY_TYPES.map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    id={`body-${bt.id}`}
                    className={`body-tab ${loadout.bodyType === bt.id ? 'active' : ''}`}
                    onClick={() => setLoadout((p) => ({ ...p, bodyType: bt.id }))}
                  >
                    <span className="body-tab-title">{bt.label}</span>
                    <span className="body-tab-meta">{bt.height}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="wardrobe-body">
              {/* Left Slot Rail */}
              <nav className="slot-rail" aria-label="Cosmetic Slots">
                {SLOT_GROUPS.map((grp) => (
                  <div key={grp.id}>
                    <div className="slot-group-label">{grp.label}</div>
                    {SLOT_DEFINITIONS.filter((s) => s.group === grp.id).map((slot) => {
                      const hasItem =
                        slot.id === 'face' ? true : Boolean(loadout.equipped[slot.id]);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          id={`slot-${slot.id}`}
                          className={`slot-btn ${activeSlot === slot.id ? 'active' : ''}`}
                          onClick={() => setActiveSlot(slot.id)}
                        >
                          <span>{slot.shortLabel}</span>
                          {hasItem && slot.id !== 'face' && (
                            <span className="slot-equipped-dot" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>

              {/* Right Item Picker */}
              <div className="catalog-column">
                <div className="catalog-toolbar">
                  <div className="catalog-slot-header">
                    <h2>{activeSlotMeta.label}</h2>
                    {activeSlot !== 'face' && currentSlotEquippedId ? (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ height: 24, padding: '0 6px', fontSize: 11 }}
                        onClick={() => handleClearSlot(activeSlot)}
                      >
                        <X size={12} /> Unequip
                      </button>
                    ) : (
                      <span className="catalog-count">
                        {activeSlot === 'face' ? FACE_PRESETS.length : visibleItems.length}
                      </span>
                    )}
                  </div>

                  {activeSlot !== 'face' && (
                    <>
                      <div className="search-box">
                        <Search size={14} />
                        <input
                          type="text"
                          className="search-input"
                          placeholder={`Search ${activeSlotMeta.shortLabel.toLowerCase()}...`}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>

                      <div className="filter-row">
                        <select
                          className="filter-select"
                          value={rarityFilter}
                          onChange={(e) => setRarityFilter(e.target.value as Rarity | 'all')}
                          aria-label="Filter by rarity"
                        >
                          <option value="all">All Rarities</option>
                          <option value="legendary">Legendary</option>
                          <option value="epic">Epic</option>
                          <option value="rare">Rare</option>
                          <option value="uncommon">Uncommon</option>
                          <option value="common">Common</option>
                        </select>

                        <select
                          className="filter-select"
                          value={sponsorFilter}
                          onChange={(e) => setSponsorFilter(e.target.value)}
                          aria-label="Filter by sponsor"
                        >
                          <option value="all">All Sponsors</option>
                          {sponsors.map((sp) => (
                            <option key={sp} value={sp}>
                              {sp}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {/* Face Presets or Cosmetic Items */}
                {activeSlot === 'face' ? (
                  <div className="item-grid">
                    {FACE_PRESETS.map((face) => {
                      const isEquipped = loadout.facePresetId === face.id;
                      return (
                        <button
                          key={face.id}
                          type="button"
                          className={`item-card ${isEquipped ? 'equipped' : ''}`}
                          onClick={() => setLoadout((p) => ({ ...p, facePresetId: face.id }))}
                        >
                          <div className="item-rarity-bar common" />
                          <div className="item-preview">
                            <div className="swatch-combo">
                              <span className="swatch-chip" style={{ background: face.skinColor }} />
                              <span
                                className="swatch-chip secondary"
                                style={{ background: face.eyeColor }}
                              />
                            </div>
                          </div>
                          {isEquipped && <span className="equipped-tag">Active</span>}
                          <div className="item-info">
                            <span className="item-name">{face.name}</span>
                            <span className="item-meta">
                              <span>{face.browStyle} brow</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : visibleItems.length === 0 ? (
                  <div
                    style={{
                      padding: 24,
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: 12.5,
                      border: '1px dashed var(--border-subtle)',
                      borderRadius: 'var(--radius-md)',
                    }}
                  >
                    No cosmetics match this filter in <strong>{activeSlotMeta.label}</strong>.
                  </div>
                ) : (
                  <div className="item-grid">
                    {visibleItems.map((item) => {
                      const isEquipped = currentSlotEquippedId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`item-card ${isEquipped ? 'equipped' : ''}`}
                          onClick={() => handleSelectItem(item.slot, item.id)}
                        >
                          <div className={`item-rarity-bar ${item.rarity}`} />
                          <div className="item-preview">
                            {item.iconUrl ? (
                              <img src={item.iconUrl} alt={item.name} loading="lazy" />
                            ) : (
                              <div className="swatch-combo">
                                <span
                                  className="swatch-chip"
                                  style={{ background: item.procedural?.primaryColor ?? '#4b5563' }}
                                />
                                {item.procedural?.secondaryColor && (
                                  <span
                                    className="swatch-chip secondary"
                                    style={{ background: item.procedural.secondaryColor }}
                                  />
                                )}
                                {item.procedural?.accentColor && (
                                  <span
                                    className="swatch-chip secondary"
                                    style={{ background: item.procedural.accentColor }}
                                  />
                                )}
                              </div>
                            )}
                            {item.modelUrl && <span className="glb-tag">GLB</span>}
                          </div>
                          {isEquipped && <span className="equipped-tag">Equipped</span>}
                          <div className="item-info">
                            <span className="item-name">{item.name}</span>
                            <span className="item-meta">
                              <span>{item.sponsor ?? item.rarity}</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Full 3D Broadcast Showroom */}
        <Viewport3D
          loadout={loadout}
          catalog={catalog}
          onDropFiles={handleImportFiles}
          onNotify={notify}
        />
      </main>

      {showImportModal && (
        <AssetImportModal
          catalog={catalog}
          onClose={() => setShowImportModal(false)}
          onImportFiles={handleImportFiles}
          onResetDemo={() => {
            setCatalog(DEMO_CATALOG);
            setLoadout(DEFAULT_LOADOUT);
            notify('Switched back to Preview Showroom rig');
          }}
          onNotify={notify}
        />
      )}

      {showLockerDrawer && (
        <SavedOutfitsDrawer
          currentLoadout={loadout}
          savedOutfits={savedOutfits}
          onClose={() => setShowLockerDrawer(false)}
          onSaveCurrent={handleSaveCurrent}
          onLoadOutfit={(loaded) => setLoadout(loaded)}
          onDeleteOutfit={handleDeleteSaved}
          onNotify={notify}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
