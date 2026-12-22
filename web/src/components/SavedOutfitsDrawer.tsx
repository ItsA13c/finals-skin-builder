import { useState } from 'react';
import { BookmarkPlus, Copy, Download, Trash2, X } from 'lucide-react';
import type { ContestantLoadout, SavedOutfit } from '../types';
import { decodeLoadoutCode, encodeLoadoutCode } from '../utils/loadoutCodec';
import { getBodyLabel } from '../engine/ContestantStage';

interface SavedOutfitsDrawerProps {
  currentLoadout: ContestantLoadout;
  savedOutfits: SavedOutfit[];
  onClose: () => void;
  onSaveCurrent: () => void;
  onLoadOutfit: (loadout: ContestantLoadout) => void;
  onDeleteOutfit: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function SavedOutfitsDrawer({
  currentLoadout,
  savedOutfits,
  onClose,
  onSaveCurrent,
  onLoadOutfit,
  onDeleteOutfit,
  onNotify,
}: SavedOutfitsDrawerProps) {
  const [importText, setImportText] = useState('');

  const handleCopyCode = async (loadout: ContestantLoadout) => {
    const code = encodeLoadoutCode(loadout);
    await navigator.clipboard.writeText(code);
    onNotify('Copied shareable loadout code');
  };

  const handleImportCode = () => {
    const decoded = decodeLoadoutCode(importText);
    if (!decoded) {
      onNotify('Invalid loadout code — expected FINALS1:...');
      return;
    }
    onLoadOutfit(decoded);
    setImportText('');
    onNotify(`Loaded "${decoded.name}" from code`);
    onClose();
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Saved Outfits">
        <div className="modal-header">
          <h2>Locker & Loadout Codes</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <button type="button" className="btn btn-primary" style={{ height: 38 }} onClick={onSaveCurrent}>
          <BookmarkPlus size={15} />
          Save Current Build (“{currentLoadout.name || 'Untitled'}”)
        </button>

        {/* Shareable Code Import */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 12,
            background: 'var(--bg-elevated)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-secondary)' }}>
            Import Loadout Code
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              className="build-name-input"
              style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}
              placeholder="Paste FINALS1:... code"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <button type="button" className="btn btn-accent" onClick={handleImportCode}>
              <Download size={13} /> Load
            </button>
          </div>
        </div>

        <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
          Saved Builds ({savedOutfits.length})
        </div>

        {savedOutfits.length === 0 ? (
          <div
            style={{
              padding: 20,
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: 12.5,
              border: '1px dashed var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            No saved outfits yet. Customize your contestant and click Save above.
          </div>
        ) : (
          <div className="saved-list">
            {savedOutfits.map((entry) => {
              const count = Object.values(entry.loadout.equipped).filter(Boolean).length;
              return (
                <div key={entry.id} className="saved-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="saved-row-title">{entry.loadout.name}</div>
                    <div className="saved-row-meta">
                      {getBodyLabel(entry.loadout.bodyType)} · {count} slots
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        onLoadOutfit(entry.loadout);
                        onNotify(`Equipped "${entry.loadout.name}"`);
                      }}
                    >
                      Equip
                    </button>
                    <button
                      type="button"
                      className="btn btn-icon"
                      title="Copy loadout code"
                      onClick={() => handleCopyCode(entry.loadout)}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      title="Delete saved outfit"
                      onClick={() => onDeleteOutfit(entry.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
