import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  BodyType,
  CameraPreset,
  ContestantLoadout,
  CosmeticCatalog,
  CosmeticSlot,
  LightingPreset,
} from '../types';
import { FACE_PRESETS } from '../types';
import { buildBaseContestantRig, buildProceduralCosmetic, type RigAnchors } from './proceduralRig';

interface CameraTarget {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraTarget> = {
  full: {
    position: new THREE.Vector3(0.55, 1.32, 4.15),
    target: new THREE.Vector3(0, 1.02, 0),
  },
  portrait: {
    position: new THREE.Vector3(0.18, 1.62, 1.08),
    target: new THREE.Vector3(0, 1.56, 0),
  },
  back: {
    position: new THREE.Vector3(-0.38, 1.38, -2.95),
    target: new THREE.Vector3(0, 1.02, 0),
  },
  hero: {
    position: new THREE.Vector3(1.3, 0.88, 2.75),
    target: new THREE.Vector3(0, 1.06, 0),
  },
};

function createShowroomBackdropTexture(preset: LightingPreset): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<LightingPreset, { bg1: string; bg2: string; accent: string; sub: string; label: string }> = {
    arena: { bg1: '#151821', bg2: '#0b0d12', accent: '#d21f3c', sub: '#f6c915', label: 'THE FINALS // CONTESTANT SHOWROOM' },
    monaco: { bg1: '#232e3f', bg2: '#141b26', accent: '#f6c915', sub: '#ffffff', label: 'MONACO // ARENA BROADCAST' },
    vegas: { bg1: '#160d18', bg2: '#090a10', accent: '#d21f3c', sub: '#25d0b4', label: 'LAS VEGAS // NIGHT STAGE' },
    studio: { bg1: '#2b2f38', bg2: '#1a1d24', accent: '#e5e9f0', sub: '#9aa4b8', label: 'CONTESTANT STUDIO // CLEAN ROOM' },
  };

  const p = palettes[preset];
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural vertical light panels
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let x = 64; x < canvas.width; x += 128) {
    ctx.fillRect(x, 0, 2, canvas.height);
  }

  // Bold diagonal broadcast stripe
  ctx.save();
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.moveTo(canvas.width * 0.58, 0);
  ctx.lineTo(canvas.width * 0.72, 0);
  ctx.lineTo(canvas.width * 0.52, canvas.height);
  ctx.lineTo(canvas.width * 0.38, canvas.height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Horizontal LED horizon bar
  ctx.fillStyle = p.accent;
  ctx.fillRect(0, canvas.height * 0.72, canvas.width, 6);
  ctx.fillStyle = p.sub;
  ctx.fillRect(canvas.width * 0.12, canvas.height * 0.75, canvas.width * 0.24, 4);

  // Oversized muted broadcast typography
  ctx.save();
  ctx.font = '700 italic 86px "Chakra Petch", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  ctx.textAlign = 'center';
  ctx.fillText('THE FINALS', canvas.width * 0.5, canvas.height * 0.44);
  ctx.font = '600 18px "Chakra Petch", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillText(p.label, canvas.width * 0.5, canvas.height * 0.66);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = -1;
  tex.offset.x = 1;
  return tex;
}

export class ContestantStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private loader: GLTFLoader;

  private showroomGroup: THREE.Group;
  private backdropMat!: THREE.MeshStandardMaterial;
  private accentStripMat!: THREE.MeshStandardMaterial;
  private subStripMat!: THREE.MeshStandardMaterial;
  private contestantRoot: THREE.Group;
  private anchors: RigAnchors | null = null;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private overheadSpot: THREE.SpotLight;

  private glbCache = new Map<string, THREE.Group>();
  private activeSlotObjects = new Map<CosmeticSlot, THREE.Object3D>();
  private loadSequence = 0;

  private turntable = false;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private targetCameraPos: THREE.Vector3 | null = null;
  private targetControlsLook: THREE.Vector3 | null = null;
  private currentBgColor = new THREE.Color('#0c0e14');
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.currentBgColor;
    this.scene.fog = new THREE.Fog(this.currentBgColor, 8.5, 22);

    const aspect = (container.clientWidth || 800) / (container.clientHeight || 600);
    this.camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 60);
    this.camera.position.copy(CAMERA_PRESETS.full.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.full.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.75;
    this.controls.maxDistance = 6.2;
    this.controls.maxPolarAngle = Math.PI * 0.51;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.targetCameraPos = null;
      this.targetControlsLook = null;
    });

    this.loader = new GLTFLoader();

    // Broadcast Studio Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#dce6f7', '#1c1f29', 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff6e8', 2.25);
    this.keyLight.position.set(2.8, 4.8, 3.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    const d = 2.8;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#7ea8ff', 0.9);
    this.fillLight.position.set(-3.4, 2.4, 2.2);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#f6c915', 1.65);
    this.rimLight.position.set(-1.5, 3.2, -3.5);
    this.scene.add(this.rimLight);

    this.overheadSpot = new THREE.SpotLight('#ffffff', 16, 12, Math.PI * 0.24, 0.55, 1.4);
    this.overheadSpot.position.set(0, 4.6, 0.6);
    this.overheadSpot.target.position.set(0, 0.9, 0);
    this.scene.add(this.overheadSpot);
    this.scene.add(this.overheadSpot.target);

    // Full 3D Broadcast Showroom Architecture
    this.showroomGroup = this.createShowroomArchitecture();
    this.scene.add(this.showroomGroup);

    // Contestant root
    this.contestantRoot = new THREE.Group();
    this.scene.add(this.contestantRoot);

    this.setLightingPreset('arena');

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private createShowroomArchitecture(): THREE.Group {
    const group = new THREE.Group();

    this.accentStripMat = new THREE.MeshStandardMaterial({
      color: '#d21f3c',
      emissive: '#d21f3c',
      emissiveIntensity: 1.35,
      roughness: 0.25,
    });

    this.subStripMat = new THREE.MeshStandardMaterial({
      color: '#f6c915',
      emissive: '#f6c915',
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#171a22',
      roughness: 0.38,
      metalness: 0.62,
    });

    const floorMat = new THREE.MeshStandardMaterial({
      color: '#10131a',
      roughness: 0.28,
      metalness: 0.35,
    });

    // Main reflective arena showroom floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    group.add(floor);

    // Outer broadcast stage deck
    const outerDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 2.55, 0.04, 64),
      new THREE.MeshStandardMaterial({ color: '#161922', roughness: 0.4, metalness: 0.45 })
    );
    outerDeck.position.y = -0.08;
    outerDeck.receiveShadow = true;
    group.add(outerDeck);

    // Outer deck LED trim ring
    const outerLedRing = new THREE.Mesh(new THREE.RingGeometry(2.33, 2.37, 72), this.subStripMat);
    outerLedRing.rotation.x = -Math.PI / 2;
    outerLedRing.position.y = -0.058;
    group.add(outerLedRing);

    // Elevated center turntable pedestal
    const pedestalBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.96, 0.06, 56),
      darkMetalMat
    );
    pedestalBase.position.y = -0.03;
    pedestalBase.receiveShadow = true;
    group.add(pedestalBase);

    const pedestalTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.78, 0.015, 56),
      new THREE.MeshStandardMaterial({ color: '#1f232f', roughness: 0.32, metalness: 0.5 })
    );
    pedestalTop.position.y = -0.004;
    pedestalTop.receiveShadow = true;
    group.add(pedestalTop);

    // Glowing inner crimson ring
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.785, 64), this.accentStripMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.005;
    group.add(innerRing);

    // Curved Broadcast LED Cyclorama Wall behind the contestant
    this.backdropMat = new THREE.MeshStandardMaterial({
      map: createShowroomBackdropTexture('arena'),
      emissiveMap: createShowroomBackdropTexture('arena'),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.55,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.BackSide,
    });
    const backdropWall = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.6, 4.4, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      this.backdropMat
    );
    backdropWall.position.y = 2.05;
    group.add(backdropWall);

    // Architectural Showroom Columns with vertical LED light bars
    const columnAngles = [-0.95, -0.52, 0.52, 0.95];
    columnAngles.forEach((angle, idx) => {
      const dist = 4.6;
      const colGroup = new THREE.Group();
      colGroup.position.set(Math.sin(angle) * dist, 1.9, -Math.cos(angle) * dist);
      colGroup.lookAt(0, 1.9, 0);

      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.1, 0.24), darkMetalMat);
      colGroup.add(pillar);

      const ledBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 3.6, 0.025),
        idx % 2 === 0 ? this.accentStripMat : this.subStripMat
      );
      ledBar.position.set(0, 0, 0.13);
      colGroup.add(ledBar);

      group.add(colGroup);
    });

    // Overhead Broadcast Light Truss Ring & Softboxes
    const trussRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.045, 10, 48),
      darkMetalMat
    );
    trussRing.rotation.x = Math.PI / 2;
    trussRing.position.y = 3.95;
    group.add(trussRing);

    const softboxMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffffff',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const lightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.22), softboxMat);
      lightPanel.position.set(Math.sin(a) * 2.35, 3.9, Math.cos(a) * 2.35);
      lightPanel.rotation.y = a;
      lightPanel.rotation.x = 0.25;
      group.add(lightPanel);
    }

    // Subtle diagonal floor light strips leading toward the pedestal
    [-0.65, 0.65].forEach((angle) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 1.45), this.accentStripMat);
      strip.position.set(Math.sin(angle) * 1.65, -0.056, Math.cos(angle) * 1.65);
      strip.rotation.y = angle;
      group.add(strip);
    });

    return group;
  }

  public setLightingPreset(preset: LightingPreset): void {
    const tex = createShowroomBackdropTexture(preset);
    if (this.backdropMat.map) this.backdropMat.map.dispose();
    if (this.backdropMat.emissiveMap) this.backdropMat.emissiveMap.dispose();
    this.backdropMat.map = tex;
    this.backdropMat.emissiveMap = tex;
    this.backdropMat.needsUpdate = true;

    switch (preset) {
      case 'arena':
        this.currentBgColor.set('#0c0e14');
        this.keyLight.color.set('#fff7eb');
        this.keyLight.intensity = 2.25;
        this.fillLight.color.set('#7fa6e8');
        this.fillLight.intensity = 0.9;
        this.rimLight.color.set('#f6c915');
        this.rimLight.intensity = 1.65;
        this.hemiLight.intensity = 0.85;
        this.accentStripMat.color.set('#d21f3c');
        this.accentStripMat.emissive.set('#d21f3c');
        this.subStripMat.color.set('#f6c915');
        this.subStripMat.emissive.set('#f6c915');
        break;

      case 'monaco':
        this.currentBgColor.set('#18202c');
        this.keyLight.color.set('#fff1d6');
        this.keyLight.intensity = 2.75;
        this.fillLight.color.set('#9fd2ff');
        this.fillLight.intensity = 1.15;
        this.rimLight.color.set('#ffd28a');
        this.rimLight.intensity = 1.15;
        this.hemiLight.intensity = 1.05;
        this.accentStripMat.color.set('#f6c915');
        this.accentStripMat.emissive.set('#f6c915');
        this.subStripMat.color.set('#ffffff');
        this.subStripMat.emissive.set('#ffffff');
        break;

      case 'vegas':
        this.currentBgColor.set('#090a10');
        this.keyLight.color.set('#ffd9c4');
        this.keyLight.intensity = 1.9;
        this.fillLight.color.set('#22c6d4');
        this.fillLight.intensity = 1.45;
        this.rimLight.color.set('#d21f3c');
        this.rimLight.intensity = 2.2;
        this.hemiLight.intensity = 0.6;
        this.accentStripMat.color.set('#d21f3c');
        this.accentStripMat.emissive.set('#d21f3c');
        this.subStripMat.color.set('#25d0b4');
        this.subStripMat.emissive.set('#25d0b4');
        break;

      case 'studio':
        this.currentBgColor.set('#20242d');
        this.keyLight.color.set('#ffffff');
        this.keyLight.intensity = 2.4;
        this.fillLight.color.set('#e6ebf5');
        this.fillLight.intensity = 1.3;
        this.rimLight.color.set('#ffffff');
        this.rimLight.intensity = 1.05;
        this.hemiLight.intensity = 1.1;
        this.accentStripMat.color.set('#e5e9f0');
        this.accentStripMat.emissive.set('#e5e9f0');
        this.subStripMat.color.set('#8f99ad');
        this.subStripMat.emissive.set('#8f99ad');
        break;
    }

    this.scene.background = this.currentBgColor;
    this.scene.fog = new THREE.Fog(this.currentBgColor, 8.5, 22);
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.targetCameraPos = cfg.position.clone();
    this.targetControlsLook = cfg.target.clone();
  }

  public setTurntable(enabled: boolean): void {
    this.turntable = enabled;
  }

  public async applyLoadout(
    loadout: ContestantLoadout,
    catalog: CosmeticCatalog,
    showProceduralMannequin = catalog.source === 'demo'
  ): Promise<void> {
    const seq = ++this.loadSequence;

    this.clearContestant();

    const face = FACE_PRESETS.find((f) => f.id === loadout.facePresetId) ?? FACE_PRESETS[0];

    const baseBodyUrl = catalog.baseBodies?.[loadout.bodyType];
    if (baseBodyUrl) {
      try {
        const baseMesh = await this.loadGlbNormalized(baseBodyUrl);
        if (seq !== this.loadSequence) return;
        this.contestantRoot.add(baseMesh);
      } catch (err) {
        console.warn('[stage] Base body GLB failed:', err);
        if (showProceduralMannequin) {
          this.anchors = buildBaseContestantRig(loadout.bodyType, face);
          this.contestantRoot.add(this.anchors.root);
        }
      }
    } else if (showProceduralMannequin) {
      this.anchors = buildBaseContestantRig(loadout.bodyType, face);
      this.contestantRoot.add(this.anchors.root);
    }

    const hiddenSlots = new Set<CosmeticSlot>();
    const itemById = new Map(catalog.items.map((it) => [it.id, it]));

    Object.values(loadout.equipped).forEach((itemId) => {
      if (!itemId) return;
      const item = itemById.get(itemId);
      item?.hidesSlots?.forEach((hidden) => hiddenSlots.add(hidden));
    });

    const entries = Object.entries(loadout.equipped) as [CosmeticSlot, string | undefined][];
    for (const [slot, itemId] of entries) {
      if (!itemId || hiddenSlots.has(slot)) continue;
      const item = itemById.get(itemId);
      if (!item) continue;

      if (item.modelUrl) {
        try {
          const glbMesh = await this.loadGlbNormalized(item.modelUrl);
          if (seq !== this.loadSequence) return;
          this.contestantRoot.add(glbMesh);
          this.activeSlotObjects.set(slot, glbMesh);
          continue;
        } catch (err) {
          console.warn(`[stage] Failed to load GLB for ${item.name}:`, err);
        }
      }

      if (this.anchors) {
        const built = buildProceduralCosmetic(item, loadout.bodyType, this.anchors);
        built.parent.add(built.object);
        this.activeSlotObjects.set(slot, built.object);
      }
    }
  }

  private async loadGlbNormalized(url: string): Promise<THREE.Group> {
    const cached = this.glbCache.get(url);
    if (cached) {
      return cached.clone(true);
    }

    const gltf = await this.loader.loadAsync(url);
    const group = new THREE.Group();
    group.add(gltf.scene);

    const box = new THREE.Box3().setFromObject(group);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z);
    if (maxDim > 8) {
      group.scale.setScalar(0.01);
      group.updateMatrixWorld(true);
    }

    const scaledBox = new THREE.Box3().setFromObject(group);
    if (scaledBox.min.y < -0.05) {
      group.position.y -= scaledBox.min.y;
    }

    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    this.glbCache.set(url, group);
    return group.clone(true);
  }

  private clearContestant(): void {
    this.activeSlotObjects.clear();
    this.anchors = null;
    while (this.contestantRoot.children.length > 0) {
      this.contestantRoot.remove(this.contestantRoot.children[0]);
    }
  }

  public captureSnapshot(transparentBackground: boolean): string {
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevShowroomVisible = this.showroomGroup.visible;

    if (transparentBackground) {
      this.scene.background = null;
      this.scene.fog = null;
      this.showroomGroup.visible = false;
      this.renderer.setClearColor(0x000000, 0);
    }

    this.renderer.render(this.scene, this.camera);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');

    if (transparentBackground) {
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      this.showroomGroup.visible = prevShowroomVisible;
    }

    return dataUrl;
  }

  public handleResize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.anchors) {
      this.anchors.upperRig.position.y =
        0.06 * (this.anchors.root.scale.y || 1) + Math.sin(elapsed * 2.1) * 0.0055;
      this.anchors.headAnchor.rotation.y = Math.sin(elapsed * 0.7) * 0.035;
    }

    if (this.turntable) {
      this.contestantRoot.rotation.y += dt * 0.55;
    }

    if (this.targetCameraPos && this.targetControlsLook) {
      this.camera.position.lerp(this.targetCameraPos, 0.1);
      this.controls.target.lerp(this.targetControlsLook, 0.1);
      if (this.camera.position.distanceTo(this.targetCameraPos) < 0.015) {
        this.targetCameraPos = null;
        this.targetControlsLook = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export function getBodyLabel(body: BodyType): string {
  return body === 'light' ? 'LIGHT' : body === 'heavy' ? 'HEAVY' : 'MEDIUM';
}
