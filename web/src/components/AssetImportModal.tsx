import { useRef } from 'react';
import { Copy, FolderOpen, RotateCcw, Terminal, X } from 'lucide-react';
import type { CosmeticCatalog } from '../types';

interface AssetImportModalProps {
  catalog: CosmeticCatalog;
  onClose: () => void;
  onImportFiles: (files: FileList) => void;
  onResetDemo: () => void;
  onNotify: (msg: string) => void;
}

const EXTRACT_SNIPPET = `# 1. Verify THE FINALS Steam install & count cosmetics
cd extractor
dotnet run -- doctor

# 2. Extract contestant cosmetics (.glb + icons + catalog.json)
dotnet run -- extract --mappings path/to/the_finals.usmap --out ../web/public/extracted

# 3. Reload the web app — extracted game meshes load automatically!`;

export function AssetImportModal({
  catalog,
  onClose,
  onImportFiles,
  onResetDemo,
  onNotify,
}: AssetImportModalProps) {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const copyCommands = async () => {
    await navigator.clipboard.writeText(EXTRACT_SNIPPET);
    onNotify('Copied extractor CLI commands');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>Connect THE FINALS Game Assets</h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
          Because THE FINALS game files live locally on your Steam PC, run the bundled{' '}
          <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--ospuze-yellow)' }}>
            finals-extract
          </code>{' '}
          C# CLI (powered by CUE4Parse) to export contestant meshes to <code>.glb</code> and{' '}
          <code>catalog.json</code>, or load an extracted folder directly below.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Terminal size={14} /> Extractor CLI (Windows / Steam)
            </span>
            <button type="button" className="btn" onClick={copyCommands}>
              <Copy size={13} /> Copy Commands
            </button>
          </div>
          <pre className="code-block">{EXTRACT_SNIPPET}</pre>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            paddingTop: 4,
          }}
        >
          <button
            type="button"
            className="btn btn-accent"
            style={{ height: 42 }}
            onClick={() => folderInputRef.current?.click()}
          >
            <FolderOpen size={15} />
            Load Extracted Folder
          </button>

          <button
            type="button"
            className="btn"
            style={{ height: 42 }}
            onClick={() => glbInputRef.current?.click()}
          >
            <FolderOpen size={15} />
            Load .GLB / .GLTF Files
          </button>
        </div>

        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.length) {
              onImportFiles(e.target.files);
              onClose();
            }
          }}
        />

        <input
          ref={glbInputRef}
          type="file"
          multiple
          accept=".glb,.gltf,.json,.png,.webp"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.length) {
              onImportFiles(e.target.files);
              onClose();
            }
          }}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 12,
            fontSize: 12,
            color: 'var(--text-secondary)',
          }}
        >
          <span>
            Active source: <strong style={{ color: 'var(--text-primary)' }}>{catalog.source}</strong> (
            {catalog.items.length} items)
          </span>
          {catalog.source !== 'demo' && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                onResetDemo();
                onClose();
              }}
            >
              <RotateCcw size={13} /> Switch to Preview Rig
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
