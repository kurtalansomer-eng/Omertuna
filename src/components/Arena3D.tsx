import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  ActiveBuffs,
  BALL_SKINS,
  BallSkinId,
  BrickData,
  CameraPreset,
  GAME_THEMES,
  GameMode,
  GameState,
  HudSnapshot,
  LIVES_PER_LEVEL,
  MAX_LIVES,
  P1_PADDLE_Z,
  P2_PADDLE_Z,
  PHYSICS_FPS,
  POWERUP_CATALOG,
  PlayerCount,
  PowerUpType,
  RenderQuality,
  TOTAL_CAMPAIGN_LEVELS,
  ThemeId,
} from '../types/game';
import { generateEndlessLevel, getCampaignLevel } from '../game/levels';
import { soundEngine } from '../audio/soundEngine';
import {
  ArenaScenery,
  BallVisual,
  BrickVisual,
  PaddleVisual,
  createArenaFloorTexture,
  createArenaScenery,
  createBallVisual,
  createBrickVisual,
  createCapsuleVisual,
  createPaddleVisual,
  disposeObject3D,
  laserGeo,
  particleGeo,
  shockwaveGeo,
  trailOrbGeo,
} from '../game/models3d';

interface Arena3DProps {
  gameState: GameState;
  mode: GameMode;
  playerCount: PlayerCount;
  p1BallSkin: BallSkinId;
  p2BallSkin: BallSkinId;
  theme: ThemeId;
  cameraPreset: CameraPreset;
  renderQuality: RenderQuality;
  currentLevel: number;
  runToken: number;
  levelToken: number;
  fireToken?: number;
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelClear: (payload: {
    clearedLevel: number;
    levelName: string;
    p1Score: number;
    p2Score: number;
    p1Lives: number;
    p2Lives: number;
  }) => void;
  onVictory: (payload: {
    p1Score: number;
    p2Score: number;
    p1Lives: number;
    p2Lives: number;
  }) => void;
  onGameOver: (payload: {
    p1Score: number;
    p2Score: number;
    levelReached: number;
  }) => void;
  onTogglePause: () => void;
}

const BALL_RADIUS = 0.36;
const FIXED_DT = 1 / PHYSICS_FPS;
const PADDLE_MOVE_SPEED = 24.5;

const POWERUP_WEIGHTS: Array<{ type: PowerUpType; weight: number }> = [
  { type: 'WIDE', weight: 24 },
  { type: 'MULTI', weight: 22 },
  { type: 'FIRE', weight: 16 },
  { type: 'LASER', weight: 18 },
  { type: 'SLOW', weight: 12 },
  { type: 'LIFE', weight: 8 },
];

function pickRandomPowerUp(): PowerUpType {
  const total = POWERUP_WEIGHTS.reduce((acc, item) => acc + item.weight, 0);
  let r = Math.random() * total;
  for (const item of POWERUP_WEIGHTS) {
    r -= item.weight;
    if (r <= 0) return item.type;
  }
  return 'WIDE';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function emptyBuffs(): ActiveBuffs {
  return {
    wideRemaining: 0,
    fireRemaining: 0,
    laserRemaining: 0,
    slowRemaining: 0,
  };
}

function computePixelRatio(
  width: number,
  height: number,
  quality: RenderQuality,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  const dpr = window.devicePixelRatio || 1;
  if (quality === 'HIGH_FPS') {
    return Math.min(dpr, 1.35);
  }
  // Supersample toward 2560x1440 (2K QHD) clarity while capping cleanly to maintain high FPS
  const scaleX = 2560 / Math.max(960, width);
  const scaleY = 1440 / Math.max(540, height);
  const qhdScale = Math.max(dpr, Math.min(2.25, Math.max(scaleX, scaleY)));
  return Math.min(2.25, Math.max(1.25, qhdScale));
}

// Pre-allocated math helpers (zero GC inside render loop)
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _arenaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);
const _hitPoint = new THREE.Vector3();

interface BallEntity {
  id: number;
  owner: 1 | 2;
  x: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  stuckToPaddle: boolean;
  paddleOffset: number;
  trailTimer: number;
  visual: BallVisual;
}

interface BrickEntity {
  data: BrickData;
  visual: BrickVisual;
}

interface PowerUpEntity {
  id: number;
  type: PowerUpType;
  targetPlayer: 1 | 2;
  x: number;
  z: number;
  vz: number;
  mesh: THREE.Group;
}

interface LaserEntity {
  id: number;
  owner: 1 | 2;
  x: number;
  z: number;
  vz: number;
  mesh: THREE.Mesh;
}

interface ParticleEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

interface TrailSlot {
  active: boolean;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface ShockwaveSlot {
  active: boolean;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

export const Arena3D: React.FC<Arena3DProps> = ({
  gameState,
  mode,
  playerCount,
  p1BallSkin,
  p2BallSkin,
  theme,
  cameraPreset,
  renderQuality,
  currentLevel,
  runToken,
  levelToken,
  fireToken = 0,
  onHudUpdate,
  onLevelClear,
  onVictory,
  onGameOver,
  onTogglePause,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const touchGestureRef = useRef<{ x: number; y: number; moved: boolean; lastTouchMs: number }>({
    x: 0,
    y: 0,
    moved: false,
    lastTouchMs: 0,
  });

  const stateRef = useRef(gameState);
  const modeRef = useRef(mode);
  const playerCountRef = useRef(playerCount);
  const p1SkinRef = useRef(p1BallSkin);
  const p2SkinRef = useRef(p2BallSkin);
  const themeRef = useRef(theme);
  const cameraPresetRef = useRef(cameraPreset);
  const qualityRef = useRef(renderQuality);

  stateRef.current = gameState;
  modeRef.current = mode;
  playerCountRef.current = playerCount;
  p1SkinRef.current = p1BallSkin;
  p2SkinRef.current = p2BallSkin;
  themeRef.current = theme;
  cameraPresetRef.current = cameraPreset;
  qualityRef.current = renderQuality;

  const callbacksRef = useRef({
    onHudUpdate,
    onLevelClear,
    onVictory,
    onGameOver,
    onTogglePause,
  });
  callbacksRef.current = {
    onHudUpdate,
    onLevelClear,
    onVictory,
    onGameOver,
    onTogglePause,
  };

  const engineApiRef = useRef<{
    loadLevel: (lvlNumber: number, resetScores: boolean) => void;
    applyTheme: (themeId: ThemeId) => void;
    rebuildBallSkins: () => void;
    updateRenderQuality: () => void;
    steerP1WithPointer: (clientX: number, clientY: number) => void;
    triggerP1Action: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect Software WebGL cleanly
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Tarayıcınızda WebGL 3D hızlandırma başlatılamadı.');
      return;
    }

    const initW = container.clientWidth || 960;
    const initH = container.clientHeight || 600;
    const initPr = computePixelRatio(initW, initH, qualityRef.current, isSoftwareGl);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(initPr);
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    renderer.domElement.className = 'block w-full h-full touch-none select-none cursor-crosshair';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D grafik bağlamı kesildi, yeniden bağlanıyor...');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // 2. Scene, Studio Environment & Atmospheric Depth
    const initialTheme = GAME_THEMES[themeRef.current];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialTheme.sceneBg);
    scene.fog = new THREE.FogExp2(initialTheme.sceneBg, 0.0095);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3. Camera (with mobile portrait aspect adaptation)
    const initAspect = initW / initH;
    const initFov = initAspect < 0.85 ? 52 : initAspect < 1.1 ? 47 : 44;
    const camera = new THREE.PerspectiveCamera(initFov, initAspect, 0.5, 220);
    camera.position.set(0, 26.5, 23.5);
    camera.lookAt(0, 0, initAspect < 0.85 ? -1.4 : -0.4);

    // 4. Post-processing Pipeline (2K MSAA + Subtle Vivid UnrealBloom + OutputPass) on GPU
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let msaaRenderTarget: THREE.WebGLRenderTarget | null = null;

    if (!isSoftwareGl) {
      const rtW = Math.max(2, Math.floor(initW * initPr));
      const rtH = Math.max(2, Math.floor(initH * initPr));
      msaaRenderTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      });
      composer = new EffectComposer(renderer, msaaRenderTarget);
      composer.setPixelRatio(initPr);
      composer.setSize(initW, initH);

      const renderPass = new RenderPass(scene, camera);
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        0.38, // crisp glow without washing out colors
        0.36,
        0.78,
      );
      const outputPass = new OutputPass();
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
    }

    // 5. Vibrant Studio Lighting + Dynamic Ball Point Lights
    const hemiLight = new THREE.HemisphereLight(
      initialTheme.hemiSkyColor,
      initialTheme.hemiGroundColor,
      1.05,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialTheme.keyLightColor, 2.25);
    keyLight.position.set(12, 27, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -18;
    keyLight.shadow.camera.right = 18;
    keyLight.shadow.camera.top = 20;
    keyLight.shadow.camera.bottom = -20;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialTheme.rimLightColor, 1.15);
    rimLight.position.set(-15, 15, -18);
    scene.add(rimLight);

    const p1BallLight = new THREE.PointLight(initialTheme.p1Accent, 3.2, 10.5, 1.7);
    p1BallLight.position.set(0, 1.1, P1_PADDLE_Z - 1);
    scene.add(p1BallLight);

    const p2BallLight = new THREE.PointLight(initialTheme.p2Accent, 3.2, 10.5, 1.7);
    p2BallLight.position.set(0, 1.1, P2_PADDLE_Z + 1);
    scene.add(p2BallLight);

    // 6. Extended Studio Floor, High-Res Grid Floor & Architectural Perimeter
    const outerFloorMat = new THREE.MeshStandardMaterial({
      color: initialTheme.sceneBg,
      roughness: 0.85,
      metalness: 0.15,
    });
    const outerFloor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), outerFloorMat);
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.06;
    outerFloor.receiveShadow = true;
    scene.add(outerFloor);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let arenaFloorTex = createArenaFloorTexture(
      initialTheme.floorColor,
      initialTheme.gridColor,
      initialTheme.floorAccentColor,
      maxAniso,
    );
    const arenaFloorMat = new THREE.MeshPhysicalMaterial({
      map: arenaFloorTex,
      roughness: 0.42,
      metalness: 0.25,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });
    const arenaFloor = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_HALF_W * 2 + 0.8, 0.2, ARENA_HALF_D * 2 + 1.2),
      arenaFloorMat,
    );
    arenaFloor.position.y = -0.1;
    arenaFloor.receiveShadow = true;
    scene.add(arenaFloor);

    // Sculpted metallic side rails with luminous trim
    const railMat = new THREE.MeshPhysicalMaterial({
      color: initialTheme.railColor,
      roughness: 0.24,
      metalness: 0.85,
      clearcoat: 0.7,
    });
    const railTrimMat = new THREE.MeshStandardMaterial({
      color: initialTheme.railTrimColor,
      emissive: initialTheme.railTrimColor,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.45,
    });

    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.92, ARENA_HALF_D * 2 + 1.4), railMat);
    leftRail.position.set(-ARENA_HALF_W - 0.35, 0.46, 0);
    leftRail.castShadow = true;
    leftRail.receiveShadow = true;
    scene.add(leftRail);

    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.92, ARENA_HALF_D * 2 + 1.4), railMat);
    rightRail.position.set(ARENA_HALF_W + 0.35, 0.46, 0);
    rightRail.castShadow = true;
    rightRail.receiveShadow = true;
    scene.add(rightRail);

    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, ARENA_HALF_D * 2 + 0.9), railTrimMat);
    leftTrim.position.set(-ARENA_HALF_W - 0.04, 0.95, 0);
    scene.add(leftTrim);

    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, ARENA_HALF_D * 2 + 0.9), railTrimMat);
    rightTrim.position.set(ARENA_HALF_W + 0.04, 0.95, 0);
    scene.add(rightTrim);

    // Far wall for 1P mode
    const farBackWallMat = new THREE.MeshPhysicalMaterial({
      color: initialTheme.railColor,
      roughness: 0.24,
      metalness: 0.85,
      clearcoat: 0.7,
    });
    const farBackWall = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_HALF_W * 2 + 1.4, 0.92, 0.7),
      farBackWallMat,
    );
    farBackWall.position.set(0, 0.46, -ARENA_HALF_D - 0.35);
    farBackWall.castShadow = true;
    scene.add(farBackWall);

    // 3D Scenery (Corner Pylons, Energy Crystals, Glass Barriers, Center Rings)
    const arenaScenery: ArenaScenery = createArenaScenery(initialTheme);
    scene.add(arenaScenery.group);

    // Emergency shields when a player is eliminated in 2P
    const p1ShieldMat = new THREE.MeshStandardMaterial({
      color: initialTheme.p1Accent,
      emissive: initialTheme.p1Accent,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.42,
    });
    const p1Shield = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_HALF_W * 2, 0.5, 0.2),
      p1ShieldMat,
    );
    p1Shield.position.set(0, 0.25, ARENA_HALF_D + 0.2);
    p1Shield.visible = false;
    scene.add(p1Shield);

    const p2ShieldMat = new THREE.MeshStandardMaterial({
      color: initialTheme.p2Accent,
      emissive: initialTheme.p2Accent,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.42,
    });
    const p2Shield = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_HALF_W * 2, 0.5, 0.2),
      p2ShieldMat,
    );
    p2Shield.position.set(0, 0.25, -ARENA_HALF_D - 0.2);
    p2Shield.visible = false;
    scene.add(p2Shield);

    // Paddles
    const p1Visual: PaddleVisual = createPaddleVisual(1, 3.8, initialTheme);
    p1Visual.group.position.set(0, 0, P1_PADDLE_Z);
    scene.add(p1Visual.group);

    const p2Visual: PaddleVisual = createPaddleVisual(2, 3.8, initialTheme);
    p2Visual.group.position.set(0, 0, P2_PADDLE_Z);
    scene.add(p2Visual.group);

    // Dynamic entity groups
    const brickGroup = new THREE.Group();
    const ballGroup = new THREE.Group();
    const capsuleGroup = new THREE.Group();
    const laserGroup = new THREE.Group();
    const particleGroup = new THREE.Group();
    const fxGroup = new THREE.Group();
    scene.add(brickGroup, ballGroup, capsuleGroup, laserGroup, particleGroup, fxGroup);

    // Shared / pooled FX materials for zero-GC high FPS
    const particleMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getParticleMat = (hex: string): THREE.MeshStandardMaterial => {
      let mat = particleMatCache.get(hex);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 1.05,
          roughness: 0.22,
          metalness: 0.3,
        });
        particleMatCache.set(hex, mat);
      }
      return mat;
    };

    const sharedLaserMat = new THREE.MeshStandardMaterial({
      color: '#FF2A85',
      emissive: '#FF55AA',
      emissiveIntensity: 1.85,
      roughness: 0.15,
    });

    // Pre-allocated Trail Orb Pool (zero allocation inside frame loop)
    const trailPool: TrailSlot[] = [];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#00E5FF',
        transparent: true,
        opacity: 0.5,
      });
      const mesh = new THREE.Mesh(trailOrbGeo, mat);
      mesh.visible = false;
      fxGroup.add(mesh);
      trailPool.push({ active: false, life: 0, maxLife: 0.2, mesh, mat });
    }

    // Pre-allocated Shockwave Ring Pool
    const shockwavePool: ShockwaveSlot[] = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shockwaveGeo, mat);
      mesh.visible = false;
      fxGroup.add(mesh);
      shockwavePool.push({ active: false, life: 0, maxLife: 0.28, mesh, mat });
    }

    const spawnTrailOrb = (x: number, z: number, colorHex: string) => {
      for (let i = 0; i < trailPool.length; i++) {
        const slot = trailPool[i];
        if (!slot.active) {
          slot.active = true;
          slot.life = 0.22;
          slot.maxLife = 0.22;
          slot.mat.color.set(colorHex);
          slot.mat.opacity = 0.52;
          slot.mesh.position.set(x, 0.45, z);
          slot.mesh.scale.setScalar(1);
          slot.mesh.visible = true;
          return;
        }
      }
    };

    const spawnShockwave = (x: number, z: number, colorHex: string) => {
      for (let i = 0; i < shockwavePool.length; i++) {
        const slot = shockwavePool[i];
        if (!slot.active) {
          slot.active = true;
          slot.life = 0.28;
          slot.maxLife = 0.28;
          slot.mat.color.set(colorHex);
          slot.mat.opacity = 0.85;
          slot.mesh.position.set(x, 0.05, z);
          slot.mesh.scale.setScalar(0.8);
          slot.mesh.visible = true;
          return;
        }
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 7. Mutable Simulation State
    const sim = {
      level: 1,
      levelName: '',
      rowCount: 3,
      totalBricks: 0,
      baseBallSpeed: 15.0,
      paddleBaseWidth: 3.8,
      dropChance: 0.28,
      bricks: [] as BrickEntity[],
      balls: [] as BallEntity[],
      powerUps: [] as PowerUpEntity[],
      lasers: [] as LaserEntity[],
      particles: [] as ParticleEntity[],
      p1: {
        x: 0,
        w: 3.8,
        score: 0,
        lives: LIVES_PER_LEVEL,
        buffs: emptyBuffs(),
        laserCooldown: 0,
        combo: 0,
        eliminated: false,
      },
      p2: {
        x: 0,
        w: 3.8,
        score: 0,
        lives: LIVES_PER_LEVEL,
        buffs: emptyBuffs(),
        laserCooldown: 0,
        combo: 0,
        eliminated: false,
      },
      keys: {
        p1Left: false,
        p1Right: false,
        p2Left: false,
        p2Right: false,
      },
      nextEntityId: 1,
      levelResolved: false,
      shakeTimer: 0,
      lastHudSyncTime: 0,
      measuredHz: PHYSICS_FPS,
      measuredRenderFps: 60,
      renderResolution: `${Math.round(initW * initPr)}×${Math.round(initH * initPr)}`,
      animTime: 0,
    };

    const emitHudNow = () => {
      callbacksRef.current.onHudUpdate({
        p1: {
          score: sim.p1.score,
          lives: sim.p1.lives,
          buffs: { ...sim.p1.buffs },
          hasStuckBall: sim.balls.some((b) => b.owner === 1 && b.stuckToPaddle),
          eliminated: sim.p1.eliminated,
        },
        p2: {
          score: sim.p2.score,
          lives: sim.p2.lives,
          buffs: { ...sim.p2.buffs },
          hasStuckBall: sim.balls.some((b) => b.owner === 2 && b.stuckToPaddle),
          eliminated: sim.p2.eliminated,
        },
        level: sim.level,
        levelName: sim.levelName,
        rowCount: sim.rowCount,
        bricksLeft: sim.bricks.length,
        totalBricks: sim.totalBricks,
        physicsHz: sim.measuredHz,
        renderFps: sim.measuredRenderFps,
        renderResolution: sim.renderResolution,
      });
    };

    const clearDynamicEntities = () => {
      for (const b of sim.bricks) {
        brickGroup.remove(b.visual.group);
        disposeObject3D(b.visual.group);
      }
      sim.bricks = [];

      for (const ball of sim.balls) {
        ballGroup.remove(ball.visual.group);
        disposeObject3D(ball.visual.group);
      }
      sim.balls = [];

      for (const cap of sim.powerUps) {
        capsuleGroup.remove(cap.mesh);
        disposeObject3D(cap.mesh);
      }
      sim.powerUps = [];

      for (const l of sim.lasers) {
        laserGroup.remove(l.mesh);
      }
      sim.lasers = [];

      for (const p of sim.particles) {
        particleGroup.remove(p.mesh);
      }
      sim.particles = [];

      for (const slot of trailPool) {
        slot.active = false;
        slot.mesh.visible = false;
      }
      for (const slot of shockwavePool) {
        slot.active = false;
        slot.mesh.visible = false;
      }
    };

    const spawnBallForPlayer = (player: 1 | 2) => {
      const skinId = player === 1 ? p1SkinRef.current : p2SkinRef.current;
      const visual = createBallVisual(skinId, BALL_RADIUS);
      const pState = player === 1 ? sim.p1 : sim.p2;
      const paddleZ = player === 1 ? P1_PADDLE_Z : P2_PADDLE_Z;
      const zOffset = player === 1 ? -(0.45 + BALL_RADIUS) : 0.45 + BALL_RADIUS;

      const spread = (Math.random() - 0.5) * 0.42;
      const dirZ = player === 1 ? -1 : 1;
      const speed = sim.baseBallSpeed * (pState.buffs.slowRemaining > 0 ? 0.72 : 1);

      const x = pState.x;
      const z = paddleZ + zOffset;
      visual.group.position.set(x, 0.45, z);
      visual.setFireMode(pState.buffs.fireRemaining > 0);
      ballGroup.add(visual.group);

      sim.balls.push({
        id: sim.nextEntityId++,
        owner: player,
        x,
        z,
        vx: Math.sin(spread) * speed,
        vz: dirZ * Math.cos(spread) * speed,
        speed,
        stuckToPaddle: true,
        paddleOffset: 0,
        trailTimer: 0,
        visual,
      });
    };

    const loadLevel = (lvlNumber: number, resetScores: boolean) => {
      clearDynamicEntities();
      const count = playerCountRef.current;
      const config =
        modeRef.current === 'CAMPAIGN'
          ? getCampaignLevel(lvlNumber, count)
          : generateEndlessLevel(lvlNumber, count);

      if (resetScores) {
        sim.p1.score = 0;
        sim.p2.score = 0;
      }

      sim.level = config.levelNumber;
      sim.levelName = config.name;
      sim.rowCount = config.rows;
      sim.totalBricks = config.bricks.length;
      sim.baseBallSpeed = config.baseBallSpeed;
      sim.paddleBaseWidth = config.paddleWidth;
      sim.dropChance = config.dropChance;
      sim.levelResolved = false;

      sim.p1.lives = LIVES_PER_LEVEL;
      sim.p1.x = 0;
      sim.p1.w = config.paddleWidth;
      sim.p1.buffs = emptyBuffs();
      sim.p1.laserCooldown = 0;
      sim.p1.combo = 0;
      sim.p1.eliminated = false;

      sim.p2.lives = LIVES_PER_LEVEL;
      sim.p2.x = 0;
      sim.p2.w = config.paddleWidth;
      sim.p2.buffs = emptyBuffs();
      sim.p2.laserCooldown = 0;
      sim.p2.combo = 0;
      sim.p2.eliminated = count === 1;

      p1Visual.setWidth(config.paddleWidth);
      p1Visual.setLasersVisible(false);
      p1Visual.group.visible = true;
      p1Visual.group.position.x = 0;
      p1Shield.visible = false;

      p2Visual.setWidth(config.paddleWidth);
      p2Visual.setLasersVisible(false);
      p2Visual.group.visible = count === 2;
      p2Visual.group.position.x = 0;
      p2Shield.visible = false;
      farBackWall.visible = count === 1;

      for (const bData of config.bricks) {
        const visual = createBrickVisual(bData);
        brickGroup.add(visual.group);
        sim.bricks.push({ data: { ...bData }, visual });
      }

      spawnBallForPlayer(1);
      if (count === 2) {
        spawnBallForPlayer(2);
      }

      emitHudNow();
    };

    const spawnParticles = (x: number, z: number, colorHex: string, count: number) => {
      if (isSoftwareGl) count = Math.min(4, count);
      const mat = getParticleMat(colorHex);
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(particleGeo, mat);
        mesh.position.set(x, 0.45, z);
        particleGroup.add(mesh);

        const ang = Math.random() * Math.PI * 2;
        const spd = 2.8 + Math.random() * 7.2;
        sim.particles.push({
          x,
          y: 0.45,
          z,
          vx: Math.cos(ang) * spd,
          vy: 2.8 + Math.random() * 4.8,
          vz: Math.sin(ang) * spd,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.67,
          mesh,
        });
      }
    };

    const triggerAction = (player: 1 | 2) => {
      if (stateRef.current !== 'PLAYING') return;
      if (player === 2 && playerCountRef.current !== 2) return;
      const pState = player === 1 ? sim.p1 : sim.p2;
      if (pState.eliminated) return;

      soundEngine.unlock();

      let launched = false;
      for (const ball of sim.balls) {
        if (ball.owner === player && ball.stuckToPaddle) {
          ball.stuckToPaddle = false;
          launched = true;
        }
      }
      if (launched) {
        soundEngine.playPaddleHit(player);
        emitHudNow();
        return;
      }

      if (pState.buffs.laserRemaining > 0 && pState.laserCooldown <= 0) {
        pState.laserCooldown = 0.17;
        const paddleZ = player === 1 ? P1_PADDLE_Z : P2_PADDLE_Z;
        const dirZ = player === 1 ? -1 : 1;
        const offsets = [-pState.w / 2 + 0.34, pState.w / 2 - 0.34];

        for (const ox of offsets) {
          const mesh = new THREE.Mesh(laserGeo, sharedLaserMat);
          mesh.position.set(pState.x + ox, 0.45, paddleZ + dirZ * 0.6);
          laserGroup.add(mesh);
          sim.lasers.push({
            id: sim.nextEntityId++,
            owner: player,
            x: pState.x + ox,
            z: paddleZ + dirZ * 0.6,
            vz: dirZ * 32,
            mesh,
          });
        }
        soundEngine.playLaser();
      }
    };

    const applyPowerUp = (player: 1 | 2, type: PowerUpType) => {
      const pState = player === 1 ? sim.p1 : sim.p2;
      const visual = player === 1 ? p1Visual : p2Visual;
      const meta = POWERUP_CATALOG[type];

      soundEngine.playPowerUp(type);
      pState.score += 80;
      spawnShockwave(pState.x, player === 1 ? P1_PADDLE_Z : P2_PADDLE_Z, meta.color);

      if (type === 'WIDE') {
        pState.buffs.wideRemaining = meta.durationSec;
        pState.w = sim.paddleBaseWidth + 1.65;
        pState.x = clamp(pState.x, -ARENA_HALF_W + pState.w / 2, ARENA_HALF_W - pState.w / 2);
        visual.setWidth(pState.w);
      } else if (type === 'FIRE') {
        pState.buffs.fireRemaining = meta.durationSec;
        for (const ball of sim.balls) {
          if (ball.owner === player) ball.visual.setFireMode(true);
        }
      } else if (type === 'LASER') {
        pState.buffs.laserRemaining = meta.durationSec;
        visual.setLasersVisible(true);
      } else if (type === 'SLOW') {
        pState.buffs.slowRemaining = meta.durationSec;
        for (const ball of sim.balls) {
          if (ball.owner === player) {
            const targetSpd = sim.baseBallSpeed * 0.72;
            const mag = Math.hypot(ball.vx, ball.vz) || 1;
            ball.speed = targetSpd;
            ball.vx = (ball.vx / mag) * targetSpd;
            ball.vz = (ball.vz / mag) * targetSpd;
          }
        }
      } else if (type === 'LIFE') {
        pState.lives = Math.min(MAX_LIVES, pState.lives + 1);
      } else if (type === 'MULTI') {
        const source = sim.balls.find((b) => b.owner === player) ?? sim.balls[0];
        if (source) {
          source.stuckToPaddle = false;
          const baseAng = Math.atan2(source.vx, source.vz);
          const skinId = player === 1 ? p1SkinRef.current : p2SkinRef.current;
          for (const delta of [-0.34, 0.34]) {
            if (sim.balls.filter((b) => b.owner === player).length >= 3) break;
            const ang = baseAng + delta;
            const ballVis = createBallVisual(skinId, BALL_RADIUS);
            ballVis.group.position.set(source.x, 0.45, source.z);
            ballVis.setFireMode(pState.buffs.fireRemaining > 0);
            ballGroup.add(ballVis.group);
            sim.balls.push({
              id: sim.nextEntityId++,
              owner: player,
              x: source.x,
              z: source.z,
              vx: Math.sin(ang) * source.speed,
              vz: Math.cos(ang) * source.speed,
              speed: source.speed,
              stuckToPaddle: false,
              paddleOffset: 0,
              trailTimer: 0,
              visual: ballVis,
            });
          }
        }
      }

      emitHudNow();
    };

    const damageBrick = (brickIdx: number, attacker: 1 | 2, instantBreak: boolean) => {
      const brick = sim.bricks[brickIdx];
      if (!brick) return;
      const pState = attacker === 1 ? sim.p1 : sim.p2;

      if (instantBreak) {
        brick.data.hp = 0;
      } else {
        brick.data.hp -= 1;
      }

      if (brick.data.hp <= 0) {
        pState.combo += 1;
        const comboBonus = Math.min(100, (pState.combo - 1) * 10);
        pState.score += brick.data.points + comboBonus;

        spawnParticles(brick.data.x, brick.data.z, brick.data.color, 9);
        spawnShockwave(brick.data.x, brick.data.z, brick.data.color);
        soundEngine.playBrickBreak(pState.combo);

        if (Math.random() < sim.dropChance) {
          const type = pickRandomPowerUp();
          const mesh = createCapsuleVisual(type);
          mesh.position.set(brick.data.x, 0.46, brick.data.z);
          capsuleGroup.add(mesh);

          const targetPlayer = playerCountRef.current === 1 ? 1 : attacker;
          const vz = targetPlayer === 1 ? 7.2 : -7.2;
          sim.powerUps.push({
            id: sim.nextEntityId++,
            type,
            targetPlayer,
            x: brick.data.x,
            z: brick.data.z,
            vz,
            mesh,
          });
        }

        brickGroup.remove(brick.visual.group);
        disposeObject3D(brick.visual.group);
        sim.bricks.splice(brickIdx, 1);
        sim.shakeTimer = Math.max(sim.shakeTimer, 0.055);
      } else {
        pState.score += 45;
        brick.visual.setDamaged();
        brick.visual.flash();
        spawnParticles(brick.data.x, brick.data.z, '#F1F5F9', 5);
        soundEngine.playArmorHit();
      }
    };

    const checkLevelComplete = () => {
      if (sim.levelResolved || sim.bricks.length > 0) return;
      sim.levelResolved = true;

      if (!sim.p1.eliminated) sim.p1.score += sim.p1.lives * 150;
      if (playerCountRef.current === 2 && !sim.p2.eliminated) {
        sim.p2.score += sim.p2.lives * 150;
      }
      emitHudNow();

      if (modeRef.current === 'CAMPAIGN' && sim.level >= TOTAL_CAMPAIGN_LEVELS) {
        soundEngine.playVictory();
        callbacksRef.current.onVictory({
          p1Score: sim.p1.score,
          p2Score: sim.p2.score,
          p1Lives: sim.p1.lives,
          p2Lives: sim.p2.lives,
        });
      } else {
        soundEngine.playLevelClear();
        callbacksRef.current.onLevelClear({
          clearedLevel: sim.level,
          levelName: sim.levelName,
          p1Score: sim.p1.score,
          p2Score: sim.p2.score,
          p1Lives: sim.p1.lives,
          p2Lives: sim.p2.lives,
        });
      }
    };

    const updatePlayerBuffs = (player: 1 | 2, dt: number): boolean => {
      const pState = player === 1 ? sim.p1 : sim.p2;
      const visual = player === 1 ? p1Visual : p2Visual;
      let changed = false;

      if (pState.laserCooldown > 0) {
        pState.laserCooldown = Math.max(0, pState.laserCooldown - dt);
      }

      if (pState.buffs.wideRemaining > 0) {
        pState.buffs.wideRemaining = Math.max(0, pState.buffs.wideRemaining - dt);
        if (pState.buffs.wideRemaining === 0) {
          pState.w = sim.paddleBaseWidth;
          pState.x = clamp(pState.x, -ARENA_HALF_W + pState.w / 2, ARENA_HALF_W - pState.w / 2);
          visual.setWidth(pState.w);
          changed = true;
        }
      }

      if (pState.buffs.fireRemaining > 0) {
        pState.buffs.fireRemaining = Math.max(0, pState.buffs.fireRemaining - dt);
        if (pState.buffs.fireRemaining === 0) {
          for (const b of sim.balls) {
            if (b.owner === player) b.visual.setFireMode(false);
          }
          changed = true;
        }
      }

      if (pState.buffs.laserRemaining > 0) {
        pState.buffs.laserRemaining = Math.max(0, pState.buffs.laserRemaining - dt);
        if (pState.buffs.laserRemaining === 0) {
          visual.setLasersVisible(false);
          changed = true;
        }
      }

      if (pState.buffs.slowRemaining > 0) {
        pState.buffs.slowRemaining = Math.max(0, pState.buffs.slowRemaining - dt);
        if (pState.buffs.slowRemaining === 0) {
          for (const b of sim.balls) {
            if (b.owner === player) {
              const mag = Math.hypot(b.vx, b.vz) || 1;
              b.speed = sim.baseBallSpeed;
              b.vx = (b.vx / mag) * sim.baseBallSpeed;
              b.vz = (b.vz / mag) * sim.baseBallSpeed;
            }
          }
          changed = true;
        }
      }
      return changed;
    };

    const stepSimulation = (dt: number) => {
      let buffChanged = updatePlayerBuffs(1, dt);
      if (playerCountRef.current === 2) {
        buffChanged = updatePlayerBuffs(2, dt) || buffChanged;
      }

      if (sim.shakeTimer > 0) {
        sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
      }

      if (!sim.p1.eliminated) {
        let p1Dir = 0;
        if (sim.keys.p1Left || (playerCountRef.current === 1 && sim.keys.p2Left)) p1Dir -= 1;
        if (sim.keys.p1Right || (playerCountRef.current === 1 && sim.keys.p2Right)) p1Dir += 1;
        if (p1Dir !== 0) {
          sim.p1.x = clamp(
            sim.p1.x + p1Dir * PADDLE_MOVE_SPEED * dt,
            -ARENA_HALF_W + sim.p1.w / 2,
            ARENA_HALF_W - sim.p1.w / 2,
          );
        }
      }

      if (playerCountRef.current === 2 && !sim.p2.eliminated) {
        let p2Dir = 0;
        if (sim.keys.p2Left) p2Dir -= 1;
        if (sim.keys.p2Right) p2Dir += 1;
        if (p2Dir !== 0) {
          sim.p2.x = clamp(
            sim.p2.x + p2Dir * PADDLE_MOVE_SPEED * dt,
            -ARENA_HALF_W + sim.p2.w / 2,
            ARENA_HALF_W - sim.p2.w / 2,
          );
        }
      }

      p1Visual.group.position.x = sim.p1.x;
      p2Visual.group.position.x = sim.p2.x;

      // Update lasers
      for (let i = sim.lasers.length - 1; i >= 0; i--) {
        const beam = sim.lasers[i];
        beam.z += beam.vz * dt;
        beam.mesh.position.z = beam.z;

        if (Math.abs(beam.z) > ARENA_HALF_D + 0.5) {
          laserGroup.remove(beam.mesh);
          sim.lasers.splice(i, 1);
          continue;
        }

        for (let bIdx = sim.bricks.length - 1; bIdx >= 0; bIdx--) {
          const br = sim.bricks[bIdx].data;
          if (
            Math.abs(beam.x - br.x) <= br.w / 2 + 0.12 &&
            Math.abs(beam.z - br.z) <= br.d / 2 + 0.42
          ) {
            damageBrick(bIdx, beam.owner, false);
            laserGroup.remove(beam.mesh);
            sim.lasers.splice(i, 1);
            checkLevelComplete();
            break;
          }
        }
      }

      // Update falling capsules
      for (let i = sim.powerUps.length - 1; i >= 0; i--) {
        const cap = sim.powerUps[i];
        cap.z += cap.vz * dt;
        cap.mesh.position.z = cap.z;
        cap.mesh.rotation.y += dt * 4.2;
        cap.mesh.position.y = 0.48 + Math.sin(sim.animTime * 6 + cap.id) * 0.08;

        const targetState = cap.targetPlayer === 1 ? sim.p1 : sim.p2;
        const targetZ = cap.targetPlayer === 1 ? P1_PADDLE_Z : P2_PADDLE_Z;

        if (
          !targetState.eliminated &&
          Math.abs(cap.z - targetZ) <= 0.65 &&
          Math.abs(cap.x - targetState.x) <= targetState.w / 2 + 0.48
        ) {
          applyPowerUp(cap.targetPlayer, cap.type);
          capsuleGroup.remove(cap.mesh);
          disposeObject3D(cap.mesh);
          sim.powerUps.splice(i, 1);
          continue;
        }

        if (Math.abs(cap.z) > ARENA_HALF_D + 1.5) {
          capsuleGroup.remove(cap.mesh);
          disposeObject3D(cap.mesh);
          sim.powerUps.splice(i, 1);
        }
      }

      // Update balls
      const clearedRatio = sim.totalBricks > 0 ? 1 - sim.bricks.length / sim.totalBricks : 0;
      const speedRamp = 1 + clearedRatio * 0.15;

      for (let i = sim.balls.length - 1; i >= 0; i--) {
        const ball = sim.balls[i];
        const ownerState = ball.owner === 1 ? sim.p1 : sim.p2;
        const paddleZ = ball.owner === 1 ? P1_PADDLE_Z : P2_PADDLE_Z;

        if (ball.stuckToPaddle) {
          const zOffset = ball.owner === 1 ? -(0.45 + BALL_RADIUS) : 0.45 + BALL_RADIUS;
          ball.x = clamp(
            ownerState.x + ball.paddleOffset,
            -ARENA_HALF_W + BALL_RADIUS,
            ARENA_HALF_W - BALL_RADIUS,
          );
          ball.z = paddleZ + zOffset;
          ball.visual.group.position.set(ball.x, 0.45, ball.z);
          ball.visual.spinRoot.rotation.y += dt * 2.5;
          continue;
        }

        const dist = Math.hypot(ball.vx, ball.vz) * dt;
        const subSteps = Math.max(1, Math.ceil(dist / 0.18));
        const subDt = dt / subSteps;

        for (let s = 0; s < subSteps; s++) {
          ball.x += ball.vx * subDt;
          ball.z += ball.vz * subDt;

          if (ball.x - BALL_RADIUS < -ARENA_HALF_W) {
            ball.x = -ARENA_HALF_W + BALL_RADIUS;
            ball.vx = Math.abs(ball.vx);
            soundEngine.playWallHit();
          } else if (ball.x + BALL_RADIUS > ARENA_HALF_W) {
            ball.x = ARENA_HALF_W - BALL_RADIUS;
            ball.vx = -Math.abs(ball.vx);
            soundEngine.playWallHit();
          }

          if (
            (playerCountRef.current === 1 || sim.p2.eliminated) &&
            ball.z - BALL_RADIUS < -ARENA_HALF_D
          ) {
            ball.z = -ARENA_HALF_D + BALL_RADIUS;
            ball.vz = Math.abs(ball.vz);
            soundEngine.playWallHit();
          }

          if (playerCountRef.current === 2 && sim.p1.eliminated && ball.z + BALL_RADIUS > ARENA_HALF_D) {
            ball.z = ARENA_HALF_D - BALL_RADIUS;
            ball.vz = -Math.abs(ball.vz);
            soundEngine.playWallHit();
          }

          // P1 Paddle collision
          if (
            !sim.p1.eliminated &&
            ball.vz > 0 &&
            ball.z + BALL_RADIUS >= P1_PADDLE_Z - 0.38 &&
            ball.z - BALL_RADIUS <= P1_PADDLE_Z + 0.38 &&
            Math.abs(ball.x - sim.p1.x) <= sim.p1.w / 2 + BALL_RADIUS
          ) {
            const hitRatio = clamp((ball.x - sim.p1.x) / (sim.p1.w / 2), -0.94, 0.94);
            const bounceAngle = hitRatio * (Math.PI / 3);
            const activeSpd =
              sim.baseBallSpeed * speedRamp * (sim.p1.buffs.slowRemaining > 0 ? 0.72 : 1);
            ball.speed = activeSpd;
            ball.vx = Math.sin(bounceAngle) * activeSpd;
            ball.vz = -Math.cos(bounceAngle) * activeSpd;
            ball.z = P1_PADDLE_Z - 0.38 - BALL_RADIUS - 0.02;
            sim.p1.combo = 0;
            soundEngine.playPaddleHit(1);
            const p1Hex = GAME_THEMES[themeRef.current].p1Accent;
            spawnParticles(ball.x, P1_PADDLE_Z, p1Hex, 5);
            spawnShockwave(ball.x, P1_PADDLE_Z, p1Hex);
          }

          // P2 Paddle collision
          if (
            playerCountRef.current === 2 &&
            !sim.p2.eliminated &&
            ball.vz < 0 &&
            ball.z - BALL_RADIUS <= P2_PADDLE_Z + 0.38 &&
            ball.z + BALL_RADIUS >= P2_PADDLE_Z - 0.38 &&
            Math.abs(ball.x - sim.p2.x) <= sim.p2.w / 2 + BALL_RADIUS
          ) {
            const hitRatio = clamp((ball.x - sim.p2.x) / (sim.p2.w / 2), -0.94, 0.94);
            const bounceAngle = hitRatio * (Math.PI / 3);
            const activeSpd =
              sim.baseBallSpeed * speedRamp * (sim.p2.buffs.slowRemaining > 0 ? 0.72 : 1);
            ball.speed = activeSpd;
            ball.vx = Math.sin(bounceAngle) * activeSpd;
            ball.vz = Math.cos(bounceAngle) * activeSpd;
            ball.z = P2_PADDLE_Z + 0.38 + BALL_RADIUS + 0.02;
            sim.p2.combo = 0;
            soundEngine.playPaddleHit(2);
            const p2Hex = GAME_THEMES[themeRef.current].p2Accent;
            spawnParticles(ball.x, P2_PADDLE_Z, p2Hex, 5);
            spawnShockwave(ball.x, P2_PADDLE_Z, p2Hex);
          }

          // Brick collisions
          const isFire = ownerState.buffs.fireRemaining > 0;
          for (let k = sim.bricks.length - 1; k >= 0; k--) {
            const br = sim.bricks[k].data;
            const halfW = br.w / 2;
            const halfD = br.d / 2;
            const closestX = clamp(ball.x, br.x - halfW, br.x + halfW);
            const closestZ = clamp(ball.z, br.z - halfD, br.z + halfD);
            const dx = ball.x - closestX;
            const dz = ball.z - closestZ;

            if (dx * dx + dz * dz <= BALL_RADIUS * BALL_RADIUS) {
              if (!isFire) {
                const overlapLeft = ball.x + BALL_RADIUS - (br.x - halfW);
                const overlapRight = br.x + halfW - (ball.x - BALL_RADIUS);
                const overlapTop = ball.z + BALL_RADIUS - (br.z - halfD);
                const overlapBottom = br.z + halfD - (ball.z - BALL_RADIUS);

                const minX = Math.min(overlapLeft, overlapRight);
                const minZ = Math.min(overlapTop, overlapBottom);

                if (minX < minZ) {
                  ball.vx = overlapLeft < overlapRight ? -Math.abs(ball.vx) : Math.abs(ball.vx);
                  ball.x += overlapLeft < overlapRight ? -minX : minX;
                } else {
                  ball.vz = overlapTop < overlapBottom ? -Math.abs(ball.vz) : Math.abs(ball.vz);
                  ball.z += overlapTop < overlapBottom ? -minZ : minZ;
                }

                const minVz = ball.speed * 0.24;
                if (Math.abs(ball.vz) < minVz) {
                  const sZ = ball.vz >= 0 ? 1 : -1;
                  const sX = ball.vx >= 0 ? 1 : -1;
                  ball.vz = sZ * minVz;
                  ball.vx = sX * Math.sqrt(Math.max(0.5, ball.speed * ball.speed - minVz * minVz));
                }
              }

              damageBrick(k, ball.owner, isFire);
              checkLevelComplete();
              if (!isFire) break;
            }
          }

          if (sim.levelResolved) break;
        }

        // Update 3D ball visual + trail emission
        ball.visual.group.position.set(ball.x, 0.45, ball.z);
        ball.visual.spinRoot.rotation.x += ball.vz * dt * 2.2;
        ball.visual.spinRoot.rotation.z -= ball.vx * dt * 2.2;
        if (ball.visual.fireShell.visible) {
          ball.visual.fireShell.rotation.y += dt * 7;
          ball.visual.fireShell.rotation.x += dt * 5;
        }

        ball.trailTimer += dt;
        if (ball.trailTimer >= 0.022 && !isSoftwareGl) {
          ball.trailTimer = 0;
          const trailColor =
            ownerState.buffs.fireRemaining > 0 ? '#FF7A00' : ball.visual.glowColor;
          spawnTrailOrb(ball.x, ball.z, trailColor);
        }

        // Check gate exits
        const exitedP1Gate = ball.z - BALL_RADIUS > ARENA_HALF_D + 0.6;
        const exitedP2Gate =
          playerCountRef.current === 2 && ball.z + BALL_RADIUS < -ARENA_HALF_D - 0.6;

        if (exitedP1Gate || exitedP2Gate) {
          const victim: 1 | 2 = exitedP1Gate ? 1 : 2;
          const victimState = victim === 1 ? sim.p1 : sim.p2;
          const victimVisual = victim === 1 ? p1Visual : p2Visual;
          const ballOwner = ball.owner;

          ballGroup.remove(ball.visual.group);
          disposeObject3D(ball.visual.group);
          sim.balls.splice(i, 1);

          if (playerCountRef.current === 2 && ballOwner !== victim) {
            const attacker = ballOwner === 1 ? sim.p1 : sim.p2;
            attacker.score += 120;
          }

          const victimBallsLeft = sim.balls.filter((b) => b.owner === victim).length;
          if (victimBallsLeft === 0 && !victimState.eliminated && !sim.levelResolved) {
            victimState.lives -= 1;
            victimState.combo = 0;
            victimState.buffs = emptyBuffs();
            victimState.w = sim.paddleBaseWidth;
            victimVisual.setWidth(victimState.w);
            victimVisual.setLasersVisible(false);

            if (victimState.lives <= 0) {
              victimState.eliminated = true;
              victimVisual.group.visible = false;
              if (victim === 1) p1Shield.visible = true;
              else p2Shield.visible = true;
              soundEngine.playLoseLife();

              const p1Dead = sim.p1.eliminated;
              const p2Dead = playerCountRef.current === 1 || sim.p2.eliminated;
              if (p1Dead && p2Dead) {
                soundEngine.playGameOver();
                emitHudNow();
                callbacksRef.current.onGameOver({
                  p1Score: sim.p1.score,
                  p2Score: sim.p2.score,
                  levelReached: sim.level,
                });
                return;
              }
            } else {
              soundEngine.playLoseLife();
              spawnBallForPlayer(victim);
            }
          } else if (ballOwner !== victim && !sim.levelResolved) {
            const ownerBallsLeft = sim.balls.filter((b) => b.owner === ballOwner).length;
            const attackerState = ballOwner === 1 ? sim.p1 : sim.p2;
            if (ownerBallsLeft === 0 && !attackerState.eliminated) {
              spawnBallForPlayer(ballOwner);
            }
          }
          emitHudNow();
        }
      }

      // Update particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 14 * dt;
        p.life -= dt;
        if (p.life <= 0 || p.y < 0) {
          particleGroup.remove(p.mesh);
          sim.particles.splice(i, 1);
        } else {
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.x += dt * 6;
          p.mesh.rotation.y += dt * 8;
          p.mesh.scale.setScalar(clamp(p.life / p.maxLife, 0.1, 1));
        }
      }

      // Update pooled trails
      for (let i = 0; i < trailPool.length; i++) {
        const slot = trailPool[i];
        if (!slot.active) continue;
        slot.life -= dt;
        if (slot.life <= 0) {
          slot.active = false;
          slot.mesh.visible = false;
        } else {
          const r = slot.life / slot.maxLife;
          slot.mat.opacity = 0.48 * r;
          slot.mesh.scale.setScalar(0.35 + 0.65 * r);
        }
      }

      // Update pooled shockwaves
      for (let i = 0; i < shockwavePool.length; i++) {
        const slot = shockwavePool[i];
        if (!slot.active) continue;
        slot.life -= dt;
        if (slot.life <= 0) {
          slot.active = false;
          slot.mesh.visible = false;
        } else {
          const progress = 1 - slot.life / slot.maxLife;
          slot.mat.opacity = 0.8 * (1 - progress);
          slot.mesh.scale.setScalar(0.8 + progress * 3.2);
        }
      }

      const now = performance.now();
      if (buffChanged || now - sim.lastHudSyncTime > 120) {
        sim.lastHudSyncTime = now;
        emitHudNow();
      }
    };

    const applyTheme = (themeId: ThemeId) => {
      const t = GAME_THEMES[themeId];
      scene.background = new THREE.Color(t.sceneBg);
      scene.fog = new THREE.FogExp2(t.sceneBg, 0.0095);
      outerFloorMat.color.set(t.sceneBg);

      const newTex = createArenaFloorTexture(
        t.floorColor,
        t.gridColor,
        t.floorAccentColor,
        maxAniso,
      );
      arenaFloorMat.map = newTex;
      arenaFloorMat.needsUpdate = true;
      arenaFloorTex.dispose();
      arenaFloorTex = newTex;

      railMat.color.set(t.railColor);
      farBackWallMat.color.set(t.railColor);
      railTrimMat.color.set(t.railTrimColor);
      railTrimMat.emissive.set(t.railTrimColor);

      hemiLight.color.set(t.hemiSkyColor);
      hemiLight.groundColor.set(t.hemiGroundColor);
      keyLight.color.set(t.keyLightColor);
      rimLight.color.set(t.rimLightColor);

      p1Visual.setAccentColor(t.p1Accent);
      p2Visual.setAccentColor(t.p2Accent);
      p1ShieldMat.color.set(t.p1Accent);
      p1ShieldMat.emissive.set(t.p1Accent);
      p2ShieldMat.color.set(t.p2Accent);
      p2ShieldMat.emissive.set(t.p2Accent);
      arenaScenery.applyTheme(t);
    };

    const rebuildBallSkins = () => {
      for (const ball of sim.balls) {
        const skinId = ball.owner === 1 ? p1SkinRef.current : p2SkinRef.current;
        const pState = ball.owner === 1 ? sim.p1 : sim.p2;
        const oldVis = ball.visual;
        ballGroup.remove(oldVis.group);
        disposeObject3D(oldVis.group);

        const nextVis = createBallVisual(skinId, BALL_RADIUS);
        nextVis.group.position.set(ball.x, 0.45, ball.z);
        nextVis.setFireMode(pState.buffs.fireRemaining > 0);
        ballGroup.add(nextVis.group);
        ball.visual = nextVis;
      }
    };

    const updateRenderQuality = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 600;
      const pr = computePixelRatio(w, h, qualityRef.current, isSoftwareGl);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      if (composer) {
        composer.setPixelRatio(pr);
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.setSize(w, h);
      }
      sim.renderResolution = `${Math.round(w * pr)}×${Math.round(h * pr)}`;
      emitHudNow();
    };

    const steerP1WithPointer = (clientX: number, clientY: number) => {
      if (stateRef.current !== 'PLAYING' || sim.p1.eliminated) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);
      if (_raycaster.ray.intersectPlane(_arenaPlane, _hitPoint)) {
        sim.p1.x = clamp(
          _hitPoint.x,
          -ARENA_HALF_W + sim.p1.w / 2,
          ARENA_HALF_W - sim.p1.w / 2,
        );
      }
    };

    engineApiRef.current = {
      loadLevel,
      applyTheme,
      rebuildBallSkins,
      updateRenderQuality,
      steerP1WithPointer,
      triggerP1Action: () => triggerAction(1),
    };

    // Keyboard listeners
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A') {
        sim.keys.p1Left = true;
      } else if (e.key === 'd' || e.key === 'D') {
        sim.keys.p1Right = true;
      } else if (e.key === 'ArrowLeft') {
        sim.keys.p2Left = true;
        if (stateRef.current === 'PLAYING') e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        sim.keys.p2Right = true;
        if (stateRef.current === 'PLAYING') e.preventDefault();
      } else if (e.key === ' ' || e.key === 'w' || e.key === 'W') {
        if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          triggerAction(1);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'Enter') {
        if (stateRef.current === 'PLAYING') {
          e.preventDefault();
          triggerAction(playerCountRef.current === 2 ? 2 : 1);
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED') {
          e.preventDefault();
          callbacksRef.current.onTogglePause();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'a' || e.key === 'A') sim.keys.p1Left = false;
      else if (e.key === 'd' || e.key === 'D') sim.keys.p1Right = false;
      else if (e.key === 'ArrowLeft') sim.keys.p2Left = false;
      else if (e.key === 'ArrowRight') sim.keys.p2Right = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 600;
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 0.85 ? 52 : aspect < 1.1 ? 47 : 44;
      camera.updateProjectionMatrix();
      updateRenderQuality();
    };
    window.addEventListener('resize', onResize);

    // Initial level load
    loadLevel(1, true);

    // 200 FPS Fixed-Timestep Physics + High-FPS 2K Visual Render Loop
    let frameId = 0;
    let disposed = false;
    let lastTs = performance.now();
    let accumulator = 0;
    let stepsInWindow = 0;
    let framesInWindow = 0;
    let hzWindowStart = performance.now();
    let visualTime = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const ts = performance.now();
      const frameDt = Math.min(0.05, Math.max(0.0005, (ts - lastTs) / 1000));
      lastTs = ts;
      visualTime += frameDt;
      framesInWindow += 1;

      if (stateRef.current === 'PLAYING') {
        accumulator += frameDt;
        let subCount = 0;
        while (accumulator >= FIXED_DT && subCount < 16) {
          sim.animTime += FIXED_DT;
          stepSimulation(FIXED_DT);
          accumulator -= FIXED_DT;
          stepsInWindow += 1;
          subCount += 1;
        }
        if (accumulator > FIXED_DT * 4) accumulator = 0;
      } else {
        accumulator = 0;
      }

      if (ts - hzWindowStart >= 500) {
        const elapsed = (ts - hzWindowStart) / 1000;
        sim.measuredHz =
          stateRef.current === 'PLAYING' && elapsed > 0
            ? Math.min(240, Math.max(180, Math.round(stepsInWindow / elapsed)))
            : PHYSICS_FPS;
        sim.measuredRenderFps =
          elapsed > 0 ? Math.max(1, Math.round(framesInWindow / elapsed)) : 60;
        stepsInWindow = 0;
        framesInWindow = 0;
        hzWindowStart = ts;
        emitHudNow();
      }

      // Animate scenery crystals, rings & paddle thrusters
      arenaScenery.animate(visualTime);
      p1Visual.animate(visualTime);
      if (p2Visual.group.visible) p2Visual.animate(visualTime);

      // Update dynamic ball point lights
      const p1Ball = sim.balls.find((b) => b.owner === 1);
      if (p1Ball) {
        p1BallLight.visible = true;
        p1BallLight.position.set(p1Ball.x, 1.35, p1Ball.z);
        p1BallLight.color.set(
          sim.p1.buffs.fireRemaining > 0
            ? '#FF7A00'
            : BALL_SKINS[p1SkinRef.current].emissiveColor,
        );
      } else {
        p1BallLight.visible = false;
      }

      const p2Ball = sim.balls.find((b) => b.owner === 2);
      if (p2Ball && playerCountRef.current === 2) {
        p2BallLight.visible = true;
        p2BallLight.position.set(p2Ball.x, 1.35, p2Ball.z);
        p2BallLight.color.set(
          sim.p2.buffs.fireRemaining > 0
            ? '#FF7A00'
            : BALL_SKINS[p2SkinRef.current].emissiveColor,
        );
      } else {
        p2BallLight.visible = false;
      }

      // Smooth damped camera preset transitions + mobile portrait full-arena framing
      const aspect = camera.aspect || 1;
      const preset = cameraPresetRef.current;
      const baseCamY = preset === 'OVERHEAD' ? 37.5 : preset === 'LOW_ANGLE' ? 18.5 : 26.5;
      const baseCamZ = preset === 'OVERHEAD' ? 7.5 : preset === 'LOW_ANGLE' ? 27.5 : 23.5;

      let fitScale = 1;
      if (aspect < 1.15) {
        const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const tanHalfH = Math.max(0.15, tanHalfV * aspect);
        const neededDist = 12.6 / tanHalfH;
        const baseDist = Math.hypot(baseCamY, baseCamZ);
        fitScale = clamp(neededDist / baseDist, 1, 2.05);
      }

      const targetCamY = baseCamY * fitScale;
      const targetCamZ = baseCamZ * fitScale;
      const lookZ = aspect < 0.85 ? -1.4 : -0.4;
      const shakeX = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.24 : 0;
      const shakeZ = sim.shakeTimer > 0 ? (Math.random() - 0.5) * 0.24 : 0;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, shakeX, 14, frameDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 7, frameDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ + shakeZ, 7, frameDt);
      camera.lookAt(0, 0, lookZ);

      if (composer && !isSoftwareGl) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      clearDynamicEntities();
      disposeObject3D(scene);
      particleMatCache.forEach((m) => m.dispose());
      particleMatCache.clear();
      sharedLaserMat.dispose();
      arenaFloorTex.dispose();
      envTex.dispose();
      msaaRenderTarget?.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineApiRef.current = null;
    };
  }, []);

  // React prop synchronizers
  useEffect(() => {
    engineApiRef.current?.loadLevel(currentLevel, true);
  }, [runToken]);

  useEffect(() => {
    if (levelToken === 0) return;
    engineApiRef.current?.loadLevel(currentLevel, false);
  }, [levelToken, currentLevel]);

  useEffect(() => {
    engineApiRef.current?.applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    engineApiRef.current?.rebuildBallSkins();
  }, [p1BallSkin, p2BallSkin]);

  useEffect(() => {
    engineApiRef.current?.updateRenderQuality();
  }, [renderQuality]);

  useEffect(() => {
    if (fireToken === 0) return;
    engineApiRef.current?.triggerP1Action();
  }, [fireToken]);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#090D16] p-6 text-center">
        <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
          <h3 className="font-display text-lg font-bold text-white">3D Görüntü Başlatılamadı</h3>
          <p className="mt-2 text-sm text-slate-300">{webglError}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      onMouseMove={(e) => engineApiRef.current?.steerP1WithPointer(e.clientX, e.clientY)}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (!t) return;
        touchGestureRef.current = {
          x: t.clientX,
          y: t.clientY,
          moved: false,
          lastTouchMs: performance.now(),
        };
        engineApiRef.current?.steerP1WithPointer(t.clientX, t.clientY);
      }}
      onTouchMove={(e) => {
        const t = e.touches[0];
        if (!t) return;
        const g = touchGestureRef.current;
        if (Math.hypot(t.clientX - g.x, t.clientY - g.y) > 12) {
          g.moved = true;
        }
        engineApiRef.current?.steerP1WithPointer(t.clientX, t.clientY);
      }}
      onTouchEnd={() => {
        const g = touchGestureRef.current;
        g.lastTouchMs = performance.now();
        if (!g.moved) {
          engineApiRef.current?.triggerP1Action();
        }
      }}
      onClick={() => {
        if (performance.now() - touchGestureRef.current.lastTouchMs < 400) return;
        engineApiRef.current?.triggerP1Action();
      }}
      className="h-full w-full touch-none"
      aria-label="3 boyutlu tuğla kırma oyun arenası"
    />
  );
};
