import * as THREE from 'three';
import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  BALL_SKINS,
  BallSkinId,
  BrickData,
  POWERUP_CATALOG,
  PowerUpType,
  ThemePalette,
} from '../types/game';

export function createArenaFloorTexture(
  floorHex: string,
  gridHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich radial studio gradient
  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, floorHex);
  grad.addColorStop(1, '#090D1A');
  ctx.fillStyle = floorHex;
  ctx.fillRect(0, 0, size, size);

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalAlpha = 1;

  // Architectural primary tile seams
  ctx.strokeStyle = gridHex;
  ctx.lineWidth = 3;
  const step = 128;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Secondary micro-grid
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  for (let i = 64; i < size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Luminous cross-node markers at intersections
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.55;
  for (let x = step; x < size; x += step) {
    for (let y = step; y < size; y += step) {
      ctx.fillRect(x - 5, y - 1.5, 10, 3);
      ctx.fillRect(x - 1.5, y - 5, 3, 10);
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

// Shared beveled brick geometry (unit footprint 1x1, height 0.56)
const brickShape = new THREE.Shape();
{
  const hw = 0.43;
  const hd = 0.43;
  const r = 0.08;
  brickShape.moveTo(-hw + r, -hd);
  brickShape.lineTo(hw - r, -hd);
  brickShape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  brickShape.lineTo(hw, hd - r);
  brickShape.quadraticCurveTo(hw, hd, hw - r, hd);
  brickShape.lineTo(-hw + r, hd);
  brickShape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  brickShape.lineTo(-hw, -hd + r);
  brickShape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
}

export const unitBrickGeo = new THREE.ExtrudeGeometry(brickShape, {
  depth: 0.42,
  bevelEnabled: true,
  bevelThickness: 0.07,
  bevelSize: 0.07,
  bevelSegments: 2,
  curveSegments: 4,
});
unitBrickGeo.rotateX(Math.PI / 2);
unitBrickGeo.center();

export const unitInlayGeo = new THREE.BoxGeometry(0.68, 0.06, 0.24);
export const unitPlateGeo = new THREE.BoxGeometry(0.84, 0.14, 0.78);
export const unitCrackGeo = new THREE.BoxGeometry(0.88, 0.09, 0.16);
export const particleGeo = new THREE.OctahedronGeometry(0.14, 0);
export const laserGeo = new THREE.BoxGeometry(0.14, 0.16, 0.95);
export const shockwaveGeo = new THREE.RingGeometry(0.28, 0.42, 24);
shockwaveGeo.rotateX(-Math.PI / 2);
export const trailOrbGeo = new THREE.SphereGeometry(0.26, 10, 8);

const SHARED_GEOS = new Set<THREE.BufferGeometry>([
  unitBrickGeo,
  unitInlayGeo,
  unitPlateGeo,
  unitCrackGeo,
  particleGeo,
  laserGeo,
  shockwaveGeo,
  trailOrbGeo,
]);

export interface PaddleVisual {
  group: THREE.Group;
  chassis: THREE.Mesh;
  deck: THREE.Mesh;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  coreStrip: THREE.Mesh;
  leftCannon: THREE.Mesh;
  rightCannon: THREE.Mesh;
  leftThruster: THREE.Mesh;
  rightThruster: THREE.Mesh;
  baseWidth: number;
  setWidth: (w: number) => void;
  setLasersVisible: (visible: boolean) => void;
  setAccentColor: (hex: string) => void;
  animate: (time: number) => void;
}

export function createPaddleVisual(
  player: 1 | 2,
  initialWidth: number,
  theme: ThemePalette,
): PaddleVisual {
  const group = new THREE.Group();
  const accentHex = player === 1 ? theme.p1Accent : theme.p2Accent;

  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: '#1E293B',
    roughness: 0.3,
    metalness: 0.85,
    clearcoat: 0.8,
    clearcoatRoughness: 0.15,
  });

  const deckMat = new THREE.MeshPhysicalMaterial({
    color: '#E2E8F0',
    roughness: 0.16,
    metalness: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const wingMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.45,
  });

  const cannonMat = new THREE.MeshStandardMaterial({
    color: '#FF2A85',
    emissive: '#FF2A85',
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.75,
  });

  const thrusterMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.85,
  });

  // 1. Primary sculpted chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1, 0.42, 0.78), chassisMat);
  chassis.position.y = 0.22;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // 2. Top brushed titanium deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1, 0.15, 0.54), deckMat);
  deck.position.y = 0.48;
  deck.castShadow = true;
  group.add(deck);

  // 3 & 4. Sculpted beveled stabilizer endcaps
  const wingGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.54, 8);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.y = 0.27;
  leftWing.castShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.y = 0.27;
  rightWing.castShadow = true;
  group.add(rightWing);

  // 5. Central glowing energy core strip
  const coreStrip = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.18), wingMat);
  coreStrip.position.y = 0.57;
  group.add(coreStrip);

  // 6 & 7. Deployable laser cannons
  const cannonGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.56, 12);
  cannonGeo.rotateX(Math.PI / 2);
  const leftCannon = new THREE.Mesh(cannonGeo, cannonMat);
  leftCannon.position.y = 0.45;
  leftCannon.visible = false;
  group.add(leftCannon);

  const rightCannon = new THREE.Mesh(cannonGeo, cannonMat);
  rightCannon.position.y = 0.45;
  rightCannon.visible = false;
  group.add(rightCannon);

  // 8 & 9. Rear kinetic thruster cones
  const dirSign = player === 1 ? -1 : 1; // Front faces center
  const thrusterGeo = new THREE.ConeGeometry(0.14, 0.42, 10);
  thrusterGeo.rotateX(dirSign * (Math.PI / 2));

  const leftThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  leftThruster.position.set(-0.7, 0.22, -dirSign * 0.54);
  group.add(leftThruster);

  const rightThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  rightThruster.position.set(0.7, 0.22, -dirSign * 0.54);
  group.add(rightThruster);

  const setWidth = (w: number) => {
    const innerSpan = Math.max(0.6, w - 0.52);
    chassis.scale.x = innerSpan;
    deck.scale.x = Math.max(0.4, innerSpan - 0.1);
    coreStrip.scale.x = Math.max(0.35, innerSpan * 0.52);
    leftWing.position.x = -w / 2 + 0.2;
    rightWing.position.x = w / 2 - 0.2;
    leftCannon.position.set(-w / 2 + 0.36, 0.45, dirSign * 0.34);
    rightCannon.position.set(w / 2 - 0.36, 0.45, dirSign * 0.34);
    leftThruster.position.x = -w / 2 + 0.55;
    rightThruster.position.x = w / 2 - 0.55;
  };

  setWidth(initialWidth);

  return {
    group,
    chassis,
    deck,
    leftWing,
    rightWing,
    coreStrip,
    leftCannon,
    rightCannon,
    leftThruster,
    rightThruster,
    baseWidth: initialWidth,
    setWidth,
    setLasersVisible: (visible: boolean) => {
      leftCannon.visible = visible;
      rightCannon.visible = visible;
    },
    setAccentColor: (hex: string) => {
      wingMat.color.set(hex);
      wingMat.emissive.set(hex);
      thrusterMat.color.set(hex);
    },
    animate: (time: number) => {
      const pulse = 0.85 + Math.sin(time * 18 + player) * 0.25;
      leftThruster.scale.set(1, 1, pulse);
      rightThruster.scale.set(1, 1, pulse);
    },
  };
}

export interface BallVisual {
  group: THREE.Group;
  spinRoot: THREE.Group;
  fireShell: THREE.Mesh;
  glowColor: string;
  setFireMode: (active: boolean) => void;
}

export function createBallVisual(skinId: BallSkinId, radius: number): BallVisual {
  const skin = BALL_SKINS[skinId];
  const group = new THREE.Group();
  const spinRoot = new THREE.Group();
  group.add(spinRoot);

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: skin.primaryColor,
    roughness: skinId === 'OBSIDIAN_VOLT' ? 0.38 : 0.12,
    metalness: skinId === 'CRYSTAL_PRISM' ? 0.2 : 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    emissive: skin.emissiveColor,
    emissiveIntensity: 1.35,
    roughness: 0.18,
    metalness: 0.6,
  });

  if (skinId === 'PLASMA_CORE') {
    const inner = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.68, 24, 18), accentMat);
    inner.castShadow = true;
    spinRoot.add(inner);

    const cage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(radius * 1.02, 1),
      new THREE.MeshStandardMaterial({
        color: '#E0F2FE',
        emissive: skin.emissiveColor,
        emissiveIntensity: 0.45,
        wireframe: true,
        roughness: 0.18,
        metalness: 0.9,
      }),
    );
    spinRoot.add(cage);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.06, radius * 0.1, 12, 28),
      primaryMat,
    );
    ring.rotation.x = Math.PI / 3;
    spinRoot.add(ring);
  } else if (skinId === 'SOLAR_GOLD') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.82, 26, 20), primaryMat);
    core.castShadow = true;
    spinRoot.add(core);

    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.05, radius * 0.11, 12, 30),
      accentMat,
    );
    spinRoot.add(ringA);

    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.05, radius * 0.09, 12, 30),
      primaryMat,
    );
    ringB.rotation.y = Math.PI / 2;
    spinRoot.add(ringB);
  } else if (skinId === 'CRYSTAL_PRISM') {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(radius * 0.98, 0),
      new THREE.MeshPhysicalMaterial({
        color: skin.primaryColor,
        emissive: skin.emissiveColor,
        emissiveIntensity: 0.55,
        roughness: 0.06,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      }),
    );
    gem.castShadow = true;
    spinRoot.add(gem);

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, radius * 0.1, 10, 6),
      accentMat,
    );
    collar.rotation.x = Math.PI / 2;
    spinRoot.add(collar);
  } else if (skinId === 'OBSIDIAN_VOLT') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 24, 18), primaryMat);
    core.castShadow = true;
    spinRoot.add(core);

    const band1 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.97, radius * 0.12, 12, 28),
      accentMat,
    );
    band1.rotation.x = Math.PI / 4;
    spinRoot.add(band1);

    const band2 = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.97, radius * 0.12, 12, 28),
      accentMat,
    );
    band2.rotation.y = Math.PI / 4;
    spinRoot.add(band2);
  } else if (skinId === 'NEBULA_ORBIT') {
    const planet = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 24, 20), primaryMat);
    planet.castShadow = true;
    spinRoot.add(planet);

    const saturnRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.22, radius * 0.1, 10, 30),
      accentMat,
    );
    saturnRing.rotation.x = Math.PI * 0.38;
    saturnRing.rotation.y = Math.PI * 0.15;
    spinRoot.add(saturnRing);

    const moon = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.25, 12, 12), accentMat);
    moon.position.set(radius * 1.22, 0, 0);
    saturnRing.add(moon);
  } else {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.92, 26, 20), primaryMat);
    sphere.castShadow = true;
    spinRoot.add(sphere);

    const equator = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.96, radius * 0.1, 10, 28),
      accentMat,
    );
    equator.rotation.x = Math.PI / 2;
    spinRoot.add(equator);
  }

  const fireShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius * 1.32, 1),
    new THREE.MeshStandardMaterial({
      color: '#FF7A00',
      emissive: '#FF5500',
      emissiveIntensity: 1.85,
      transparent: true,
      opacity: 0.58,
      roughness: 0.18,
    }),
  );
  fireShell.visible = false;
  group.add(fireShell);

  return {
    group,
    spinRoot,
    fireShell,
    glowColor: skin.emissiveColor,
    setFireMode: (active: boolean) => {
      fireShell.visible = active;
    },
  };
}

export interface BrickVisual {
  group: THREE.Group;
  body: THREE.Mesh;
  armorPlate?: THREE.Mesh;
  crackGlow?: THREE.Mesh;
  setDamaged: () => void;
  flash: () => void;
}

export function createBrickVisual(brick: BrickData): BrickVisual {
  const group = new THREE.Group();
  group.position.set(brick.x, 0.28, brick.z);

  const isArmored = brick.maxHp === 2;
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: brick.color,
    emissive: brick.color,
    emissiveIntensity: isArmored ? 0.08 : 0.22,
    roughness: isArmored ? 0.2 : 0.22,
    metalness: isArmored ? 0.88 : 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });

  const body = new THREE.Mesh(unitBrickGeo, baseMat);
  body.scale.set(brick.w, 1, brick.d);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Luminous energy inlay channel on top of every brick
  const inlayMat = new THREE.MeshStandardMaterial({
    color: isArmored ? '#00E5FF' : '#FFFFFF',
    emissive: isArmored ? '#00E5FF' : brick.color,
    emissiveIntensity: isArmored ? 0.9 : 0.85,
    roughness: 0.15,
    metalness: 0.4,
  });
  const inlay = new THREE.Mesh(unitInlayGeo, inlayMat);
  inlay.scale.set(brick.w, 1, brick.d);
  inlay.position.y = 0.27;
  group.add(inlay);

  let armorPlate: THREE.Mesh | undefined;
  let crackGlow: THREE.Mesh | undefined;

  if (isArmored) {
    const plateMat = new THREE.MeshPhysicalMaterial({
      color: '#F1F5F9',
      roughness: 0.14,
      metalness: 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    armorPlate = new THREE.Mesh(unitPlateGeo, plateMat);
    armorPlate.scale.set(brick.w, 1, brick.d);
    armorPlate.position.y = 0.32;
    armorPlate.castShadow = true;
    group.add(armorPlate);

    const crackMat = new THREE.MeshStandardMaterial({
      color: '#FFB800',
      emissive: '#FF7A00',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    crackGlow = new THREE.Mesh(unitCrackGeo, crackMat);
    crackGlow.scale.set(brick.w, 1, brick.d);
    crackGlow.position.y = 0.3;
    crackGlow.rotation.y = 0.24;
    crackGlow.visible = false;
    group.add(crackGlow);
  }

  return {
    group,
    body,
    armorPlate,
    crackGlow,
    setDamaged: () => {
      if (armorPlate) armorPlate.visible = false;
      if (crackGlow) crackGlow.visible = true;
      baseMat.color.set('#64748B');
      baseMat.emissive.set('#FF7A00');
      baseMat.emissiveIntensity = 0.35;
    },
    flash: () => {
      baseMat.emissive.set('#FFFFFF');
      baseMat.emissiveIntensity = 0.75;
      window.setTimeout(() => {
        if (isArmored && brick.hp === 1) {
          baseMat.emissive.set('#FF7A00');
          baseMat.emissiveIntensity = 0.35;
        } else {
          baseMat.emissive.set(brick.color);
          baseMat.emissiveIntensity = isArmored ? 0.08 : 0.22;
        }
      }, 65);
    },
  };
}

export function createCapsuleVisual(type: PowerUpType): THREE.Group {
  const meta = POWERUP_CATALOG[type];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: meta.color,
    emissive: meta.color,
    emissiveIntensity: 0.95,
    roughness: 0.16,
    metalness: 0.4,
    clearcoat: 1.0,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    emissive: meta.color,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.85,
  });

  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.56, 8, 16), bodyMat);
  core.rotation.z = Math.PI / 2;
  core.castShadow = true;
  group.add(core);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 10, 24), capMat);
  ring.rotation.y = Math.PI / 2;
  group.add(ring);

  return group;
}

export interface ArenaScenery {
  group: THREE.Group;
  applyTheme: (theme: ThemePalette) => void;
  animate: (time: number) => void;
}

export function createArenaScenery(initialTheme: ThemePalette): ArenaScenery {
  const group = new THREE.Group();

  const pylonMat = new THREE.MeshPhysicalMaterial({
    color: initialTheme.railColor,
    roughness: 0.26,
    metalness: 0.85,
    clearcoat: 0.7,
  });

  const crystalMat = new THREE.MeshStandardMaterial({
    color: initialTheme.railTrimColor,
    emissive: initialTheme.railTrimColor,
    emissiveIntensity: 1.35,
    roughness: 0.12,
    metalness: 0.4,
  });

  const glassBarrierMat = new THREE.MeshPhysicalMaterial({
    color: initialTheme.railTrimColor,
    emissive: initialTheme.railTrimColor,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
  });

  const centerRingMat = new THREE.MeshBasicMaterial({
    color: initialTheme.floorAccentColor,
    transparent: true,
    opacity: 0.35,
  });

  // Holographic center-court emblem rings on floor
  const outerCenterRing = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.65, 48), centerRingMat);
  outerCenterRing.rotation.x = -Math.PI / 2;
  outerCenterRing.position.y = 0.012;
  group.add(outerCenterRing);

  const innerCenterRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 1.9, 36), centerRingMat);
  innerCenterRing.rotation.x = -Math.PI / 2;
  innerCenterRing.position.y = 0.012;
  group.add(innerCenterRing);

  // Translucent energy side glass barriers above side rails
  const barrierGeo = new THREE.BoxGeometry(0.08, 0.55, ARENA_HALF_D * 2 + 0.6);
  const leftBarrier = new THREE.Mesh(barrierGeo, glassBarrierMat);
  leftBarrier.position.set(-ARENA_HALF_W - 0.12, 1.25, 0);
  group.add(leftBarrier);

  const rightBarrier = new THREE.Mesh(barrierGeo, glassBarrierMat);
  rightBarrier.position.set(ARENA_HALF_W + 0.12, 1.25, 0);
  group.add(rightBarrier);

  // Four sculpted corner architectural pylons with floating spinning crystals
  const crystals: THREE.Mesh[] = [];
  const pylonBaseGeo = new THREE.CylinderGeometry(0.62, 0.88, 1.9, 8);
  const pylonCollarGeo = new THREE.TorusGeometry(0.68, 0.08, 8, 20);
  const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);

  const corners: Array<[number, number]> = [
    [-ARENA_HALF_W - 1.35, -ARENA_HALF_D - 0.95],
    [ARENA_HALF_W + 1.35, -ARENA_HALF_D - 0.95],
    [-ARENA_HALF_W - 1.35, ARENA_HALF_D + 0.95],
    [ARENA_HALF_W + 1.35, ARENA_HALF_D + 0.95],
  ];

  for (const [cx, cz] of corners) {
    const pylon = new THREE.Mesh(pylonBaseGeo, pylonMat);
    pylon.position.set(cx, 0.95, cz);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    group.add(pylon);

    const collar = new THREE.Mesh(pylonCollarGeo, crystalMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(cx, 1.88, cz);
    group.add(collar);

    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.set(cx, 2.75, cz);
    group.add(crystal);
    crystals.push(crystal);
  }

  // Outer floating horizon accent bars for stronger 3D perspective depth
  const sideFrameGeo = new THREE.BoxGeometry(0.24, 0.24, ARENA_HALF_D * 2 + 2.2);
  const leftOuterBar = new THREE.Mesh(sideFrameGeo, crystalMat);
  leftOuterBar.position.set(-ARENA_HALF_W - 1.35, 0.18, 0);
  group.add(leftOuterBar);

  const rightOuterBar = new THREE.Mesh(sideFrameGeo, crystalMat);
  rightOuterBar.position.set(ARENA_HALF_W + 1.35, 0.18, 0);
  group.add(rightOuterBar);

  return {
    group,
    applyTheme: (theme: ThemePalette) => {
      pylonMat.color.set(theme.railColor);
      crystalMat.color.set(theme.railTrimColor);
      crystalMat.emissive.set(theme.railTrimColor);
      glassBarrierMat.color.set(theme.railTrimColor);
      glassBarrierMat.emissive.set(theme.railTrimColor);
      centerRingMat.color.set(theme.floorAccentColor);
    },
    animate: (time: number) => {
      for (let i = 0; i < crystals.length; i++) {
        const c = crystals[i];
        c.rotation.y = time * 1.6 + i * 0.8;
        c.position.y = 2.75 + Math.sin(time * 2.4 + i * 1.4) * 0.18;
      }
      const ringPulse = 1 + Math.sin(time * 2.2) * 0.025;
      outerCenterRing.scale.set(ringPulse, ringPulse, 1);
    },
  };
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry && !SHARED_GEOS.has(mesh.geometry)) {
        mesh.geometry.dispose();
      }
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else if (mesh.material) {
        mesh.material.dispose();
      }
    }
  });
}
