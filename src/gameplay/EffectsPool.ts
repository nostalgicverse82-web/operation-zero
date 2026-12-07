import * as THREE from 'three';
import { Vec3Like, WeaponId } from '../../shared/weapons';

// Module-scoped scratch math objects (Zero GC inside render loop)
const _start = new THREE.Vector3();
const _end = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _shellEuler = new THREE.Euler();

interface ShellCasingState {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

interface ActiveTracer {
  active: boolean;
  age: number;
  maxAge: number;
  mx: number;
  my: number;
  mz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  length: number;
}

interface ParticleState {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
  expandRate: number;
}

interface ActiveExplosionVisual {
  active: boolean;
  age: number;
  maxAge: number;
  radius: number;
  group: THREE.Group;
  pointLight: THREE.PointLight;
  coreSphere: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  outerFireball: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  shockwaveRing: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  distortionRing: THREE.Mesh;
  distortionMat: THREE.MeshBasicMaterial;
  scorchDisc: THREE.Mesh;
  scorchMat: THREE.MeshBasicMaterial;
}

interface ActiveFlightProjectile {
  active: boolean;
  age: number;
  duration: number;
  arcHeight: number;
  kind: 'grenade' | 'rocket' | 'plasma' | 'bolt';
  origin: THREE.Vector3;
  endpoint: THREE.Vector3;
  splashRadius: number;
  colorHex: number;
  trailTimer: number;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  plumeMesh: THREE.Mesh;
  plumeMat: THREE.MeshBasicMaterial;
}

export interface ActiveEmbeddedBolt {
  active: boolean;
  age: number;
  maxAge: number;
  hitPoint: THREE.Vector3;
  flightDir: THREE.Vector3;
  baseQuat: THREE.Quaternion;
  group: THREE.Group;
  tipMat: THREE.MeshBasicMaterial;
}

/**
 * Pool of 100 reusable bullet tracers, 260 instanced combat/movement/explosion particles,
 * 12 multi-stage 3D explosions with dynamic point-light flash, 12 in-flight 3D launcher projectiles,
 * and 16 embedded crossbow bolts with damped impact wobble.
 * Zero geometry or material allocations during gameplay.
 */
export class EffectsPool {
  private tracerCount = 100;
  private tracers: ActiveTracer[] = [];
  private tracerIndex = 0;
  private sharedTracerGeo: THREE.CylinderGeometry;
  private tracerMat: THREE.MeshBasicMaterial;
  private tracerMesh: THREE.InstancedMesh;
  private tracerColorDirty = false;

  private particleCount = 260;
  private particles: ParticleState[] = [];
  private particleCursor = 0;
  private particleMesh: THREE.InstancedMesh;
  private particleGeo: THREE.BoxGeometry;
  private particleMat: THREE.MeshBasicMaterial;

  private explosions: ActiveExplosionVisual[] = [];
  private explosionCursor = 0;
  private sharedSphereGeo: THREE.SphereGeometry;
  private sharedRingGeo: THREE.TorusGeometry;
  private sharedDiscGeo: THREE.CircleGeometry;

  private flightProjectiles: ActiveFlightProjectile[] = [];
  private flightCursor = 0;
  private sharedProjBodyGeo: THREE.CylinderGeometry;
  private sharedProjPlumeGeo: THREE.ConeGeometry;
  private sharedProjNoseGeo: THREE.ConeGeometry;
  private sharedProjFinGeo: THREE.BoxGeometry;
  private sharedProjNoseMat: THREE.MeshBasicMaterial;
  private sharedProjFinMat: THREE.MeshBasicMaterial;

  private embeddedBolts: ActiveEmbeddedBolt[] = [];
  private embeddedBoltCursor = 0;
  private sharedBoltShaftGeo: THREE.CylinderGeometry;
  private sharedBoltTipGeo: THREE.ConeGeometry;
  private sharedBoltVaneGeo: THREE.BoxGeometry;
  private sharedBoltShaftMat: THREE.MeshBasicMaterial;

  private shellCount = 48;
  private shells: ShellCasingState[] = [];
  private shellCursor = 0;
  private shellMesh: THREE.InstancedMesh;
  private shellGeo: THREE.CylinderGeometry;
  private shellMat: THREE.MeshStandardMaterial;
  private shellColorDirty = false;

  private qualityTier: 'ultra' | 'high' | 'balanced' | 'low_memory' = 'high';
  private particleBudgetScale = 1.0;
  private maxExplosionLights = 2;
  private colorDirty = false;

  constructor(private readonly scene: THREE.Scene) {
    // 1. Pre-allocate 100 GPU-instanced bullet tracers inside 1 THREE.InstancedMesh (1 draw call total)
    this.sharedTracerGeo = new THREE.CylinderGeometry(0.013, 0.013, 1.0, 6);
    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.tracerMesh = new THREE.InstancedMesh(
      this.sharedTracerGeo,
      this.tracerMat,
      this.tracerCount
    );
    this.tracerMesh.frustumCulled = false;
    _mat4.makeScale(0, 0, 0);
    _color.setHex(0x22d3ee);
    for (let i = 0; i < this.tracerCount; i++) {
      this.tracerMesh.setMatrixAt(i, _mat4);
      this.tracerMesh.setColorAt(i, _color);
      this.tracers.push({
        active: false,
        age: 0,
        maxAge: 0.085,
        mx: 0,
        my: -100,
        mz: 0,
        qx: 0,
        qy: 0,
        qz: 0,
        qw: 1,
        length: 1,
      });
    }
    this.tracerMesh.instanceMatrix.needsUpdate = true;
    if (this.tracerMesh.instanceColor) {
      this.tracerMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.tracerMesh);

    // 2. Pre-allocate 260 impact/dust/spark/smoke/debris particles inside a single THREE.InstancedMesh
    this.particleGeo = new THREE.BoxGeometry(0.068, 0.068, 0.068);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(
      this.particleGeo,
      this.particleMat,
      this.particleCount
    );
    this.particleMesh.frustumCulled = false;

    _scale.set(0, 0, 0);
    _mat4.makeScale(0, 0, 0);
    _color.setHex(0xffffff);
    for (let i = 0; i < this.particleCount; i++) {
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color);
      this.particles.push({
        active: false,
        age: 0,
        maxAge: 0.3,
        px: 0,
        py: -100,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 18.0,
        size: 1,
        expandRate: 0,
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // 2b. Pre-allocate 48 pooled tumbling brass/12G shell casings in 1 InstancedMesh (zero per-shot allocations)
    this.shellGeo = new THREE.CylinderGeometry(0.0048, 0.0052, 0.024, 6);
    this.shellMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.88,
    });
    this.shellMesh = new THREE.InstancedMesh(this.shellGeo, this.shellMat, this.shellCount);
    this.shellMesh.frustumCulled = false;
    _mat4.makeScale(0, 0, 0);
    _color.setHex(0xd9a84e);
    for (let i = 0; i < this.shellCount; i++) {
      this.shellMesh.setMatrixAt(i, _mat4);
      this.shellMesh.setColorAt(i, _color);
      this.shells.push({
        active: false,
        age: 0,
        maxAge: 1.4,
        px: 0,
        py: -100,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
      });
    }
    this.shellMesh.instanceMatrix.needsUpdate = true;
    if (this.shellMesh.instanceColor) {
      this.shellMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.shellMesh);

    // 3. Pre-allocate 12 multi-stage 3D explosion visuals (PointLight + Core + Outer Fireball + Dual Shockwave Rings + Scorch Mark)
    this.sharedSphereGeo = new THREE.SphereGeometry(1.0, 14, 12);
    this.sharedRingGeo = new THREE.TorusGeometry(1.0, 0.075, 8, 24);
    this.sharedDiscGeo = new THREE.CircleGeometry(1.0, 16);

    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const pointLight = new THREE.PointLight(0xffaa33, 0, 14, 1.6);
      pointLight.position.set(0, 0.35, 0);
      pointLight.visible = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
      });
      const coreSphere = new THREE.Mesh(this.sharedSphereGeo, coreMat);
      coreSphere.frustumCulled = false;

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const outerFireball = new THREE.Mesh(this.sharedSphereGeo, outerMat);
      outerFireball.frustumCulled = false;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const shockwaveRing = new THREE.Mesh(this.sharedRingGeo, ringMat);
      shockwaveRing.rotation.x = Math.PI / 2;
      shockwaveRing.frustumCulled = false;

      const distortionMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const distortionRing = new THREE.Mesh(this.sharedRingGeo, distortionMat);
      distortionRing.rotation.x = Math.PI / 4;
      distortionRing.frustumCulled = false;

      const scorchMat = new THREE.MeshBasicMaterial({
        color: 0x090d16,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const scorchDisc = new THREE.Mesh(this.sharedDiscGeo, scorchMat);
      scorchDisc.rotation.x = -Math.PI / 2;
      scorchDisc.position.y = -0.08;
      scorchDisc.frustumCulled = false;

      // Only mount dynamic PointLights on the first 2 explosion slots so mobile shaders never compile a 12-light uniform loop
      if (i < 2) {
        group.add(pointLight);
      }
      group.add(
        coreSphere,
        outerFireball,
        shockwaveRing,
        distortionRing,
        scorchDisc
      );
      this.scene.add(group);

      this.explosions.push({
        active: false,
        age: 0,
        maxAge: 0.48,
        radius: 3.5,
        group,
        pointLight,
        coreSphere,
        coreMat,
        outerFireball,
        outerMat,
        shockwaveRing,
        ringMat,
        distortionRing,
        distortionMat,
        scorchDisc,
        scorchMat,
      });
    }

    // 4. Pre-allocate 12 in-flight 3D rocket/grenade warhead projectiles (body + ogive nose cone + 4 stabilizer fins + thruster plume)
    this.sharedProjBodyGeo = new THREE.CylinderGeometry(0.038, 0.044, 0.28, 10);
    this.sharedProjPlumeGeo = new THREE.ConeGeometry(0.056, 0.26, 8);
    this.sharedProjNoseGeo = new THREE.ConeGeometry(0.038, 0.11, 10);
    this.sharedProjFinGeo = new THREE.BoxGeometry(0.008, 0.095, 0.085);
    this.sharedProjNoseMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    this.sharedProjFinMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const bodyMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      const bodyMesh = new THREE.Mesh(this.sharedProjBodyGeo, bodyMat);
      bodyMesh.rotation.x = Math.PI / 2;
      bodyMesh.frustumCulled = false;

      const noseMesh = new THREE.Mesh(this.sharedProjNoseGeo, this.sharedProjNoseMat);
      noseMesh.rotation.x = -Math.PI / 2;
      noseMesh.position.z = -0.195;
      noseMesh.frustumCulled = false;

      const finV = new THREE.Mesh(this.sharedProjFinGeo, this.sharedProjFinMat);
      finV.position.z = 0.11;
      finV.frustumCulled = false;

      const finH = new THREE.Mesh(this.sharedProjFinGeo, this.sharedProjFinMat);
      finH.rotation.z = Math.PI / 2;
      finH.position.z = 0.11;
      finH.frustumCulled = false;

      const plumeMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      });
      const plumeMesh = new THREE.Mesh(this.sharedProjPlumeGeo, plumeMat);
      plumeMesh.rotation.x = -Math.PI / 2;
      plumeMesh.position.z = 0.24;
      plumeMesh.frustumCulled = false;

      group.add(bodyMesh, noseMesh, finV, finH, plumeMesh);
      this.scene.add(group);

      this.flightProjectiles.push({
        active: false,
        age: 0,
        duration: 0.22,
        arcHeight: 0.4,
        kind: 'grenade',
        origin: new THREE.Vector3(),
        endpoint: new THREE.Vector3(),
        splashRadius: 3.5,
        colorHex: 0x38bdf8,
        trailTimer: 0,
        group,
        bodyMesh,
        plumeMesh,
        plumeMat,
      });
    }

    // 5. Pre-allocate 16 embedded crossbow bolts (carbon shaft + glowing broadhead + 3-vane fletching)
    this.sharedBoltShaftGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.52, 8);
    this.sharedBoltTipGeo = new THREE.ConeGeometry(0.018, 0.065, 6);
    this.sharedBoltVaneGeo = new THREE.BoxGeometry(0.003, 0.026, 0.085);
    this.sharedBoltShaftMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

    for (let i = 0; i < 16; i++) {
      const group = new THREE.Group();
      group.name = 'EMBEDDED_CROSSBOW_BOLT';
      group.visible = false;

      const shaft = new THREE.Mesh(this.sharedBoltShaftGeo, this.sharedBoltShaftMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 0.22;
      shaft.frustumCulled = false;

      const tipMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const tip = new THREE.Mesh(this.sharedBoltTipGeo, tipMat);
      tip.rotation.x = -Math.PI / 2;
      tip.position.z = -0.02;
      tip.frustumCulled = false;

      const vane1 = new THREE.Mesh(this.sharedBoltVaneGeo, tipMat);
      vane1.position.set(0, 0.014, 0.41);
      vane1.frustumCulled = false;
      const vane2 = new THREE.Mesh(this.sharedBoltVaneGeo, tipMat);
      vane2.rotation.z = (Math.PI * 2) / 3;
      vane2.position.set(-0.012, -0.007, 0.41);
      vane2.frustumCulled = false;
      const vane3 = new THREE.Mesh(this.sharedBoltVaneGeo, tipMat);
      vane3.rotation.z = -(Math.PI * 2) / 3;
      vane3.position.set(0.012, -0.007, 0.41);
      vane3.frustumCulled = false;

      group.add(shaft, tip, vane1, vane2, vane3);
      this.scene.add(group);

      this.embeddedBolts.push({
        active: false,
        age: 0,
        maxAge: 5.0,
        hitPoint: new THREE.Vector3(),
        flightDir: new THREE.Vector3(0, 0, -1),
        baseQuat: new THREE.Quaternion(),
        group,
        tipMat,
      });
    }
  }

  public getActiveEmbeddedBolts(): readonly ActiveEmbeddedBolt[] {
    return this.embeddedBolts.filter((b) => b.active);
  }

  public getActiveExplosions(): readonly ActiveExplosionVisual[] {
    return this.explosions.filter((e) => e.active);
  }

  public spawnTracer(origin: Vec3Like, endpoint: Vec3Like, colorHex: number): void {
    const idx = this.tracerIndex;
    const t = this.tracers[idx];
    this.tracerIndex = (this.tracerIndex + 1) % this.tracerCount;

    _start.set(origin.x, origin.y, origin.z);
    _end.set(endpoint.x, endpoint.y, endpoint.z);
    const dist = _start.distanceTo(_end);
    if (dist < 0.2) return;

    _mid.addVectors(_start, _end).multiplyScalar(0.5);
    _dir.subVectors(_end, _start).normalize();
    _quat.setFromUnitVectors(_up, _dir);

    t.mx = _mid.x;
    t.my = _mid.y;
    t.mz = _mid.z;
    t.qx = _quat.x;
    t.qy = _quat.y;
    t.qz = _quat.z;
    t.qw = _quat.w;
    t.length = dist;
    t.active = true;
    t.age = 0;
    t.maxAge = 0.08;

    _scale.set(1, dist, 1);
    _mat4.compose(_mid, _quat, _scale);
    this.tracerMesh.setMatrixAt(idx, _mat4);
    this.tracerMesh.instanceMatrix.needsUpdate = true;

    _color.setHex(colorHex);
    this.tracerMesh.setColorAt(idx, _color);
    this.tracerColorDirty = true;
  }

  /**
   * Spawns a visible 3D crossbow bolt embedded at `hitPoint` oriented along `flightDir`,
   * with a 0.4 s damped impact settle wobble and 5 s lifetime (Section 5.4).
   */
  public spawnEmbeddedBolt(
    hitPoint: Vec3Like,
    flightDir: Vec3Like,
    colorHex = 0x22c55e
  ): void {
    const bolt = this.embeddedBolts[this.embeddedBoltCursor];
    this.embeddedBoltCursor = (this.embeddedBoltCursor + 1) % this.embeddedBolts.length;

    bolt.hitPoint.set(hitPoint.x, hitPoint.y, hitPoint.z);
    _dir.set(flightDir.x, flightDir.y, flightDir.z);
    if (_dir.lengthSq() < 1e-6) {
      _dir.set(0, 0, -1);
    } else {
      _dir.normalize();
    }
    bolt.flightDir.copy(_dir);

    bolt.group.position.copy(bolt.hitPoint);
    _end.addVectors(bolt.hitPoint, _dir);
    bolt.group.lookAt(_end);
    bolt.baseQuat.copy(bolt.group.quaternion);

    bolt.tipMat.color.setHex(colorHex);
    bolt.age = 0;
    bolt.maxAge = 5.0;
    bolt.active = true;
    bolt.group.visible = true;

    // Small spark burst on bolt penetration
    this.spawnImpactBurst(hitPoint, colorHex, 6);
  }

  /**
   * Spawns a visible 3D rocket, 40mm grenade, plasma orb, or crossbow bolt that flies from
   * `origin` to `endpoint` with a characteristic trajectory (arched for grenades, high-thrust
   * with exhaust plume for rockets) and triggers a multi-stage 3D explosion or embedded bolt at impact.
   */
  public spawnProjectileLaunch(
    origin: Vec3Like,
    endpoint: Vec3Like,
    weaponId: WeaponId,
    splashRadius: number,
    colorHex: number
  ): void {
    const fp = this.flightProjectiles[this.flightCursor];
    this.flightCursor = (this.flightCursor + 1) % this.flightProjectiles.length;

    const kind: ActiveFlightProjectile['kind'] =
      weaponId === 'rgs50'
        ? 'rocket'
        : weaponId === 'm79' || weaponId === 'mgl140' || weaponId === 'fgl24'
        ? 'grenade'
        : weaponId === 'heatgun_plasma'
        ? 'plasma'
        : 'bolt';

    fp.origin.set(origin.x, origin.y, origin.z);
    fp.endpoint.set(endpoint.x, endpoint.y, endpoint.z);
    const dist = fp.origin.distanceTo(fp.endpoint);

    const speed = kind === 'rocket' ? 72 : kind === 'bolt' ? 98 : 46;
    fp.duration = Math.max(0.04, Math.min(0.42, dist / speed));
    fp.arcHeight =
      kind === 'grenade'
        ? Math.min(2.2, Math.max(0.16, dist * 0.08))
        : kind === 'rocket'
        ? Math.min(0.22, dist * 0.01)
        : 0.05;
    fp.kind = kind;
    fp.splashRadius = splashRadius;
    fp.colorHex = colorHex;
    fp.age = 0;
    fp.trailTimer = 0;
    fp.active = true;

    fp.plumeMat.color.setHex(kind === 'rocket' ? 0xf97316 : kind === 'grenade' ? 0xfbbf24 : colorHex);
    fp.plumeMesh.visible = kind !== 'bolt';
    fp.group.position.copy(fp.origin);
    fp.group.lookAt(fp.endpoint);
    fp.group.visible = true;

    // Also spawn immediate detonation or bolt stick if very close (< 3.8m) so close-quarters impacts feel instantaneous
    if (dist < 3.8) {
      if (kind === 'bolt') {
        this.spawnEmbeddedBolt(
          endpoint,
          {
            x: endpoint.x - origin.x,
            y: endpoint.y - origin.y,
            z: endpoint.z - origin.z,
          },
          colorHex
        );
        fp.active = false;
        fp.group.visible = false;
      } else if (splashRadius > 0) {
        this.spawnExplosion(
          endpoint,
          splashRadius,
          colorHex,
          kind === 'rocket' ? 'rocket' : kind === 'plasma' ? 'plasma' : 'grenade'
        );
        fp.splashRadius = 0; // Prevent second visual detonation when flight finishes
      }
    }
  }

  public setPerformanceProfile(
    tier: 'ultra' | 'high' | 'balanced' | 'low_memory',
    budgetScale?: number
  ): void {
    this.qualityTier = tier;
    if (typeof budgetScale === 'number' && Number.isFinite(budgetScale)) {
      this.particleBudgetScale = Math.max(0.25, Math.min(1.0, budgetScale));
    } else {
      this.particleBudgetScale =
        tier === 'low_memory' ? 0.35 : tier === 'balanced' ? 0.6 : tier === 'high' ? 0.85 : 1.0;
    }
    this.maxExplosionLights = tier === 'low_memory' ? 0 : tier === 'balanced' ? 1 : 2;
  }

  public getPoolDiagnostics(): {
    activeParticles: number;
    activeExplosions: number;
    activeProjectiles: number;
    activeTracers: number;
    qualityTier: 'ultra' | 'high' | 'balanced' | 'low_memory';
    particleBudgetScale: number;
    maxExplosionLights: number;
  } {
    let activeParticles = 0;
    for (let i = 0; i < this.particleCount; i++) {
      if (this.particles[i].active) activeParticles++;
    }
    return {
      activeParticles,
      activeExplosions: this.explosions.filter((e) => e.active).length,
      activeProjectiles: this.flightProjectiles.filter((f) => f.active).length,
      activeTracers: this.tracers.filter((t) => t.active).length,
      qualityTier: this.qualityTier,
      particleBudgetScale: this.particleBudgetScale,
      maxExplosionLights: this.maxExplosionLights,
    };
  }

  /**
   * Spawns a multi-stage 3D explosion at `point` whose visual blast envelope and shockwave ring
   * match `1.0 * radius` (exact area-damage splash zone parity with CombatSystem):
   *   1. Dynamic PointLight flash (0.08s peak -> fade, capped by performance profile)
   *   2. Incandescent inner fireball flash sphere + expanding outer fireball shell
   *   3. Ground blast-radius ring + tilted shockwave ring calibrated to `1.0 * radius`
   *   4. Profile-scaled high-velocity bouncing debris/shrapnel chunks + rising smoke puffs + scorch decal
   */
  public spawnExplosion(
    point: Vec3Like,
    radius = 3.5,
    accentHex = 0x38bdf8,
    kind: 'grenade' | 'rocket' | 'plasma' = 'grenade'
  ): void {
    const slotIdx = this.explosionCursor;
    const exp = this.explosions[slotIdx];
    this.explosionCursor = (this.explosionCursor + 1) % this.explosions.length;

    const effRadius = Math.max(1.5, Math.min(8.5, radius));
    exp.active = true;
    exp.age = 0;
    exp.maxAge = kind === 'rocket' ? 0.64 : 0.54;
    exp.radius = effRadius;

    exp.group.position.set(point.x, point.y + 0.14, point.z);
    const useLight = slotIdx < this.maxExplosionLights;
    exp.pointLight.visible = useLight;
    if (useLight) {
      exp.pointLight.color.setHex(kind === 'plasma' ? accentHex : 0xffaa33);
      exp.pointLight.intensity = kind === 'rocket' ? 15.0 : 12.0;
      exp.pointLight.distance = effRadius * 4.5;
    } else {
      exp.pointLight.intensity = 0;
    }

    exp.coreMat.color.setHex(0xfffbeb);
    exp.outerMat.color.setHex(kind === 'plasma' ? accentHex : 0xf97316);
    exp.ringMat.color.setHex(kind === 'plasma' ? accentHex : 0xfbbf24);
    exp.distortionMat.color.setHex(accentHex);

    exp.coreSphere.scale.setScalar(effRadius * 0.22);
    exp.outerFireball.scale.setScalar(effRadius * 0.25);
    exp.shockwaveRing.scale.set(effRadius * 0.2, effRadius * 0.2, 1);
    exp.distortionRing.scale.set(effRadius * 0.18, effRadius * 0.18, 1);
    exp.distortionRing.visible = this.qualityTier !== 'low_memory';
    // Ground scorch & area-damage blast boundary disc matches 1.0x of the exact splash radius
    exp.scorchDisc.scale.setScalar(effRadius * 1.0);
    exp.scorchDisc.visible = point.y <= 2.4;
    exp.group.visible = true;

    // Scale debris & smoke counts by device performance profile so simultaneous explosions never spike frame time
    const baseSparks =
      this.qualityTier === 'low_memory'
        ? 6
        : this.qualityTier === 'balanced'
        ? 10
        : this.qualityTier === 'high'
        ? 18
        : 26;
    const baseSmoke =
      this.qualityTier === 'low_memory'
        ? 4
        : this.qualityTier === 'balanced'
        ? 6
        : this.qualityTier === 'high'
        ? 10
        : 16;
    const sparkCount = Math.max(4, Math.round(baseSparks * this.particleBudgetScale));
    const smokeCount = Math.max(2, Math.round(baseSmoke * this.particleBudgetScale));

    for (let i = 0; i < sparkCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;

      const theta = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = (4.8 + Math.random() * 8.5) * (effRadius / 3.8);
      p.active = true;
      p.age = 0;
      p.maxAge = 0.36 + Math.random() * 0.26;
      p.px = point.x;
      p.py = point.y + 0.18;
      p.pz = point.z;
      p.vx = Math.cos(theta) * spd;
      p.vy = 3.6 + Math.random() * 8.2;
      p.vz = Math.sin(theta) * spd;
      p.gravity = 19.5;
      p.size = 1.15 + Math.random() * 1.0;
      p.expandRate = 0.42;

      _color.setHex(
        i % 4 === 0 ? accentHex : i % 3 === 0 ? 0xfbbf24 : i % 2 === 0 ? 0xf97316 : 0xef4444
      );
      this.particleMesh.setColorAt(idx, _color);
    }

    for (let i = 0; i < smokeCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;

      const theta = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (1.8 + Math.random() * 3.4) * (effRadius / 3.8);
      p.active = true;
      p.age = 0;
      p.maxAge = 0.62 + Math.random() * 0.38;
      p.px = point.x + Math.cos(theta) * (effRadius * 0.18);
      p.py = point.y + 0.25;
      p.pz = point.z + Math.sin(theta) * (effRadius * 0.18);
      p.vx = Math.cos(theta) * spd;
      p.vy = 2.6 + Math.random() * 3.6;
      p.vz = Math.sin(theta) * spd;
      p.gravity = 1.0;
      p.size = 2.1 + Math.random() * 1.4;
      p.expandRate = 3.4;

      _color.setHex(i % 2 === 0 ? 0x334155 : 0x1e293b);
      this.particleMesh.setColorAt(idx, _color);
    }

    this.colorDirty = true;
  }

  public spawnImpactBurst(point: Vec3Like, colorHex: number, count = 8): void {
    const scaledCount = Math.max(2, Math.round(count * this.particleBudgetScale));
    _color.setHex(colorHex);
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;

      p.active = true;
      p.age = 0;
      p.maxAge = 0.2 + Math.random() * 0.14;
      p.px = point.x;
      p.py = point.y;
      p.pz = point.z;
      p.vx = (Math.random() - 0.5) * 7.2;
      p.vy = 1.6 + Math.random() * 5.2;
      p.vz = (Math.random() - 0.5) * 7.2;
      p.gravity = 18.0;
      p.size = 0.65 + Math.random() * 0.7;
      p.expandRate = 0;

      this.particleMesh.setColorAt(idx, _color);
    }
    this.colorDirty = true;
  }

  /**
   * Material-aware bullet surface impact (Metal sparks vs Concrete dust & debris).
   * Offset slightly along surface normal so particles never spawn behind visible walls.
   */
  public spawnSurfaceImpact(
    point: Vec3Like,
    normal: Vec3Like = { x: 0, y: 1, z: 0 },
    surfaceCategory: 'metal' | 'concrete' | 'floor' = 'metal',
    count = 8
  ): void {
    const scaledCount = Math.max(2, Math.round(count * this.particleBudgetScale));
    const ox = point.x + normal.x * 0.04;
    const oy = point.y + normal.y * 0.04;
    const oz = point.z + normal.z * 0.04;

    for (let i = 0; i < scaledCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;

      p.active = true;
      p.age = 0;
      p.px = ox;
      p.py = oy;
      p.pz = oz;

      if (surfaceCategory === 'metal') {
        // High-speed ricochet sparks
        p.maxAge = 0.14 + Math.random() * 0.12;
        p.vx = normal.x * 5.5 + (Math.random() - 0.5) * 8.5;
        p.vy = normal.y * 5.5 + 1.5 + Math.random() * 5.5;
        p.vz = normal.z * 5.5 + (Math.random() - 0.5) * 8.5;
        p.gravity = 22.0;
        p.size = 0.5 + Math.random() * 0.45;
        p.expandRate = 0;
        _color.setHex(i % 3 === 0 ? 0x38bdf8 : 0xfbbf24);
      } else {
        // Concrete / Floor dust puff + small masonry chip
        p.maxAge = 0.24 + Math.random() * 0.16;
        p.vx = normal.x * 2.2 + (Math.random() - 0.5) * 3.8;
        p.vy = normal.y * 2.2 + 0.8 + Math.random() * 2.4;
        p.vz = normal.z * 2.2 + (Math.random() - 0.5) * 3.8;
        p.gravity = 7.5;
        p.size = 0.85 + Math.random() * 0.65;
        p.expandRate = 1.6;
        _color.setHex(i % 2 === 0 ? 0x64748b : 0x475569);
      }

      this.particleMesh.setColorAt(idx, _color);
    }
    this.colorDirty = true;
  }

  /**
   * Spawns subtle low-profile dust puffs on slide initiation or jump landing.
   */
  public spawnMovementDust(position: Vec3Like, count = 6): void {
    const scaledCount = Math.max(2, Math.round(count * this.particleBudgetScale));
    _color.setHex(0x64748b);
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;

      const angle = (i / scaledCount) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.4 + Math.random() * 1.8;

      p.active = true;
      p.age = 0;
      p.maxAge = 0.26 + Math.random() * 0.12;
      p.px = position.x + Math.cos(angle) * 0.22;
      p.py = position.y + 0.08;
      p.pz = position.z + Math.sin(angle) * 0.22;
      p.vx = Math.cos(angle) * speed;
      p.vy = 0.45 + Math.random() * 0.65;
      p.vz = Math.sin(angle) * speed;
      p.gravity = 2.5;
      p.size = 0.75 + Math.random() * 0.45;
      p.expandRate = 2.0;

      this.particleMesh.setColorAt(idx, _color);
    }
    this.colorDirty = true;
  }

  public update(dt: number): void {
    // 1. Update GPU-instanced tracers (zero uploads when idle)
    let anyTracerActive = false;
    for (let i = 0; i < this.tracerCount; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      anyTracerActive = true;
      t.age += dt;
      if (t.age >= t.maxAge) {
        t.active = false;
        _mat4.makeScale(0, 0, 0);
        this.tracerMesh.setMatrixAt(i, _mat4);
      } else {
        const taper = Math.max(0.15, 1 - t.age / t.maxAge);
        _mid.set(t.mx, t.my, t.mz);
        _quat.set(t.qx, t.qy, t.qz, t.qw);
        _scale.set(taper, t.length, taper);
        _mat4.compose(_mid, _quat, _scale);
        this.tracerMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyTracerActive) {
      this.tracerMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.tracerColorDirty && this.tracerMesh.instanceColor) {
      this.tracerMesh.instanceColor.needsUpdate = true;
      this.tracerColorDirty = false;
    }

    // 2. Update in-flight 3D rockets, grenades & bolts
    for (const fp of this.flightProjectiles) {
      if (!fp.active) continue;
      fp.age += dt;
      const u = Math.min(1, fp.age / fp.duration);
      const px = fp.origin.x + (fp.endpoint.x - fp.origin.x) * u;
      const pz = fp.origin.z + (fp.endpoint.z - fp.origin.z) * u;
      const py =
        fp.origin.y +
        (fp.endpoint.y - fp.origin.y) * u +
        4 * fp.arcHeight * u * (1 - u);

      // Compute instantaneous tangent along the parabolic arc so the warhead pitches smoothly over the apex
      const tx = fp.endpoint.x - fp.origin.x;
      const tz = fp.endpoint.z - fp.origin.z;
      const ty = (fp.endpoint.y - fp.origin.y) + 4 * fp.arcHeight * (1 - 2 * u);

      _mid.set(px, py, pz);
      _end.set(px + tx, py + ty, pz + tz);
      fp.group.position.copy(_mid);
      fp.group.lookAt(_end);

      // Emit exhaust/smoke trail particles along flight trajectory (throttled on balanced/low_memory devices)
      fp.trailTimer += dt;
      const trailInterval =
        this.qualityTier === 'low_memory'
          ? 0.065
          : this.qualityTier === 'balanced'
          ? 0.036
          : 0.016;
      if (fp.trailTimer >= trailInterval) {
        fp.trailTimer = 0;
        const idx = this.particleCursor;
        const p = this.particles[idx];
        this.particleCursor = (this.particleCursor + 1) % this.particleCount;
        p.active = true;
        p.age = 0;
        p.maxAge = fp.kind === 'rocket' ? 0.26 : fp.kind === 'plasma' ? 0.22 : 0.2;
        p.px = px;
        p.py = py;
        p.pz = pz;
        p.vx = (Math.random() - 0.5) * 0.9;
        p.vy = 0.4 + Math.random() * 0.6;
        p.vz = (Math.random() - 0.5) * 0.9;
        p.gravity = 0.5;
        p.size = fp.kind === 'rocket' ? 1.3 : fp.kind === 'plasma' ? 1.05 : 0.95;
        p.expandRate = 1.9;
        _color.setHex(
          fp.kind === 'rocket'
            ? 0xf97316
            : fp.kind === 'plasma'
            ? fp.colorHex
            : 0xfbbf24
        );
        this.particleMesh.setColorAt(idx, _color);
        this.colorDirty = true;
      }

      if (u >= 1) {
        fp.active = false;
        fp.group.visible = false;
        if (fp.kind === 'bolt') {
          this.spawnEmbeddedBolt(
            { x: fp.endpoint.x, y: fp.endpoint.y, z: fp.endpoint.z },
            { x: tx, y: ty, z: tz },
            fp.colorHex
          );
        } else if (fp.splashRadius > 0) {
          this.spawnExplosion(
            { x: fp.endpoint.x, y: fp.endpoint.y, z: fp.endpoint.z },
            fp.splashRadius,
            fp.colorHex,
            fp.kind === 'rocket' ? 'rocket' : fp.kind === 'plasma' ? 'plasma' : 'grenade'
          );
        }
      }
    }

    // 3. Update multi-stage 3D explosions + point light flash (1:1 radius parity with splash damage zone)
    for (const exp of this.explosions) {
      if (!exp.active) continue;
      exp.age += dt;
      if (exp.age >= exp.maxAge) {
        exp.active = false;
        exp.pointLight.intensity = 0;
        exp.pointLight.visible = false;
        exp.group.visible = false;
      } else {
        const u = exp.age / exp.maxAge;
        const easeOut = 1 - Math.pow(1 - u, 3);
        const coreS = exp.radius * (0.22 + easeOut * 0.63);
        const outerS = exp.radius * (0.25 + easeOut * 0.75);
        // Shockwave ring expands to 1.00 * exp.radius so the visible blast boundary matches exact area damage
        const ringS = exp.radius * (0.2 + easeOut * 0.8);
        const distS = exp.radius * (0.18 + easeOut * 0.82);

        exp.coreSphere.scale.setScalar(coreS);
        exp.outerFireball.scale.setScalar(outerS);
        exp.shockwaveRing.scale.set(ringS, ringS, 1);
        exp.distortionRing.scale.set(distS, distS, 1);
        exp.distortionRing.rotation.z = u * 2.4;

        if (exp.pointLight.visible) {
          exp.pointLight.intensity = Math.max(0, 14.0 * Math.pow(1 - u, 2.0));
        }
        exp.coreMat.opacity = Math.max(0, 0.98 * (1 - u * 1.2));
        exp.outerMat.opacity = Math.max(0, 0.9 * (1 - u));
        exp.ringMat.opacity = Math.max(0, 0.95 * (1 - u * 0.88));
        exp.distortionMat.opacity = Math.max(0, 0.8 * (1 - u));
        exp.scorchMat.opacity = Math.max(0, 0.82 * (1 - u * 0.72));
      }
    }

    // 4. Update embedded crossbow bolts (0.4 s damped sine wobble on impact, 5 s lifetime)
    for (const bolt of this.embeddedBolts) {
      if (!bolt.active) continue;
      bolt.age += dt;
      if (bolt.age >= bolt.maxAge) {
        bolt.active = false;
        bolt.group.visible = false;
      } else if (bolt.age <= 0.42) {
        const wobble = Math.sin(bolt.age * 46) * Math.exp(-bolt.age * 9.5) * 0.095;
        bolt.group.quaternion.copy(bolt.baseQuat);
        bolt.group.rotateX(wobble);
        bolt.group.rotateY(wobble * 0.55);
      } else {
        bolt.group.quaternion.copy(bolt.baseQuat);
      }
    }

    // 5. Update instanced particles (with ground bounce for shrapnel/debris)
    let anyActive = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
      } else {
        p.vy -= p.gravity * dt;
        p.px += p.vx * dt;
        p.py += p.vy * dt;
        p.pz += p.vz * dt;
        if (p.py < 0.05 && p.vy < 0 && p.gravity > 10) {
          p.py = 0.05;
          p.vy = -p.vy * 0.42;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
        const lifeRatio = 1 - p.age / p.maxAge;
        const s = p.size * (1 + p.expandRate * (p.age / p.maxAge)) * lifeRatio;
        _start.set(p.px, p.py, p.pz);
        _quat.identity();
        _scale.set(s, s, s);
        _mat4.compose(_start, _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.colorDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
      this.colorDirty = false;
    }

    // 6. Update pooled tumbling brass/shotgun shell casings (zero GC)
    let anyShellActive = false;
    for (let i = 0; i < this.shellCount; i++) {
      const sh = this.shells[i];
      if (!sh.active) continue;
      anyShellActive = true;
      sh.age += dt;
      if (sh.age >= sh.maxAge) {
        sh.active = false;
        _mat4.makeScale(0, 0, 0);
        this.shellMesh.setMatrixAt(i, _mat4);
      } else {
        sh.vy -= 12.5 * dt;
        sh.px += sh.vx * dt;
        sh.py += sh.vy * dt;
        sh.pz += sh.vz * dt;
        sh.rx += sh.vrx * dt;
        sh.ry += sh.vry * dt;
        sh.rz += sh.vrz * dt;
        if (sh.py < 0.025 && sh.vy < 0) {
          sh.py = 0.025;
          sh.vy = -sh.vy * 0.34;
          sh.vx *= 0.62;
          sh.vz *= 0.62;
          sh.vrx *= 0.55;
          sh.vry *= 0.55;
          sh.vrz *= 0.55;
        }
        const fade = sh.age > sh.maxAge * 0.78 ? (sh.maxAge - sh.age) / (sh.maxAge * 0.22) : 1;
        _start.set(sh.px, sh.py, sh.pz);
        _shellEuler.set(sh.rx, sh.ry, sh.rz);
        _quat.setFromEuler(_shellEuler);
        _scale.set(sh.scaleX * fade, sh.scaleY * fade, sh.scaleZ * fade);
        _mat4.compose(_start, _quat, _scale);
        this.shellMesh.setMatrixAt(i, _mat4);
      }
    }
    if (anyShellActive) {
      this.shellMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.shellColorDirty && this.shellMesh.instanceColor) {
      this.shellMesh.instanceColor.needsUpdate = true;
      this.shellColorDirty = false;
    }
  }

  /**
   * Ejects a pooled spinning brass or 12G shotgun hull from the firearm's ejection port.
   * Respects device quality budget (skipped on low_memory when budget scale is minimal).
   */
  public spawnShellCasing(
    origin: Vec3Like,
    rightDir: Vec3Like,
    upDir: Vec3Like,
    fwdDir: Vec3Like,
    isShotgunHull = false
  ): void {
    if (this.qualityTier === 'low_memory' && this.particleBudgetScale < 0.4) {
      return;
    }
    const idx = this.shellCursor;
    this.shellCursor = (this.shellCursor + 1) % this.shellCount;
    const sh = this.shells[idx];

    const speedR = 1.65 + Math.random() * 0.75;
    const speedU = 1.15 + Math.random() * 0.55;
    const speedB = -0.35 + (Math.random() - 0.5) * 0.45;

    sh.active = true;
    sh.age = 0;
    sh.maxAge = this.qualityTier === 'low_memory' ? 0.75 : 1.35;
    sh.px = origin.x;
    sh.py = origin.y;
    sh.pz = origin.z;
    sh.vx = rightDir.x * speedR + upDir.x * speedU + fwdDir.x * speedB;
    sh.vy = rightDir.y * speedR + upDir.y * speedU + fwdDir.y * speedB;
    sh.vz = rightDir.z * speedR + upDir.z * speedU + fwdDir.z * speedB;
    sh.rx = Math.random() * Math.PI;
    sh.ry = Math.random() * Math.PI;
    sh.rz = Math.random() * Math.PI;
    sh.vrx = 12 + Math.random() * 14;
    sh.vry = 8 + Math.random() * 12;
    sh.vrz = 14 + Math.random() * 16;
    sh.scaleX = isShotgunHull ? 1.55 : 1.0;
    sh.scaleY = isShotgunHull ? 1.45 : 1.0;
    sh.scaleZ = isShotgunHull ? 1.55 : 1.0;

    _color.setHex(isShotgunHull ? 0xb91c1c : 0xe0b24c);
    this.shellMesh.setColorAt(idx, _color);
    this.shellColorDirty = true;
  }

  public getActiveShellCount(): number {
    let count = 0;
    for (let i = 0; i < this.shellCount; i++) {
      if (this.shells[i].active) count++;
    }
    return count;
  }

  public clearAll(): void {
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < this.tracerCount; i++) {
      this.tracers[i].active = false;
      this.tracerMesh.setMatrixAt(i, _mat4);
    }
    this.tracerMesh.instanceMatrix.needsUpdate = true;
    for (const fp of this.flightProjectiles) {
      fp.active = false;
      fp.group.visible = false;
    }
    for (const exp of this.explosions) {
      exp.active = false;
      exp.pointLight.intensity = 0;
      exp.group.visible = false;
    }
    for (const bolt of this.embeddedBolts) {
      bolt.active = false;
      bolt.group.visible = false;
    }
    for (let i = 0; i < this.particleCount; i++) {
      this.particles[i].active = false;
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.shellCount; i++) {
      this.shells[i].active = false;
      this.shellMesh.setMatrixAt(i, _mat4);
    }
    this.shellMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.tracerMesh);
    this.sharedTracerGeo.dispose();
    this.tracerMat.dispose();
    this.sharedSphereGeo.dispose();
    this.sharedRingGeo.dispose();
    this.sharedDiscGeo.dispose();
    for (const exp of this.explosions) {
      this.scene.remove(exp.group);
      exp.coreMat.dispose();
      exp.outerMat.dispose();
      exp.ringMat.dispose();
      exp.distortionMat.dispose();
      exp.scorchMat.dispose();
    }
    this.sharedProjBodyGeo.dispose();
    this.sharedProjPlumeGeo.dispose();
    this.sharedProjNoseGeo.dispose();
    this.sharedProjFinGeo.dispose();
    this.sharedProjNoseMat.dispose();
    this.sharedProjFinMat.dispose();
    for (const fp of this.flightProjectiles) {
      this.scene.remove(fp.group);
      (fp.bodyMesh.material as THREE.Material)?.dispose?.();
      fp.plumeMat.dispose();
    }
    this.sharedBoltShaftGeo.dispose();
    this.sharedBoltTipGeo.dispose();
    this.sharedBoltVaneGeo.dispose();
    this.sharedBoltShaftMat.dispose();
    for (const bolt of this.embeddedBolts) {
      this.scene.remove(bolt.group);
      bolt.tipMat.dispose();
    }
    this.scene.remove(this.particleMesh);
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.scene.remove(this.shellMesh);
    this.shellGeo.dispose();
    this.shellMat.dispose();
  }
}
