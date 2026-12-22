import { useEffect, useRef, useState } from 'react';
import { Camera, Download, RotateCw, Sun, Sparkles } from 'lucide-react';
import { ContestantStage, getBodyLabel } from '../engine/ContestantStage';
import type {
  CameraPreset,
  ContestantLoadout,
  CosmeticCatalog,
  LightingPreset,
} from '../types';

interface Viewport3DProps {
  loadout: ContestantLoadout;
  catalog: CosmeticCatalog;
  onDropFiles: (files: FileList) => void;
  onNotify: (msg: string) => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'full', label: 'Full' },
  { id: 'portrait', label: 'Head' },
  { id: 'back', label: 'Back' },
  { id: 'hero', label: 'Hero' },
];

const LIGHTING_OPTIONS: { id: LightingPreset; label: string }[] = [
  { id: 'arena', label: 'Arena' },
  { id: 'monaco', label: 'Monaco' },
  { id: 'vegas', label: 'Vegas' },
  { id: 'studio', label: 'Studio' },
];

export function Viewport3D({ loadout, catalog, onDropFiles, onNotify }: Viewport3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<ContestantStage | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('full');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('arena');
  const [turntable, setTurntable] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!hostRef.current) return;
    const stage = new ContestantStage(hostRef.current);
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    void stageRef.current?.applyLoadout(loadout, catalog);
  }, [loadout, catalog]);

  const handleCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stageRef.current?.setCameraPreset(preset);
  };

  const handleLighting = (preset: LightingPreset) => {
    setLightingPreset(preset);
    stageRef.current?.setLightingPreset(preset);
  };

  const handleTurntable = () => {
    const next = !turntable;
    setTurntable(next);
    stageRef.current?.setTurntable(next);
  };

  const handleExportPng = (transparent: boolean) => {
    if (!stageRef.current) return;
    const dataUrl = stageRef.current.captureSnapshot(transparent);
    const link = document.createElement('a');
    const safeName = loadout.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'contestant';
    link.download = `${safeName}${transparent ? '-transparent' : ''}.png`;
    link.href = dataUrl;
    link.click();
    onNotify(transparent ? 'Exported transparent PNG snapshot' : 'Exported studio PNG snapshot');
  };

  const equippedCount = Object.values(loadout.equipped).filter(Boolean).length;

  return (
    <section
      className="stage-wrapper"
      aria-label="3D Contestant Viewport"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      <div ref={hostRef} className="stage-canvas-host" />

      {/* Top Contestant HUD */}
      <div className="stage-hud-top">
        <div className="contestant-card-hud">
          <span className="hud-build-badge">{getBodyLabel(loadout.bodyType)} BUILD</span>
          <div className="hud-contestant-name">{loadout.name || 'Unnamed Contestant'}</div>
          <div className="hud-stats">
            {equippedCount} cosmetic {equippedCount === 1 ? 'slot' : 'slots'} equipped ·{' '}
            {catalog.source === 'demo' ? 'Preview 3D Rig' : 'Extracted Game Meshes'}
          </div>
        </div>

        <div className="stage-hint">
          Drag to orbit · Scroll to zoom · Drop .GLB files to preview
        </div>
      </div>

      {/* Floating Photo Studio Dock */}
      <div className="studio-dock" role="toolbar" aria-label="Photo Studio Controls">
        <div className="studio-group">
          <Camera size={14} style={{ color: 'var(--text-muted)', marginRight: 4 }} />
          {CAMERA_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              id={`camera-${opt.id}`}
              className={`studio-pill ${cameraPreset === opt.id ? 'active' : ''}`}
              onClick={() => handleCamera(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="studio-divider" />

        <div className="studio-group">
          <Sun size={14} style={{ color: 'var(--text-muted)', marginRight: 4 }} />
          {LIGHTING_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              id={`light-${opt.id}`}
              className={`studio-pill ${lightingPreset === opt.id ? 'active' : ''}`}
              onClick={() => handleLighting(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="studio-divider" />

        <div className="studio-group">
          <button
            type="button"
            id="toggle-turntable"
            className={`studio-pill ${turntable ? 'active' : ''}`}
            onClick={handleTurntable}
            title="Toggle turntable spin"
          >
            <RotateCw size={13} />
            Spin
          </button>

          <button
            type="button"
            id="export-studio-png"
            className="studio-pill"
            onClick={() => handleExportPng(false)}
            title="Export studio PNG screenshot"
          >
            <Download size={13} />
            PNG
          </button>

          <button
            type="button"
            id="export-transparent-png"
            className="studio-pill"
            onClick={() => handleExportPng(true)}
            title="Export transparent background PNG cutout"
          >
            <Sparkles size={13} />
            Transparent PNG
          </button>
        </div>
      </div>

      {isDragging && (
        <div className="drop-overlay">
          <h3>Drop Extracted Assets Here</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Drop .glb / .gltf files or an extracted catalog folder to render in 3D
          </p>
        </div>
      )}
    </section>
  );
}
