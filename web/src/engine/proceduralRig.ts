import * as THREE from 'three';
import type { BodyType, CosmeticItem, CosmeticSlot, FacePreset } from '../types';

export interface BodyMetrics {
  heightScale: number;
  shoulderWidth: number;
  chestWidth: number;
  chestDepth: number;
  waistWidth: number;
  hipWidth: number;
  armRadius: number;
  legRadius: number;
  headScale: number;
}

export const BODY_METRICS: Record<BodyType, BodyMetrics> = {
  light: {
    heightScale: 0.92,
    shoulderWidth: 0.36,
    chestWidth: 0.29,
    chestDepth: 0.17,
    waistWidth: 0.24,
    hipWidth: 0.27,
    armRadius: 0.044,
    legRadius: 0.058,
    headScale: 0.96,
  },
  medium: {
    heightScale: 1.0,
    shoulderWidth: 0.43,
    chestWidth: 0.35,
    chestDepth: 0.21,
    waistWidth: 0.29,
    hipWidth: 0.32,
    armRadius: 0.054,
    legRadius: 0.068,
    headScale: 1.0,
  },
  heavy: {
    heightScale: 1.1,
    shoulderWidth: 0.54,
    chestWidth: 0.45,
    chestDepth: 0.28,
    waistWidth: 0.39,
    hipWidth: 0.41,
    armRadius: 0.072,
    legRadius: 0.088,
    headScale: 1.06,
  },
};

function makeMat(
  color: string,
  roughness = 0.55,
  metalness = 0.1,
  emissive?: string,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    emissive: emissive ? new THREE.Color(emissive) : new THREE.Color(0x000000),
    emissiveIntensity,
  });
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

export interface RigAnchors {
  root: THREE.Group;
  upperRig: THREE.Group;
  headAnchor: THREE.Group;
  torsoAnchor: THREE.Group;
  hipsAnchor: THREE.Group;
  leftHandAnchor: THREE.Group;
  rightHandAnchor: THREE.Group;
  leftFootAnchor: THREE.Group;
  rightFootAnchor: THREE.Group;
}

export function buildBaseContestantRig(bodyType: BodyType, face: FacePreset): RigAnchors {
  const m = BODY_METRICS[bodyType];
  const root = new THREE.Group();
  root.name = 'procedural_base_contestant';

  const skinMat = makeMat(face.skinColor, 0.58, 0.04);
  const baseSuitMat = makeMat('#1d2028', 0.68, 0.08);
  const eyeWhiteMat = makeMat('#f1f3f6', 0.2, 0.0);
  const irisMat = makeMat(face.eyeColor, 0.25, 0.1);
  const browMat = makeMat('#24201c', 0.85, 0.0);

  const hipsAnchor = new THREE.Group();
  hipsAnchor.position.y = 0.92 * m.heightScale;
  root.add(hipsAnchor);

  // Pelvis
  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(m.hipWidth, 0.15 * m.heightScale, m.chestDepth * 0.88),
    baseSuitMat
  );
  hipsAnchor.add(pelvis);

  // Legs
  const legLen = 0.42 * m.heightScale;
  const hipOffsetX = m.hipWidth * 0.3;
  [-1, 1].forEach((side) => {
    const thigh = new THREE.Mesh(
      new THREE.CapsuleGeometry(m.legRadius, legLen * 0.65, 8, 16),
      baseSuitMat
    );
    thigh.position.set(side * hipOffsetX, -legLen * 0.52, 0);
    hipsAnchor.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.CapsuleGeometry(m.legRadius * 0.82, legLen * 0.68, 8, 16),
      skinMat
    );
    shin.position.set(side * hipOffsetX, -legLen * 1.46, -0.01);
    hipsAnchor.add(shin);
  });

  const leftFootAnchor = new THREE.Group();
  leftFootAnchor.position.set(-hipOffsetX, 0.055, 0.03);
  root.add(leftFootAnchor);

  const rightFootAnchor = new THREE.Group();
  rightFootAnchor.position.set(hipOffsetX, 0.055, 0.03);
  root.add(rightFootAnchor);

  // Bare / sock base feet
  [leftFootAnchor, rightFootAnchor].forEach((anchor) => {
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(m.legRadius * 1.65, 0.09, 0.23 * m.heightScale),
      baseSuitMat
    );
    foot.position.set(0, 0, 0.03);
    anchor.add(foot);
  });

  // Upper body breathing group
  const upperRig = new THREE.Group();
  upperRig.position.y = 0.06 * m.heightScale;
  hipsAnchor.add(upperRig);

  const torsoAnchor = new THREE.Group();
  torsoAnchor.position.y = 0.25 * m.heightScale;
  upperRig.add(torsoAnchor);

  // Waist + Chest
  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(m.chestWidth * 0.46, m.waistWidth * 0.5, 0.24 * m.heightScale, 16),
    baseSuitMat
  );
  waist.scale.set(1, 1, m.chestDepth / m.chestWidth);
  waist.position.y = -0.1 * m.heightScale;
  torsoAnchor.add(waist);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(m.shoulderWidth * 0.44, m.chestWidth * 0.46, 0.3 * m.heightScale, 16),
    baseSuitMat
  );
  chest.scale.set(1, 1, (m.chestDepth * 1.05) / m.chestWidth);
  chest.position.y = 0.14 * m.heightScale;
  torsoAnchor.add(chest);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052 * m.headScale, 0.06 * m.headScale, 0.11 * m.heightScale, 14),
    skinMat
  );
  neck.position.y = 0.33 * m.heightScale;
  torsoAnchor.add(neck);

  // Arms
  const armOffsetX = m.shoulderWidth * 0.52;
  const upperArmLen = 0.26 * m.heightScale;
  const forearmLen = 0.25 * m.heightScale;

  const leftHandAnchor = new THREE.Group();
  const rightHandAnchor = new THREE.Group();

  [-1, 1].forEach((side) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(m.armRadius * 1.18, 12, 12), baseSuitMat);
    shoulder.position.set(side * armOffsetX, 0.24 * m.heightScale, 0);
    torsoAnchor.add(shoulder);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(m.armRadius, upperArmLen * 0.65, 8, 12),
      skinMat
    );
    upperArm.position.set(side * (armOffsetX + 0.035), 0.08 * m.heightScale, 0);
    upperArm.rotation.z = side * 0.12;
    torsoAnchor.add(upperArm);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(m.armRadius * 0.85, forearmLen * 0.65, 8, 12),
      skinMat
    );
    forearm.position.set(side * (armOffsetX + 0.068), -0.17 * m.heightScale, 0.025);
    forearm.rotation.z = side * 0.06;
    forearm.rotation.x = -0.08;
    torsoAnchor.add(forearm);

    const handAnchor = side < 0 ? leftHandAnchor : rightHandAnchor;
    handAnchor.position.set(side * (armOffsetX + 0.08), -0.34 * m.heightScale, 0.04);
    torsoAnchor.add(handAnchor);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.075), skinMat);
    handAnchor.add(hand);
  });

  // Head
  const headAnchor = new THREE.Group();
  headAnchor.position.y = 0.49 * m.heightScale;
  torsoAnchor.add(headAnchor);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115 * m.headScale, 20, 20), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  headAnchor.add(cranium);

  const jaw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082 * m.headScale, 0.056 * m.headScale, 0.09 * m.headScale, 14),
    skinMat
  );
  jaw.position.set(0, -0.065 * m.headScale, 0.015 * m.headScale);
  headAnchor.add(jaw);

  // Eyes & Brows
  const browH = face.browStyle === 'thick' ? 0.014 : face.browStyle === 'soft' ? 0.008 : 0.01;
  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014 * m.headScale, 10, 10), eyeWhiteMat);
    eye.position.set(side * 0.036 * m.headScale, 0.01 * m.headScale, 0.098 * m.headScale);
    headAnchor.add(eye);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.008 * m.headScale, 8, 8), irisMat);
    iris.position.set(side * 0.036 * m.headScale, 0.01 * m.headScale, 0.108 * m.headScale);
    headAnchor.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034 * m.headScale, browH, 0.01), browMat);
    brow.position.set(side * 0.036 * m.headScale, 0.032 * m.headScale, 0.102 * m.headScale);
    brow.rotation.z = side * (face.browStyle === 'sharp' ? -0.1 : 0.04);
    headAnchor.add(brow);
  });

  enableShadows(root);
  return {
    root,
    upperRig,
    headAnchor,
    torsoAnchor,
    hipsAnchor,
    leftHandAnchor,
    rightHandAnchor,
    leftFootAnchor,
    rightFootAnchor,
  };
}

export function buildProceduralCosmetic(
  item: CosmeticItem,
  bodyType: BodyType,
  anchors: RigAnchors
): { parent: THREE.Group; object: THREE.Group } {
  const m = BODY_METRICS[bodyType];
  const st = item.procedural ?? { shape: 'default', primaryColor: '#d21f3c' };
  const primary = makeMat(
    st.primaryColor,
    st.roughness ?? 0.55,
    st.metalness ?? 0.15,
    st.emissiveColor,
    st.emissiveIntensity ?? 0
  );
  const secondary = makeMat(st.secondaryColor ?? '#1a1d24', (st.roughness ?? 0.55) + 0.08, 0.1);
  const accent = makeMat(st.accentColor ?? '#f6c915', 0.35, 0.35, st.emissiveColor, (st.emissiveIntensity ?? 0) * 0.7);

  const g = new THREE.Group();
  g.name = `slot_${item.slot}_${item.id}`;
  let parent = anchors.torsoAnchor;

  switch (item.slot as CosmeticSlot) {
    case 'hair': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      if (st.shape === 'mohawk') {
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.042 * hs, 0.11 * hs, 0.22 * hs), primary);
        crest.position.set(0, 0.135 * hs, -0.01 * hs);
        g.add(crest);
        const base = new THREE.Mesh(
          new THREE.SphereGeometry(0.118 * hs, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
          secondary
        );
        base.position.y = 0.015 * hs;
        g.add(base);
      } else if (st.shape === 'bob') {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.128 * hs, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
          primary
        );
        cap.position.set(0, 0.02 * hs, -0.01 * hs);
        g.add(cap);
        [-1, 1].forEach((s) => {
          const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.036 * hs, 0.14 * hs, 0.14 * hs), primary);
          sideLock.position.set(s * 0.105 * hs, -0.03 * hs, -0.01 * hs);
          g.add(sideLock);
        });
      } else if (st.shape === 'ponytail') {
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.122 * hs, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          primary
        );
        cap.position.y = 0.018 * hs;
        g.add(cap);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045 * hs, 0.24 * hs, 12), primary);
        tail.position.set(0, 0.02 * hs, -0.16 * hs);
        tail.rotation.x = -0.55;
        g.add(tail);
      } else {
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.15 * hs, 0.065 * hs, 0.19 * hs), primary);
        top.position.set(0, 0.105 * hs, 0.005 * hs);
        g.add(top);
      }
      break;
    }

    case 'facial_hair': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      if (st.shape === 'beard') {
        const beard = new THREE.Mesh(new THREE.SphereGeometry(0.088 * hs, 14, 12), primary);
        beard.scale.set(1.0, 0.95, 0.9);
        beard.position.set(0, -0.072 * hs, 0.035 * hs);
        g.add(beard);
      } else {
        const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.065 * hs, 0.055 * hs, 0.045 * hs), primary);
        goatee.position.set(0, -0.082 * hs, 0.082 * hs);
        g.add(goatee);
      }
      break;
    }

    case 'body_paint': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      [-1, 1].forEach((side) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.042 * hs, 0.012 * hs, 0.008 * hs), primary);
        stripe.position.set(side * 0.052 * hs, -0.018 * hs, 0.1 * hs);
        stripe.rotation.y = side * 0.35;
        g.add(stripe);
      });
      break;
    }

    case 'headwear': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      if (st.shape === 'helmet') {
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.145 * hs, 24, 20), primary);
        shell.scale.set(0.98, 1.04, 1.1);
        shell.position.set(0, 0.015 * hs, -0.005 * hs);
        g.add(shell);

        const visor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.138 * hs, 0.142 * hs, 0.075 * hs, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
          secondary
        );
        visor.position.set(0, 0.012 * hs, 0.025 * hs);
        g.add(visor);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.028 * hs, 0.025 * hs, 0.28 * hs), accent);
        stripe.position.set(0, 0.15 * hs, -0.01 * hs);
        g.add(stripe);
      } else if (st.shape === 'cap') {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(0.126 * hs, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
          primary
        );
        dome.position.y = 0.028 * hs;
        g.add(dome);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16 * hs, 0.012 * hs, 0.12 * hs), secondary);
        brim.position.set(0, 0.04 * hs, 0.13 * hs);
        brim.rotation.x = 0.12;
        g.add(brim);
      } else if (st.shape === 'crown') {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.118 * hs, 0.114 * hs, 0.045 * hs, 16), primary);
        band.position.y = 0.115 * hs;
        g.add(band);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.022 * hs, 0.065 * hs, 4), primary);
          spike.position.set(Math.sin(a) * 0.108 * hs, 0.165 * hs, Math.cos(a) * 0.108 * hs);
          g.add(spike);
        }
      } else if (st.shape === 'bucket_hat') {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * hs, 0.125 * hs, 0.095 * hs, 20), primary);
        top.position.y = 0.09 * hs;
        g.add(top);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * hs, 0.185 * hs, 0.038 * hs, 20, 1, true), primary);
        brim.position.y = 0.04 * hs;
        g.add(brim);
      } else {
        // Beanie
        const knit = new THREE.Mesh(
          new THREE.SphereGeometry(0.128 * hs, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
          primary
        );
        knit.position.y = 0.03 * hs;
        g.add(knit);
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.12 * hs, 0.022 * hs, 10, 24), secondary);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.y = 0.035 * hs;
        g.add(cuff);
      }
      break;
    }

    case 'facewear': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      if (st.shape === 'respirator') {
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.12 * hs, 0.075 * hs, 0.08 * hs), primary);
        core.position.set(0, -0.055 * hs, 0.085 * hs);
        g.add(core);
        [-1, 1].forEach((side) => {
          const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * hs, 0.028 * hs, 0.04 * hs, 12), accent);
          filter.rotation.z = Math.PI / 2;
          filter.position.set(side * 0.075 * hs, -0.06 * hs, 0.085 * hs);
          g.add(filter);
        });
      } else {
        const mask = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105 * hs, 0.085 * hs, 0.095 * hs, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
          primary
        );
        mask.position.set(0, -0.055 * hs, 0.022 * hs);
        g.add(mask);
      }
      break;
    }

    case 'eyewear': {
      parent = anchors.headAnchor;
      const hs = m.headScale;
      if (st.shape === 'visor') {
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.195 * hs, 0.048 * hs, 0.065 * hs), primary);
        visor.position.set(0, 0.015 * hs, 0.098 * hs);
        g.add(visor);
      } else if (st.shape === 'goggles') {
        [-1, 1].forEach((side) => {
          const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * hs, 0.032 * hs, 0.028 * hs, 14), primary);
          lens.rotation.x = Math.PI / 2;
          lens.position.set(side * 0.042 * hs, 0.015 * hs, 0.112 * hs);
          g.add(lens);
        });
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.115 * hs, 0.012 * hs, 8, 22), secondary);
        strap.rotation.x = Math.PI / 2;
        strap.position.y = 0.015 * hs;
        g.add(strap);
      } else {
        [-1, 1].forEach((side) => {
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.052 * hs, 0.032 * hs, 0.012 * hs), primary);
          lens.position.set(side * 0.042 * hs, 0.012 * hs, 0.115 * hs);
          g.add(lens);
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03 * hs, 0.008 * hs, 0.012 * hs), accent);
        bridge.position.set(0, 0.018 * hs, 0.115 * hs);
        g.add(bridge);
      }
      break;
    }

    case 'upper_body': {
      parent = anchors.torsoAnchor;
      const shell = new THREE.Mesh(
        new THREE.CylinderGeometry(m.shoulderWidth * 0.49, m.waistWidth * 0.56, 0.56 * m.heightScale, 18),
        primary
      );
      shell.scale.set(1, 1, (m.chestDepth * 1.2) / m.chestWidth);
      shell.position.y = 0.03 * m.heightScale;
      g.add(shell);

      // Collar
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.095 * m.headScale, 0.024, 10, 20),
        secondary
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.3 * m.heightScale;
      g.add(collar);

      // Center chest accent stripe / armor plate
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(m.chestWidth * 0.68, 0.22 * m.heightScale, m.chestDepth * 1.22),
        st.shape === 'tactical_vest' ? secondary : accent
      );
      plate.position.set(0, 0.12 * m.heightScale, 0.005);
      g.add(plate);

      // Sleeves
      const armOffsetX = m.shoulderWidth * 0.52;
      [-1, 1].forEach((side) => {
        const sleeve = new THREE.Mesh(
          new THREE.CapsuleGeometry(m.armRadius * 1.24, 0.24 * m.heightScale, 8, 12),
          st.shape === 'bomber' ? secondary : primary
        );
        sleeve.position.set(side * (armOffsetX + 0.035), 0.08 * m.heightScale, 0);
        sleeve.rotation.z = side * 0.12;
        g.add(sleeve);

        if (st.shape !== 'jersey') {
          const lowerSleeve = new THREE.Mesh(
            new THREE.CapsuleGeometry(m.armRadius * 1.08, 0.2 * m.heightScale, 8, 12),
            primary
          );
          lowerSleeve.position.set(side * (armOffsetX + 0.066), -0.15 * m.heightScale, 0.02);
          lowerSleeve.rotation.z = side * 0.06;
          lowerSleeve.rotation.x = -0.08;
          g.add(lowerSleeve);
        }
      });
      break;
    }

    case 'lower_body': {
      parent = anchors.hipsAnchor;
      const hipOffsetX = m.hipWidth * 0.3;
      const legLen = 0.42 * m.heightScale;
      const waistBand = new THREE.Mesh(
        new THREE.BoxGeometry(m.hipWidth * 1.08, 0.17 * m.heightScale, m.chestDepth * 1.04),
        primary
      );
      g.add(waistBand);

      [-1, 1].forEach((side) => {
        const thigh = new THREE.Mesh(
          new THREE.CapsuleGeometry(m.legRadius * 1.22, legLen * 0.68, 8, 14),
          primary
        );
        thigh.position.set(side * hipOffsetX, -legLen * 0.52, 0);
        g.add(thigh);

        if (st.shape !== 'shorts') {
          const shin = new THREE.Mesh(
            new THREE.CapsuleGeometry(m.legRadius * 1.06, legLen * 0.7, 8, 14),
            primary
          );
          shin.position.set(side * hipOffsetX, -legLen * 1.44, -0.01);
          g.add(shin);

          // Side stripe / cargo pocket
          const detail = new THREE.Mesh(
            new THREE.BoxGeometry(0.025, 0.16 * m.heightScale, 0.09),
            secondary
          );
          detail.position.set(side * (hipOffsetX + m.legRadius * 1.12), -legLen * 0.55, 0);
          g.add(detail);
        }
      });
      break;
    }

    case 'hands': {
      parent = anchors.torsoAnchor;
      const leftGlove = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.125, 0.092),
        primary
      );
      leftGlove.position.copy(anchors.leftHandAnchor.position);
      g.add(leftGlove);

      const rightGlove = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.125, 0.092),
        primary
      );
      rightGlove.position.copy(anchors.rightHandAnchor.position);
      g.add(rightGlove);

      [anchors.leftHandAnchor.position, anchors.rightHandAnchor.position].forEach((pos) => {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.05, 12), accent);
        cuff.position.set(pos.x, pos.y + 0.07, pos.z);
        g.add(cuff);
      });
      break;
    }

    case 'feet': {
      parent = anchors.root;
      [anchors.leftFootAnchor.position, anchors.rightFootAnchor.position].forEach((pos) => {
        const bootH = st.shape === 'boots' ? 0.19 : 0.13;
        const shoe = new THREE.Mesh(
          new THREE.BoxGeometry(m.legRadius * 1.95, bootH, 0.27 * m.heightScale),
          primary
        );
        shoe.position.set(pos.x, bootH * 0.5, pos.z + 0.03);
        g.add(shoe);

        const sole = new THREE.Mesh(
          new THREE.BoxGeometry(m.legRadius * 2.02, 0.035, 0.28 * m.heightScale),
          secondary
        );
        sole.position.set(pos.x, 0.018, pos.z + 0.03);
        g.add(sole);
      });
      break;
    }

    case 'upper_back': {
      parent = anchors.torsoAnchor;
      const backZ = -(m.chestDepth * 0.72 + 0.06);
      if (st.shape === 'wings') {
        [-1, 1].forEach((side) => {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.025), primary);
          wing.position.set(side * 0.28, 0.2 * m.heightScale, backZ - 0.03);
          wing.rotation.z = side * 0.28;
          wing.rotation.y = -side * 0.24;
          g.add(wing);

          const edge = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.032), accent);
          edge.position.set(side * 0.28, 0.3 * m.heightScale, backZ - 0.03);
          edge.rotation.z = side * 0.28;
          edge.rotation.y = -side * 0.24;
          g.add(edge);
        });
      } else if (st.shape === 'twin_blades') {
        [-1, 1].forEach((side) => {
          const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.78, 10), primary);
          sheath.position.set(side * 0.04, 0.12 * m.heightScale, backZ);
          sheath.rotation.z = side * 0.42;
          g.add(sheath);

          const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 10), accent);
          hilt.position.set(side * 0.2, 0.46 * m.heightScale, backZ);
          hilt.rotation.z = side * 0.42;
          g.add(hilt);
        });
      } else {
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), primary);
        pack.position.set(0, 0.12 * m.heightScale, backZ);
        g.add(pack);
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.155), accent);
        latch.position.set(0, 0.2 * m.heightScale, backZ - 0.01);
        g.add(latch);
      }
      break;
    }

    case 'lower_back': {
      parent = anchors.hipsAnchor;
      const backZ = -(m.chestDepth * 0.56 + 0.05);
      if (st.shape === 'canister') {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.22, 14), primary);
        can.rotation.z = Math.PI / 2;
        can.position.set(0, 0.02, backZ);
        g.add(can);
      } else {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.08), primary);
        pouch.position.set(0, 0.02, backZ);
        g.add(pouch);
      }
      break;
    }

    case 'crossbody': {
      parent = anchors.torsoAnchor;
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(m.chestWidth * 0.72, 0.022, 8, 28),
        primary
      );
      strap.scale.set(1.0, 1.32, (m.chestDepth * 1.12) / m.chestWidth);
      strap.position.set(0, 0.08 * m.heightScale, 0);
      strap.rotation.z = 0.62;
      g.add(strap);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.045), accent);
      buckle.position.set(-0.08, 0.08 * m.heightScale, m.chestDepth * 0.66);
      buckle.rotation.z = 0.62;
      g.add(buckle);
      break;
    }

    case 'nails': {
      parent = anchors.torsoAnchor;
      [anchors.leftHandAnchor.position, anchors.rightHandAnchor.position].forEach((pos) => {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.024, 0.08), primary);
        tip.position.set(pos.x, pos.y - 0.05, pos.z);
        g.add(tip);
      });
      break;
    }

    default:
      break;
  }

  enableShadows(g);
  return { parent, object: g };
}
