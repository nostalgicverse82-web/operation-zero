import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type CrateVisualVariant } from '../../shared/economy';
import { buildProceduralCrateModel, CRATE_THEMES } from '../world/crates/CrateModelBuilder';
import { getRadialSparkParticleTexture } from '../world/ultraMaterialsAndTextures';
import { type CrateMechanicalPhase } from './crateOpeningTimeline';

export interface CrateOpeningStage3DProps {
  variant: CrateVisualVariant;
  accentHex?: string;
  phase: CrateMechanicalPhase;
  phaseProgress: number;
  /** When true (during Stage 2 CONGRATULATIONS!), holds the crate open with a soft ambient glow backdrop */
  backdropMode?: boolean;
  className?: string;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const PARTICLE_COUNT = 96;

/**
 * Fullscreen Ultra-Legendary 3D Crate Opening Stage.
 * Renders the genuine multi-part 3D armored vault from CrateModelBuilder with:
 * - RoomEnvironment PBR reflections + 3-point warm/cool studio lighting + grounded studio pedestal & floor grid
 * - 5 coordinated mechanical animation phases:
 *   0-1) Arrival & camera sweep
 *   2) Energy charging & rising orbital particles
 *   3) Dual mechanical latches releasing sequentially + vibration + camera dolly
 *   4) Hinged 3D lid swinging open + interior volumetric light beam + outward particle burst
 *   5) Glowing reward energy core rising out of the vault into Stage 2 CONGRATULATIONS!
 * - Responsive ResizeObserver aspect-aware framing across mobile, tablet, desktop, and ultrawide
 * - Software WebGL detection + afterDraw frame pacing + full GPU resource disposal on unmount
 */
export const CrateOpeningStage3D: React.FC<CrateOpeningStage3DProps> = ({
  variant,
  accentHex,
  phase,
  phaseProgress,
  backdropMode = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    phase,
    phaseProgress,
    backdropMode,
  });
  stateRef.current.phase = phase;
  stateRef.current.phaseProgress = phaseProgress;
  stateRef.current.backdropMode = backdropMode;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(160, container.clientWidth || window.innerWidth || 640);
    const height = Math.max(160, container.clientHeight || window.innerHeight || 480);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050814);
    scene.fog = new THREE.FogExp2(0x050814, 0.085);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.08, 60);
    camera.position.set(0, 1.55, 5.2);
    camera.lookAt(0, 0.08, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: isSoftwareGl,
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height, false);
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Mandatory Studio PBR Environment Map (RoomEnvironment) so brushed gold & dark armor gleam
    let envTex: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTex = pmrem.fromScene(roomEnv, 0.04).texture;
      scene.environment = envTex;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      envTex = null;
    }

    const theme = CRATE_THEMES[variant] || CRATE_THEMES.five_weapon_vault;
    const accentColor = accentHex
      ? new THREE.Color(accentHex)
      : new THREE.Color(theme.coreEmissive);

    // Balanced Studio 3-Point + Hemisphere Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x111827, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 2.0);
    keyLight.position.set(3.8, 5.6, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -3.2;
      keyLight.shadow.camera.right = 3.2;
      keyLight.shadow.camera.top = 3.2;
      keyLight.shadow.camera.bottom = -3.2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(accentColor.getHex(), 1.9);
    rimLight.position.set(-3.8, 2.8, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    fillLight.position.set(-2.6, 1.4, 3.2);
    scene.add(fillLight);

    const spotLight = new THREE.SpotLight(0xfff7ed, 2.6, 14, Math.PI / 5, 0.55, 1.4);
    spotLight.position.set(0, 5.4, 1.4);
    spotLight.target.position.set(0, 0, 0);
    scene.add(spotLight);
    scene.add(spotLight.target);

    // Deliberate Dark Studio Floor, Subtle Tactical Grid & Tiered Glowing Vault Pedestal
    const disposedGeos: THREE.BufferGeometry[] = [];
    const disposedMats: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposedMats.push(m);
      return m;
    };

    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(14, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x070c18,
          metalness: 0.72,
          roughness: 0.38,
        })
      )
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.58;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(16, 28, accentColor.getHex(), 0x1e293b);
    gridHelper.position.y = -0.565;
    const gridMat = gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.24;
    gridMat.polygonOffset = true;
    gridMat.polygonOffsetFactor = -1;
    gridMat.polygonOffsetUnits = -1;
    scene.add(gridHelper);

    const outerPedestal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.62, 1.78, 0.08, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.85,
          roughness: 0.26,
        })
      )
    );
    outerPedestal.position.y = -0.54;
    outerPedestal.receiveShadow = true;
    scene.add(outerPedestal);

    const innerPedestal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.36, 1.46, 0.06, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x171d2c,
          metalness: 0.88,
          roughness: 0.22,
        })
      )
    );
    innerPedestal.position.y = -0.49;
    innerPedestal.receiveShadow = true;
    scene.add(innerPedestal);

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      })
    );
    const pedestalRing = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(1.38, 1.45, 64)),
      ringMat
    );
    pedestalRing.rotation.x = -Math.PI / 2;
    pedestalRing.position.y = -0.455;
    scene.add(pedestalRing);

    const outerHaloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const outerHalo = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(1.75, 2.35, 64)),
      outerHaloMat
    );
    outerHalo.rotation.x = -Math.PI / 2;
    outerHalo.position.y = -0.545;
    scene.add(outerHalo);

    // Build genuine multi-part 3D Armored Vault / Supply Crate
    const crateRig = buildProceduralCrateModel(variant, accentHex);
    const stagePivot = new THREE.Group();
    stagePivot.add(crateRig.root);
    scene.add(stagePivot);

    // Ascending Golden Reward Energy Orb that rises from the opened crate during Phase 5 ('emerging')
    const rewardBeaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: accentColor,
        emissiveIntensity: 3.0,
        metalness: 0.2,
        roughness: 0.08,
        transparent: true,
        opacity: 0,
      })
    );
    const rewardBeacon = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.24, 2)),
      rewardBeaconMat
    );
    rewardBeacon.position.set(0, 0.15, 0);
    stagePivot.add(rewardBeacon);

    const rewardAuraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const rewardAura = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.46, 0.022, 12, 48)),
      rewardAuraMat
    );
    rewardAura.position.set(0, 0.15, 0);
    stagePivot.add(rewardAura);

    // Atmospheric Studio & Burst Energy Particles (pre-allocated TypedArrays -> zero GC)
    const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
    const particleBaseAngles = new Float32Array(PARTICLE_COUNT);
    const particleBaseRadii = new Float32Array(PARTICLE_COUNT);
    const particleSpeeds = new Float32Array(PARTICLE_COUNT);
    const particleOffsets = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particleBaseAngles[i] = (i / PARTICLE_COUNT) * Math.PI * 2 + (i % 7) * 0.21;
      particleBaseRadii[i] = 0.55 + ((i * 37) % 100) / 100 * 1.45;
      particleSpeeds[i] = 0.45 + ((i * 19) % 100) / 100 * 1.15;
      particleOffsets[i] = ((i * 53) % 100) / 100;
      particlePositions[i * 3] = Math.cos(particleBaseAngles[i]) * particleBaseRadii[i];
      particlePositions[i * 3 + 1] = -0.35 + particleOffsets[i] * 2.2;
      particlePositions[i * 3 + 2] = Math.sin(particleBaseAngles[i]) * particleBaseRadii[i];
    }
    const particleGeo = trackGeo(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(particlePositions, 3);
    particleGeo.setAttribute('position', posAttr);
    const sparkTex = getRadialSparkParticleTexture();
    const particleMat = trackMat(
      new THREE.PointsMaterial({
        color: accentColor,
        map: sparkTex || undefined,
        size: 0.14,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      })
    );
    const particles = new THREE.Points(particleGeo, particleMat);
    particles.frustumCulled = false;
    scene.add(particles);

    // Responsive camera framing helper: ensures full crate remains hero-scaled on every aspect ratio
    let viewportAspect = width / height;
    const computeBaseDistance = (aspect: number): number => {
      if (aspect < 0.72) return 5.35; // Mobile portrait
      if (aspect < 1.05) return 4.35; // Tablet portrait / square
      if (aspect > 2.0) return 3.35; // Ultrawide
      return 3.72; // Standard desktop & landscape
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      const w = Math.max(160, Math.round(entry.contentRect.width));
      const h = Math.max(160, Math.round(entry.contentRect.height));
      viewportAspect = w / h;
      camera.aspect = viewportAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Pre-allocated animation state & vectors
    const lookTarget = new THREE.Vector3(0, 0.08, 0);
    const desiredLookTarget = new THREE.Vector3(0, 0.08, 0);
    let disposed = false;
    let frameId = 0;
    let prevTime = performance.now();
    let elapsed = 0;

    let crateScale = 0.72;
    let crateDropY = 0.65;
    let yaw = -0.65;
    let leftLatchProg = 0;
    let rightLatchProg = 0;
    let lidAngle = 0;
    let beamOpacity = 0;
    let beaconHeight = 0.08;
    let beaconOpacity = 0;
    let camPosX = 0.9;
    let camPosY = 1.85;
    let camPosZ = computeBaseDistance(viewportAspect) * 1.28;

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof gl.fenceSync === 'function'
          ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const { phase: curPhase, phaseProgress: curProg, backdropMode: isBackdrop } = stateRef.current;
      const baseDist = computeBaseDistance(viewportAspect);

      // Determine targets per mechanical sub-phase
      let targetScale = 1.0;
      let targetDropY = 0.0;
      let targetLeftLatch = 0;
      let targetRightLatch = 0;
      let targetLid = 0;
      let targetBeam = 0;
      let targetCoreLight = 1.2;
      let targetStripEmissive = 1.4;
      let targetBeaconOpacity = 0;
      let targetBeaconY = 0.05;
      let targetCamX = 0.0;
      let targetCamY = 1.08;
      let targetCamZ = baseDist;
      let shakeAmp = 0;
      let rotSpeed = 0.32;

      if (isBackdrop) {
        // Stage 2: Opened glowing crate softly framing CONGRATULATIONS! letters
        targetLeftLatch = 1;
        targetRightLatch = 1;
        targetLid = -1.94;
        targetBeam = 0.42;
        targetCoreLight = 4.6;
        targetStripEmissive = 2.8;
        targetBeaconOpacity = 0.85;
        targetBeaconY = 0.82 + Math.sin(elapsed * 3.0) * 0.06;
        targetCamX = Math.sin(elapsed * 0.35) * 0.38;
        targetCamY = 1.38;
        targetCamZ = baseDist * 1.06;
        desiredLookTarget.set(0, 0.36, 0);
        rotSpeed = 0.16;
      } else if (curPhase === 'arrival') {
        targetScale = 1.0;
        targetDropY = 0.0;
        targetCamX = 0.45 * (1 - curProg);
        targetCamY = 1.45 - 0.32 * curProg;
        targetCamZ = baseDist * (1.22 - 0.18 * curProg);
        desiredLookTarget.set(0, 0.05, 0);
        targetCoreLight = 1.1 + curProg * 0.6;
        targetStripEmissive = 1.2 + curProg * 0.5;
        rotSpeed = 0.55;
      } else if (curPhase === 'charging') {
        targetCamX = Math.sin(elapsed * 0.8) * 0.28;
        targetCamY = 1.12;
        targetCamZ = baseDist * (1.04 - 0.1 * curProg);
        desiredLookTarget.set(0, 0.08, 0);
        targetCoreLight = 1.7 + curProg * 2.2;
        targetStripEmissive = 1.8 + curProg * 2.1;
        shakeAmp = 0.006 * curProg;
        rotSpeed = 0.48;
      } else if (curPhase === 'unlocking') {
        // Sequential latch release: left latch pops first, then right latch
        targetLeftLatch = curProg > 0.12 ? 1 : 0;
        targetRightLatch = curProg > 0.46 ? 1 : 0;
        targetCamX = 0.0;
        targetCamY = 1.02;
        targetCamZ = baseDist * (0.94 - 0.1 * curProg);
        desiredLookTarget.set(0, 0.16, 0);
        targetCoreLight = 3.8 + curProg * 1.6;
        targetStripEmissive = 3.8;
        shakeAmp = 0.022;
        rotSpeed = 0.14;
      } else if (curPhase === 'opening') {
        targetLeftLatch = 1;
        targetRightLatch = 1;
        targetLid = -1.94;
        targetBeam = 0.62;
        targetCoreLight = 6.2;
        targetStripEmissive = 4.4;
        targetBeaconOpacity = Math.min(0.65, curProg * 0.85);
        targetBeaconY = 0.12 + curProg * 0.48;
        targetCamX = -0.22 * curProg;
        targetCamY = 1.05 + curProg * 0.46;
        targetCamZ = baseDist * (0.86 + curProg * 0.16);
        desiredLookTarget.set(0, 0.22 + curProg * 0.16, 0);
        shakeAmp = curProg < 0.25 ? 0.016 * (1 - curProg * 4) : 0;
        rotSpeed = 0.2;
      } else {
        // 'emerging': controlled energy bloom + reward core lifting out of vault
        targetLeftLatch = 1;
        targetRightLatch = 1;
        targetLid = -1.94;
        targetBeam = 0.72 - curProg * 0.2;
        targetCoreLight = 6.8;
        targetStripEmissive = 4.8;
        targetBeaconOpacity = 0.96;
        targetBeaconY = 0.56 + curProg * 0.48;
        targetCamX = -0.22 + curProg * 0.34;
        targetCamY = 1.5 - curProg * 0.14;
        targetCamZ = baseDist * (1.02 - curProg * 0.06);
        desiredLookTarget.set(0, 0.38 + curProg * 0.22, 0);
        rotSpeed = 0.26;
      }

      // Smooth frame-rate independent exponential damping (never snaps)
      crateScale = THREE.MathUtils.damp(crateScale, targetScale, 6.2, dt);
      crateDropY = THREE.MathUtils.damp(crateDropY, targetDropY, 6.5, dt);
      leftLatchProg = THREE.MathUtils.damp(leftLatchProg, targetLeftLatch, 11.0, dt);
      rightLatchProg = THREE.MathUtils.damp(rightLatchProg, targetRightLatch, 11.0, dt);
      lidAngle = THREE.MathUtils.damp(lidAngle, targetLid, 5.2, dt);
      beamOpacity = THREE.MathUtils.damp(beamOpacity, targetBeam, 5.5, dt);
      beaconHeight = THREE.MathUtils.damp(beaconHeight, targetBeaconY, 5.0, dt);
      beaconOpacity = THREE.MathUtils.damp(beaconOpacity, targetBeaconOpacity, 6.0, dt);

      // During unlocking/opening gently square the front face toward camera so latches & lid read clearly
      if (curPhase === 'unlocking' || curPhase === 'opening') {
        const nearestFront = Math.round(yaw / (Math.PI * 2)) * (Math.PI * 2) + 0.18;
        yaw = THREE.MathUtils.damp(yaw, nearestFront, 3.6, dt);
      } else {
        yaw += dt * rotSpeed;
      }

      camPosX = THREE.MathUtils.damp(camPosX, targetCamX, 4.2, dt);
      camPosY = THREE.MathUtils.damp(camPosY, targetCamY, 4.2, dt);
      camPosZ = THREE.MathUtils.damp(camPosZ, targetCamZ, 4.2, dt);
      lookTarget.lerp(desiredLookTarget, 1 - Math.exp(-5.0 * dt));

      camera.position.set(camPosX, camPosY, camPosZ);
      camera.lookAt(lookTarget);

      // Apply mechanical transforms to the genuine 3D crate rig
      const shakeX = shakeAmp > 0 ? Math.sin(elapsed * 64) * shakeAmp : 0;
      const shakeZ = shakeAmp > 0 ? Math.cos(elapsed * 52) * shakeAmp * 0.6 : 0;
      stagePivot.scale.setScalar(crateScale);
      stagePivot.position.set(shakeX, crateDropY + Math.sin(elapsed * 2.2) * 0.015, shakeZ);
      stagePivot.rotation.y = yaw;

      crateRig.lidPivot.rotation.x = lidAngle;
      crateRig.leftLatch.rotation.x = -leftLatchProg * 0.95;
      crateRig.leftLatch.position.z = 0.535 + leftLatchProg * 0.11;
      crateRig.leftLatch.position.y = 0.74 - leftLatchProg * 0.05;

      crateRig.rightLatch.rotation.x = -rightLatchProg * 0.95;
      crateRig.rightLatch.position.z = 0.535 + rightLatchProg * 0.11;
      crateRig.rightLatch.position.y = 0.74 - rightLatchProg * 0.05;

      // Energy core, accent strips & volumetric beam illumination
      crateRig.coreMesh.rotation.y += dt * (curPhase === 'arrival' ? 1.4 : 4.8);
      crateRig.coreMesh.rotation.x += dt * 1.4;
      crateRig.coreMesh.position.y = 0.44 + (lidAngle < -0.5 ? 0.24 + Math.sin(elapsed * 4.5) * 0.04 : 0);

      crateRig.coreLight.intensity = THREE.MathUtils.damp(
        crateRig.coreLight.intensity,
        targetCoreLight,
        6.0,
        dt
      );
      for (let i = 0; i < crateRig.accentStrips.length; i++) {
        const mat = crateRig.accentStrips[i].material as THREE.MeshStandardMaterial;
        if (mat && typeof mat.emissiveIntensity === 'number') {
          mat.emissiveIntensity = THREE.MathUtils.damp(
            mat.emissiveIntensity,
            targetStripEmissive,
            6.5,
            dt
          );
        }
      }

      (crateRig.lightBeam.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
      crateRig.lightBeam.rotation.y = elapsed * 0.95;
      crateRig.lightBeam.scale.set(1 + beamOpacity * 0.28, 1 + beamOpacity * 0.35, 1 + beamOpacity * 0.28);

      // Rising reward energy beacon
      rewardBeacon.position.y = beaconHeight;
      rewardBeacon.rotation.y = elapsed * 2.6;
      rewardBeacon.rotation.x = elapsed * 1.3;
      rewardBeaconMat.opacity = beaconOpacity;
      rewardBeacon.scale.setScalar(0.65 + beaconOpacity * 0.55);

      rewardAura.position.y = beaconHeight;
      rewardAura.rotation.x = Math.PI / 2 + Math.sin(elapsed * 2.2) * 0.35;
      rewardAura.rotation.y = elapsed * 1.8;
      rewardAuraMat.opacity = beaconOpacity * 0.75;
      rewardAura.scale.setScalar(0.7 + beaconOpacity * 0.65);

      // Pedestal ring pulse
      ringMat.opacity = 0.45 + Math.sin(elapsed * 3.5) * 0.14 + beamOpacity * 0.3;
      outerHaloMat.opacity = 0.12 + beamOpacity * 0.24;

      // Update atmospheric / burst energy particles
      const burstBoost = curPhase === 'opening' || curPhase === 'emerging' || isBackdrop ? 1.8 : curPhase === 'charging' || curPhase === 'unlocking' ? 1.25 : 0.75;
      const posArray = posAttr.array as Float32Array;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const cycle = (particleOffsets[i] + elapsed * 0.24 * particleSpeeds[i] * burstBoost) % 1;
        const angle = particleBaseAngles[i] + elapsed * 0.42 * (i % 2 === 0 ? 1 : -1);
        const radius =
          curPhase === 'opening' || curPhase === 'emerging' || isBackdrop
            ? 0.28 + cycle * particleBaseRadii[i] * 1.35
            : particleBaseRadii[i] * (1.15 - cycle * 0.35);
        posArray[i * 3] = Math.cos(angle) * radius;
        posArray[i * 3 + 1] = -0.35 + cycle * 2.75;
        posArray[i * 3 + 2] = Math.sin(angle) * radius;
      }
      posAttr.needsUpdate = true;
      particleMat.opacity = curPhase === 'arrival' ? 0.32 : curPhase === 'charging' ? 0.62 : 0.85;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      crateRig.dispose();
      for (const g of disposedGeos) g.dispose();
      for (const m of disposedMats) m.dispose();
      if (envTex) envTex.dispose();
      renderer.dispose();
      try {
        renderer.getContext()?.getExtension?.('WEBGL_lose_context')?.loseContext();
      } catch {
        // ignore context release errors
      }
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant, accentHex]);

  return (
    <div
      ref={containerRef}
      data-testid="crate-opening-3d-stage"
      data-crate-phase={phase}
      className={`w-full h-full min-h-0 overflow-hidden select-none ${className || 'relative'}`}
    />
  );
};
