import * as THREE from 'three';

export type SurfaceParticleKind = 'sand' | 'dust' | 'spark' | 'vapor';
export type SurfaceMaterialType = 'concrete' | 'metal' | 'dirt' | 'wood';

export interface SurfaceParticleEmitPos {
  x: number;
  y: number;
  z: number;
}

export interface SurfaceParticleVelocity {
  x: number;
  y?: number;
  z: number;
}

interface SandScuffMark {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  yaw: number;
  sx: number;
  sz: number;
}

interface PuffParticle {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  rotY: number;
  rotSpeed: number;
  windX: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface GrainParticle {
  active: boolean;
  age: number;
  life: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  windX: number;
  bounced: boolean;
  r: number;
  g: number;
  b: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createSoftGrainSpriteTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255, 250, 236, 1.0)');
  grad.addColorStop(0.42, 'rgba(245, 224, 186, 0.85)');
  grad.addColorStop(0.78, 'rgba(218, 184, 132, 0.32)');
  grad.addColorStop(1.0, 'rgba(218, 184, 132, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-performance, zero-GC pooled 3D surface particle engine for OPERATION ZERO.
 *
 * Drives realistic physical ground interaction when walking, sprinting, sliding,
 * and landing across all maps:
 *  - DUSTLINE OUTPOST (`sand`): directional boot sand kicks, sprinting granular
 *    sand arcs, dramatic trailing slide sand roostertails, and 360° radial landing
 *    sand clouds blown gently by desert wind.
 *  - NEON FOUNDRY (`metal`): subtle industrial dust puffs + bright amber-orange
 *    slide friction sparks.
 *  - SKYPORT TERMINAL (`concrete` / `metal`): sleek concourse vapor scuffs &
 *    cyan-white high-tech slide streaks.
 */
export class MapSurfaceParticleSystem {
  public readonly group: THREE.Group;

  private readonly puffPool: PuffParticle[];
  private readonly grainPool: GrainParticle[];
  private readonly scuffPool: SandScuffMark[];
  private puffCursor = 0;
  private grainCursor = 0;
  private scuffCursor = 0;

  private readonly puffGeo: THREE.BufferGeometry;
  private readonly puffMat: THREE.MeshLambertMaterial;
  private readonly puffMesh: THREE.InstancedMesh;

  private readonly scuffGeo: THREE.BufferGeometry;
  private readonly scuffMat: THREE.MeshBasicMaterial;
  private readonly scuffMesh: THREE.InstancedMesh;

  private readonly grainGeo: THREE.BufferGeometry;
  private readonly grainPositions: Float32Array;
  private readonly grainColors: Float32Array;
  private readonly grainMat: THREE.PointsMaterial;
  private readonly grainSpriteTex: THREE.CanvasTexture | null;
  private readonly grainPoints: THREE.Points;

  private slideEmitAccumulator = 0;
  private rngState = 0x51a7f3c9;

  constructor(isLowTier = false) {
    this.group = new THREE.Group();
    this.group.name = 'MAP_SURFACE_PARTICLES';

    const maxPuffs = isLowTier ? 44 : 96;
    const maxGrains = isLowTier ? 120 : 280;
    const maxScuffs = isLowTier ? 24 : 52;

    this.scuffPool = Array.from({ length: maxScuffs }, () => ({
      active: false,
      age: 0,
      life: 2.6,
      px: 0,
      py: -100,
      pz: 0,
      yaw: 0,
      sx: 0.34,
      sz: 0.56,
    }));

    this.puffPool = Array.from({ length: maxPuffs }, () => ({
      active: false,
      age: 0,
      life: 0.6,
      px: 0,
      py: -100,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      startScale: 0.14,
      endScale: 0.65,
      rotY: 0,
      rotSpeed: 0,
      windX: 0,
      gravity: 0,
      r: 0.85,
      g: 0.72,
      b: 0.52,
    }));

    this.grainPool = Array.from({ length: maxGrains }, () => ({
      active: false,
      age: 0,
      life: 0.45,
      px: 0,
      py: -100,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: -11.5,
      windX: 0,
      bounced: false,
      r: 0.9,
      g: 0.78,
      b: 0.55,
    }));

    // Soft sculpted low-poly dust puff (Icosahedron detail 1 = 80 tris, super cheap instanced)
    this.puffGeo = new THREE.IcosahedronGeometry(0.45, 1);
    this.puffMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.puffMesh = new THREE.InstancedMesh(this.puffGeo, this.puffMat, maxPuffs);
    this.puffMesh.name = 'SURFACE_DUST_PUFFS';
    this.puffMesh.frustumCulled = false;
    this.puffMesh.castShadow = false;
    this.puffMesh.receiveShadow = false;

    _dummy.position.set(0, -200, 0);
    _dummy.scale.set(0.0001, 0.0001, 0.0001);
    _dummy.updateMatrix();
    for (let i = 0; i < maxPuffs; i++) {
      this.puffMesh.setMatrixAt(i, _dummy.matrix);
      _color.setRGB(0.85, 0.72, 0.52);
      this.puffMesh.setColorAt(i, _color);
    }
    this.puffMesh.instanceMatrix.needsUpdate = true;
    if (this.puffMesh.instanceColor) this.puffMesh.instanceColor.needsUpdate = true;
    this.puffMesh.visible = false;
    this.group.add(this.puffMesh);

    // Granular sand grains & slide friction sparks
    this.grainPositions = new Float32Array(maxGrains * 3);
    this.grainColors = new Float32Array(maxGrains * 3);
    for (let i = 0; i < maxGrains; i++) {
      this.grainPositions[i * 3 + 1] = -200;
      this.grainColors[i * 3] = 0.92;
      this.grainColors[i * 3 + 1] = 0.78;
      this.grainColors[i * 3 + 2] = 0.55;
    }
    this.grainGeo = new THREE.BufferGeometry();
    this.grainGeo.setAttribute('position', new THREE.BufferAttribute(this.grainPositions, 3));
    this.grainGeo.setAttribute('color', new THREE.BufferAttribute(this.grainColors, 3));

    this.grainSpriteTex = createSoftGrainSpriteTexture();
    this.grainMat = new THREE.PointsMaterial({
      size: 0.18,
      ...(this.grainSpriteTex ? { map: this.grainSpriteTex } : {}),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.grainPoints = new THREE.Points(this.grainGeo, this.grainMat);
    this.grainPoints.name = 'SURFACE_SAND_GRAINS';
    this.grainPoints.frustumCulled = false;
    this.grainPoints.visible = false;
    this.group.add(this.grainPoints);

    // Pooled fading desert sand boot-scuff / slide-trough marks on the ground
    this.scuffGeo = new THREE.PlaneGeometry(1, 1);
    this.scuffGeo.rotateX(-Math.PI / 2);
    this.scuffMat = new THREE.MeshBasicMaterial({
      color: 0x7b5c37,
      ...(this.grainSpriteTex ? { map: this.grainSpriteTex } : {}),
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.scuffMesh = new THREE.InstancedMesh(this.scuffGeo, this.scuffMat, maxScuffs);
    this.scuffMesh.name = 'SURFACE_SAND_TRACKS';
    this.scuffMesh.frustumCulled = false;
    this.scuffMesh.visible = false;
    for (let i = 0; i < maxScuffs; i++) {
      this.scuffMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.scuffMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.scuffMesh);
  }

  private rand(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private spawnPuff(
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    startScale: number,
    endScale: number,
    life: number,
    windX: number,
    gravity: number,
    r: number,
    g: number,
    b: number
  ): void {
    const p = this.puffPool[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % this.puffPool.length;
    p.active = true;
    p.age = 0;
    p.life = life;
    p.px = px;
    p.py = py;
    p.pz = pz;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.startScale = startScale;
    p.endScale = endScale;
    p.rotY = this.rand() * Math.PI * 2;
    p.rotSpeed = (this.rand() - 0.5) * 2.4;
    p.windX = windX;
    p.gravity = gravity;
    p.r = r;
    p.g = g;
    p.b = b;
    this.puffMesh.visible = true;
  }

  private spawnGrain(
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    gravity: number,
    windX: number,
    r: number,
    g: number,
    b: number
  ): void {
    const gP = this.grainPool[this.grainCursor];
    this.grainCursor = (this.grainCursor + 1) % this.grainPool.length;
    gP.active = true;
    gP.age = 0;
    gP.life = life;
    gP.px = px;
    gP.py = py;
    gP.pz = pz;
    gP.vx = vx;
    gP.vy = vy;
    gP.vz = vz;
    gP.gravity = gravity;
    gP.windX = windX;
    gP.bounced = false;
    gP.r = r;
    gP.g = g;
    gP.b = b;
    this.grainPoints.visible = true;
  }

  private spawnScuff(
    px: number,
    py: number,
    pz: number,
    yaw: number,
    sx: number,
    sz: number,
    life = 2.6
  ): void {
    const sc = this.scuffPool[this.scuffCursor];
    this.scuffCursor = (this.scuffCursor + 1) % this.scuffPool.length;
    sc.active = true;
    sc.age = 0;
    sc.life = life;
    sc.px = px;
    sc.py = py + 0.036;
    sc.pz = pz;
    sc.yaw = yaw;
    sc.sx = sx;
    sc.sz = sz;
    this.scuffMesh.visible = true;
  }

  /**
   * Emits boot-synced sand/dust kick particles on every walk/run/sprint footstep.
   */
  public emitFootstep(
    pos: SurfaceParticleEmitPos,
    vel: SurfaceParticleVelocity,
    mapId: string,
    surface: SurfaceMaterialType,
    isSprinting: boolean,
    footSide: 'left' | 'right' = 'left'
  ): void {
    const horizSpeed = Math.hypot(vel.x, vel.z);
    if (horizSpeed < 0.7) return;

    const dirX = vel.x / Math.max(0.001, horizSpeed);
    const dirZ = vel.z / Math.max(0.001, horizSpeed);
    const rightX = -dirZ;
    const rightZ = dirX;
    const sideSign = footSide === 'left' ? -1 : 1;

    // Offset slightly to the striking boot heel
    const bx = pos.x + rightX * sideSign * 0.22 - dirX * 0.16;
    const by = pos.y + 0.06;
    const bz = pos.z + rightZ * sideSign * 0.22 - dirZ * 0.16;

    const isDustlineSand = mapId === 'dustline_outpost' && (surface === 'dirt' || pos.y < 0.35);

    if (isDustlineSand) {
      const yaw = Math.atan2(dirX, dirZ);
      this.spawnScuff(
        bx,
        pos.y,
        bz,
        yaw,
        isSprinting ? 0.42 : 0.34,
        isSprinting ? 0.68 : 0.52,
        2.6
      );
      const isPureSand = surface === 'dirt';
      const puffCount = isSprinting ? (isPureSand ? 3 : 2) : isPureSand ? 2 : 1;
      const grainCount = isSprinting ? (isPureSand ? 16 : 8) : isPureSand ? 8 : 4;
      const kickSpeed = isSprinting ? 2.4 : 1.35;

      for (let i = 0; i < puffCount; i++) {
        const spread = (this.rand() - 0.5) * 0.9;
        const shade = 0.88 + this.rand() * 0.16;
        this.spawnPuff(
          bx + (this.rand() - 0.5) * 0.18,
          by + 0.04 + this.rand() * 0.06,
          bz + (this.rand() - 0.5) * 0.18,
          -dirX * (kickSpeed * 0.45 + this.rand() * 0.65) + rightX * spread * 0.7,
          0.42 + this.rand() * (isSprinting ? 0.65 : 0.35),
          -dirZ * (kickSpeed * 0.45 + this.rand() * 0.65) + rightZ * spread * 0.7,
          isSprinting ? 0.16 : 0.12,
          isSprinting ? 0.78 + this.rand() * 0.32 : 0.5 + this.rand() * 0.2,
          isSprinting ? 0.68 + this.rand() * 0.28 : 0.5 + this.rand() * 0.2,
          1.75, // Desert wind drift
          -0.35,
          0.86 * shade,
          0.72 * shade,
          0.51 * shade
        );
      }

      for (let i = 0; i < grainCount; i++) {
        const lateral = (this.rand() - 0.5) * 2.1;
        const backKick = kickSpeed * (0.55 + this.rand() * 0.95);
        const shade = 0.8 + this.rand() * 0.28;
        this.spawnGrain(
          bx + (this.rand() - 0.5) * 0.2,
          by + this.rand() * 0.06,
          bz + (this.rand() - 0.5) * 0.2,
          -dirX * backKick + rightX * lateral,
          (isSprinting ? 1.45 : 0.85) + this.rand() * (isSprinting ? 1.55 : 0.85),
          -dirZ * backKick + rightZ * lateral,
          0.42 + this.rand() * 0.34,
          -10.8,
          1.55,
          0.93 * shade,
          0.78 * shade,
          0.52 * shade
        );
      }
      // Forward-lateral peripheral boot spray so 1P sprinting feels vividly tactile on desert sand
      const peripheralGrains = isSprinting ? 7 : 3;
      for (let i = 0; i < peripheralGrains; i++) {
        const shade = 0.86 + this.rand() * 0.22;
        const fwdBoost = 1.6 + this.rand() * (isSprinting ? 2.4 : 1.1);
        const sideSpray = sideSign * (0.65 + this.rand() * 1.45);
        this.spawnGrain(
          pos.x + dirX * (0.45 + this.rand() * 0.45) + rightX * sideSign * (0.28 + this.rand() * 0.3),
          by + 0.04 + this.rand() * 0.12,
          pos.z + dirZ * (0.45 + this.rand() * 0.45) + rightZ * sideSign * (0.28 + this.rand() * 0.3),
          dirX * fwdBoost + rightX * sideSpray,
          (isSprinting ? 1.55 : 0.95) + this.rand() * (isSprinting ? 1.35 : 0.65),
          dirZ * fwdBoost + rightZ * sideSpray,
          0.38 + this.rand() * 0.26,
          -10.2,
          1.65,
          0.96 * shade,
          0.81 * shade,
          0.54 * shade
        );
      }
      if (isSprinting) {
        const shade = 0.9 + this.rand() * 0.14;
        this.spawnPuff(
          pos.x + dirX * 0.62 + rightX * sideSign * 0.52,
          by + 0.08,
          pos.z + dirZ * 0.62 + rightZ * sideSign * 0.52,
          dirX * 1.1 + rightX * sideSign * 0.75,
          0.52 + this.rand() * 0.42,
          dirZ * 1.1 + rightZ * sideSign * 0.75,
          0.14,
          0.66 + this.rand() * 0.22,
          0.58 + this.rand() * 0.2,
          1.8,
          -0.28,
          0.9 * shade,
          0.75 * shade,
          0.52 * shade
        );
      }
      return;
    }

    // Subtle sprint footsteps on Neon Foundry & Skyport Terminal
    if (isSprinting) {
      if (mapId === 'neon_foundry') {
        this.spawnPuff(
          bx,
          by,
          bz,
          -dirX * 0.7 + (this.rand() - 0.5) * 0.4,
          0.35 + this.rand() * 0.25,
          -dirZ * 0.7 + (this.rand() - 0.5) * 0.4,
          0.1,
          0.42,
          0.44,
          0.25,
          -0.2,
          0.46,
          0.42,
          0.38
        );
        for (let i = 0; i < 3; i++) {
          this.spawnGrain(
            bx,
            by,
            bz,
            -dirX * (1.2 + this.rand() * 1.1) + rightX * (this.rand() - 0.5) * 1.2,
            0.7 + this.rand() * 0.8,
            -dirZ * (1.2 + this.rand() * 1.1) + rightZ * (this.rand() - 0.5) * 1.2,
            0.28 + this.rand() * 0.18,
            -11.0,
            0.2,
            1.0,
            0.66,
            0.22
          );
        }
      } else if (mapId === 'skyport_terminal') {
        this.spawnPuff(
          bx,
          by,
          bz,
          -dirX * 0.65 + (this.rand() - 0.5) * 0.35,
          0.28 + this.rand() * 0.22,
          -dirZ * 0.65 + (this.rand() - 0.5) * 0.35,
          0.09,
          0.38,
          0.36,
          0.15,
          -0.1,
          0.74,
          0.86,
          0.96
        );
      }
    }
  }

  /**
   * Emits a continuous dramatic sand roostertail (Dustline), molten friction sparks (Foundry),
   * or sleek concourse vapor wake (Skyport) while sliding.
   */
  public emitSlideTrail(
    pos: SurfaceParticleEmitPos,
    vel: SurfaceParticleVelocity,
    mapId: string,
    surface: SurfaceMaterialType,
    dt: number
  ): void {
    const horizSpeed = Math.hypot(vel.x, vel.z);
    if (horizSpeed < 2.5) return;

    this.slideEmitAccumulator += dt;
    const interval = mapId === 'dustline_outpost' ? 0.028 : 0.04;
    if (this.slideEmitAccumulator < interval) return;
    this.slideEmitAccumulator = 0;

    const dirX = vel.x / horizSpeed;
    const dirZ = vel.z / horizSpeed;
    const rightX = -dirZ;
    const rightZ = dirX;

    const sx = pos.x - dirX * 0.35;
    const sy = pos.y + 0.07;
    const sz = pos.z - dirZ * 0.35;

    if (mapId === 'dustline_outpost' && (surface === 'dirt' || pos.y < 0.35)) {
      this.spawnScuff(sx, pos.y, sz, Math.atan2(dirX, dirZ), 0.72, 1.35, 3.2);
      // Dramatic twin-sided desert sand roostertail!
      for (const side of [-1, 1]) {
        const shade = 0.86 + this.rand() * 0.18;
        this.spawnPuff(
          sx + rightX * side * 0.28,
          sy + 0.05,
          sz + rightZ * side * 0.28,
          -dirX * (1.2 + this.rand() * 0.9) + rightX * side * (0.85 + this.rand() * 0.7),
          0.62 + this.rand() * 0.55,
          -dirZ * (1.2 + this.rand() * 0.9) + rightZ * side * (0.85 + this.rand() * 0.7),
          0.18,
          0.92 + this.rand() * 0.35,
          0.74 + this.rand() * 0.26,
          1.95,
          -0.25,
          0.88 * shade,
          0.73 * shade,
          0.5 * shade
        );
      }
      for (let i = 0; i < 10; i++) {
        const side = this.rand() > 0.5 ? 1 : -1;
        const shade = 0.82 + this.rand() * 0.25;
        this.spawnGrain(
          sx + (this.rand() - 0.5) * 0.4,
          sy + this.rand() * 0.08,
          sz + (this.rand() - 0.5) * 0.4,
          -dirX * (1.8 + this.rand() * 2.2) + rightX * side * (0.9 + this.rand() * 1.9),
          1.35 + this.rand() * 1.85,
          -dirZ * (1.8 + this.rand() * 2.2) + rightZ * side * (0.9 + this.rand() * 1.9),
          0.44 + this.rand() * 0.32,
          -11.2,
          1.7,
          0.95 * shade,
          0.79 * shade,
          0.52 * shade
        );
      }
    } else if (mapId === 'neon_foundry') {
      for (let i = 0; i < 6; i++) {
        this.spawnGrain(
          sx + (this.rand() - 0.5) * 0.3,
          sy,
          sz + (this.rand() - 0.5) * 0.3,
          -dirX * (2.2 + this.rand() * 2.4) + rightX * (this.rand() - 0.5) * 2.2,
          0.8 + this.rand() * 1.5,
          -dirZ * (2.2 + this.rand() * 2.4) + rightZ * (this.rand() - 0.5) * 2.2,
          0.26 + this.rand() * 0.22,
          -10.5,
          0.15,
          1.0,
          0.62 + this.rand() * 0.25,
          0.16
        );
      }
    } else if (mapId === 'skyport_terminal') {
      this.spawnPuff(
        sx,
        sy,
        sz,
        -dirX * 1.1 + (this.rand() - 0.5) * 0.6,
        0.35 + this.rand() * 0.3,
        -dirZ * 1.1 + (this.rand() - 0.5) * 0.6,
        0.14,
        0.58,
        0.42,
        0.2,
        -0.08,
        0.62,
        0.88,
        1.0
      );
      for (let i = 0; i < 4; i++) {
        this.spawnGrain(
          sx + (this.rand() - 0.5) * 0.25,
          sy,
          sz + (this.rand() - 0.5) * 0.25,
          -dirX * (1.8 + this.rand() * 1.6) + rightX * (this.rand() - 0.5) * 1.5,
          0.6 + this.rand() * 0.9,
          -dirZ * (1.8 + this.rand() * 1.6) + rightZ * (this.rand() - 0.5) * 1.5,
          0.24 + this.rand() * 0.16,
          -9.8,
          0.1,
          0.45,
          0.88,
          1.0
        );
      }
    }
  }

  /**
   * Emits a 360° radial sand/dust shock-ring on jump or drop-off landing.
   */
  public emitLandingImpact(
    pos: SurfaceParticleEmitPos,
    impactSpeed: number,
    mapId: string,
    surface: SurfaceMaterialType
  ): void {
    const strength = Math.max(0.4, Math.min(2.2, Math.abs(impactSpeed) / 5.5));
    const isDustlineSand = mapId === 'dustline_outpost' && (surface === 'dirt' || pos.y < 0.35);

    if (isDustlineSand) {
      this.spawnScuff(pos.x, pos.y, pos.z, this.rand() * Math.PI, 1.15 * strength, 1.15 * strength, 3.0);
      const ringPuffs = Math.min(10, Math.round(5 + strength * 3));
      for (let i = 0; i < ringPuffs; i++) {
        const ang = (i / ringPuffs) * Math.PI * 2 + this.rand() * 0.35;
        const spd = (1.15 + this.rand() * 1.1) * strength;
        const shade = 0.85 + this.rand() * 0.18;
        this.spawnPuff(
          pos.x + Math.cos(ang) * 0.24,
          pos.y + 0.08,
          pos.z + Math.sin(ang) * 0.24,
          Math.cos(ang) * spd,
          (0.35 + this.rand() * 0.55) * strength,
          Math.sin(ang) * spd,
          0.18,
          0.72 + strength * 0.32,
          0.62 + this.rand() * 0.32,
          1.85,
          -0.3,
          0.87 * shade,
          0.72 * shade,
          0.5 * shade
        );
      }
      const grains = Math.min(28, Math.round(12 + strength * 10));
      for (let i = 0; i < grains; i++) {
        const ang = this.rand() * Math.PI * 2;
        const spd = (1.2 + this.rand() * 2.2) * strength;
        const shade = 0.8 + this.rand() * 0.26;
        this.spawnGrain(
          pos.x + Math.cos(ang) * 0.18,
          pos.y + 0.05,
          pos.z + Math.sin(ang) * 0.18,
          Math.cos(ang) * spd,
          (1.2 + this.rand() * 1.7) * strength,
          Math.sin(ang) * spd,
          0.46 + this.rand() * 0.34,
          -11.2,
          1.6,
          0.94 * shade,
          0.78 * shade,
          0.52 * shade
        );
      }
    } else if (strength > 0.75) {
      const count = 4;
      const isFoundry = mapId === 'neon_foundry';
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + this.rand() * 0.4;
        this.spawnPuff(
          pos.x + Math.cos(ang) * 0.2,
          pos.y + 0.06,
          pos.z + Math.sin(ang) * 0.2,
          Math.cos(ang) * 1.0 * strength,
          0.32 * strength,
          Math.sin(ang) * 1.0 * strength,
          0.12,
          0.52 * strength,
          0.44,
          0.2,
          -0.2,
          isFoundry ? 0.52 : 0.74,
          isFoundry ? 0.44 : 0.86,
          isFoundry ? 0.36 : 0.96
        );
      }
    }
  }

  public update(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.0001, dt));
    let puffDirty = false;
    let grainDirty = false;

    for (let i = 0; i < this.puffPool.length; i++) {
      const p = this.puffPool[i];
      if (!p.active) continue;
      puffDirty = true;
      p.age += clampedDt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -200, 0);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
        _dummy.updateMatrix();
        this.puffMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const t = p.age / p.life;
      const drag = Math.exp(-2.8 * clampedDt);
      p.vx = p.vx * drag + p.windX * clampedDt * 0.45;
      p.vy = p.vy * drag + p.gravity * clampedDt;
      p.vz = p.vz * drag;
      p.px += p.vx * clampedDt;
      p.py = Math.max(0.05, p.py + p.vy * clampedDt);
      p.pz += p.vz * clampedDt;
      p.rotY += p.rotSpeed * clampedDt;

      // Smooth billow-out then dissipate scale curve
      const growth = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
      const fadeShrink = t > 0.65 ? 1 - ((t - 0.65) / 0.35) * 0.75 : 1;
      const sc = (p.startScale + (p.endScale - p.startScale) * growth) * Math.max(0.05, fadeShrink);

      _dummy.position.set(p.px, p.py, p.pz);
      _dummy.rotation.set(0, p.rotY, 0);
      _dummy.scale.set(sc * 1.25, sc * 0.72, sc * 1.25);
      _dummy.updateMatrix();
      this.puffMesh.setMatrixAt(i, _dummy.matrix);

      // Subtle brightness shift as dust disperses
      const lit = 1 - t * 0.22;
      _color.setRGB(p.r * lit, p.g * lit, p.b * lit);
      this.puffMesh.setColorAt(i, _color);
    }

    if (puffDirty) {
      let anyPuff = false;
      for (let i = 0; i < this.puffPool.length; i++) {
        if (this.puffPool[i].active) {
          anyPuff = true;
          break;
        }
      }
      this.puffMesh.visible = anyPuff;
      this.puffMesh.instanceMatrix.needsUpdate = true;
      if (this.puffMesh.instanceColor) this.puffMesh.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < this.grainPool.length; i++) {
      const gP = this.grainPool[i];
      if (!gP.active) continue;
      grainDirty = true;
      gP.age += clampedDt;
      const idx = i * 3;
      if (gP.age >= gP.life) {
        gP.active = false;
        this.grainPositions[idx + 1] = -200;
        continue;
      }

      gP.vx += gP.windX * clampedDt * 0.35;
      gP.vy += gP.gravity * clampedDt;
      gP.px += gP.vx * clampedDt;
      gP.py += gP.vy * clampedDt;
      gP.pz += gP.vz * clampedDt;

      // Soft physical sand-grain ground bounce
      if (gP.py < 0.03) {
        gP.py = 0.03;
        if (!gP.bounced && Math.abs(gP.vy) > 0.8) {
          gP.bounced = true;
          gP.vy = Math.abs(gP.vy) * 0.28;
          gP.vx *= 0.55;
          gP.vz *= 0.55;
        } else {
          gP.vy = 0;
          gP.vx *= 0.72;
          gP.vz *= 0.72;
        }
      }

      const fade = 1 - (gP.age / gP.life) * 0.35;
      this.grainPositions[idx] = gP.px;
      this.grainPositions[idx + 1] = gP.py;
      this.grainPositions[idx + 2] = gP.pz;
      this.grainColors[idx] = gP.r * fade;
      this.grainColors[idx + 1] = gP.g * fade;
      this.grainColors[idx + 2] = gP.b * fade;
    }

    if (grainDirty) {
      let anyGrain = false;
      for (let i = 0; i < this.grainPool.length; i++) {
        if (this.grainPool[i].active) {
          anyGrain = true;
          break;
        }
      }
      this.grainPoints.visible = anyGrain;
      (this.grainGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.grainGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }

    let scuffDirty = false;
    for (let i = 0; i < this.scuffPool.length; i++) {
      const sc = this.scuffPool[i];
      if (!sc.active) continue;
      scuffDirty = true;
      sc.age += clampedDt;
      if (sc.age >= sc.life) {
        sc.active = false;
        _dummy.position.set(0, -200, 0);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
        _dummy.updateMatrix();
        this.scuffMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const fade = 1 - Math.max(0, (sc.age / sc.life - 0.55) / 0.45);
      _dummy.position.set(sc.px, sc.py, sc.pz);
      _dummy.rotation.set(0, sc.yaw, 0);
      _dummy.scale.set(sc.sx * (0.85 + fade * 0.15), 1, sc.sz * (0.85 + fade * 0.15));
      _dummy.updateMatrix();
      this.scuffMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (scuffDirty) {
      let anyScuff = false;
      for (let i = 0; i < this.scuffPool.length; i++) {
        if (this.scuffPool[i].active) {
          anyScuff = true;
          break;
        }
      }
      this.scuffMesh.visible = anyScuff;
      this.scuffMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public clear(): void {
    _dummy.position.set(0, -200, 0);
    _dummy.scale.set(0.0001, 0.0001, 0.0001);
    _dummy.updateMatrix();
    for (let i = 0; i < this.puffPool.length; i++) {
      this.puffPool[i].active = false;
      this.puffMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.puffMesh.visible = false;
    this.puffMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.grainPool.length; i++) {
      this.grainPool[i].active = false;
      this.grainPositions[i * 3 + 1] = -200;
    }
    this.grainPoints.visible = false;
    (this.grainGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

    for (let i = 0; i < this.scuffPool.length; i++) {
      this.scuffPool[i].active = false;
      this.scuffMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.scuffMesh.visible = false;
    this.scuffMesh.instanceMatrix.needsUpdate = true;
  }

  public getActiveCounts(): { puffs: number; grains: number; scuffs: number } {
    let puffs = 0;
    let grains = 0;
    let scuffs = 0;
    for (const p of this.puffPool) if (p.active) puffs++;
    for (const g of this.grainPool) if (g.active) grains++;
    for (const s of this.scuffPool) if (s.active) scuffs++;
    return { puffs, grains, scuffs };
  }

  public dispose(): void {
    this.puffGeo.dispose();
    this.puffMat.dispose();
    this.scuffGeo.dispose();
    this.scuffMat.dispose();
    this.grainGeo.dispose();
    this.grainMat.dispose();
    if (this.grainSpriteTex) this.grainSpriteTex.dispose();
  }
}
