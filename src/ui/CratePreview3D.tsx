import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { type CrateVisualVariant } from '../../shared/economy';
import { buildProceduralCrateModel, CRATE_THEMES } from '../world/crates/CrateModelBuilder';

export type CrateAnimStage = 'idle' | 'lock_activate' | 'opening' | 'revealed';

export interface CratePreview3DProps {
  variant: CrateVisualVariant;
  accentHex?: string;
  stage?: CrateAnimStage;
  interactive?: boolean;
  className?: string;
  compact?: boolean;
}

/**
 * Interactive, GPU-safe Three.js 3D Supply Crate Renderer.
 * Renders a real multi-part 3D armored crate with hinged lid, animated latches, studio lighting,
 * drag-to-orbit inspection, and strict WebGL resource disposal on unmount.
 */
export const CratePreview3D: React.FC<CratePreview3DProps> = ({
  variant,
  accentHex,
  stage = 'idle',
  interactive = true,
  className = '',
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<CrateAnimStage>(stage);
  stageRef.current = stage;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(120, container.clientWidth || 320);
    const height = Math.max(120, container.clientHeight || 240);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(0, compact ? 1.15 : 1.05, compact ? 3.55 : 3.25);
    camera.lookAt(0, 0.08, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !compact,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Studio Lighting (Key, Cool Rim, Warm Fill, Ambient)
    const theme = CRATE_THEMES[variant] || CRATE_THEMES.five_weapon_vault;
    const accentColor = accentHex ? new THREE.Color(accentHex) : new THREE.Color(theme.coreEmissive);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(3.2, 4.5, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(accentColor.getHex(), 1.35);
    rimLight.position.set(-3.4, 2.2, -2.8);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.65);
    fillLight.position.set(-2.2, 1.0, 2.8);
    scene.add(fillLight);

    // Subtle reflective tactical pedestal disc beneath crate
    const discGeo = new THREE.CylinderGeometry(1.38, 1.48, 0.06, 36);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.7,
      roughness: 0.35,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.49;
    scene.add(disc);

    const ringGeo = new THREE.RingGeometry(1.32, 1.38, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.455;
    scene.add(ring);

    // Build real 3D Supply Crate
    const crateRig = buildProceduralCrateModel(variant, accentHex);
    const stagePivot = new THREE.Group();
    stagePivot.add(crateRig.root);
    scene.add(stagePivot);

    // Pointer Orbit Interaction
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let yaw = 0.52;
    let pitch = 0.14;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw += dx * 0.011;
      pitch = Math.max(-0.22, Math.min(0.45, pitch + dy * 0.008));
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    if (interactive) {
      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(120, container.clientWidth || 320);
      const h = Math.max(120, container.clientHeight || 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lidAngle = 0;
    let latchProgress = 0;
    let beamOpacity = 0;
    let elapsed = 0;
    let prevTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      elapsed += dt;

      const curStage = stageRef.current;

      // Auto-turntable rotation unless user is dragging
      if (!isDragging) {
        const rotSpeed = curStage === 'lock_activate' ? 0.85 : curStage === 'opening' ? 0.35 : 0.42;
        yaw += dt * rotSpeed;
      }

      // Target lid, latch, and core beam dynamics per cinematic step
      const targetLatch = curStage === 'idle' ? 0 : 1;
      const targetLid = curStage === 'opening' || curStage === 'revealed' ? -1.88 : 0;
      const targetBeam = curStage === 'opening' ? 0.55 : curStage === 'revealed' ? 0.32 : 0.0;

      latchProgress += (targetLatch - latchProgress) * Math.min(1, dt * 8);
      lidAngle += (targetLid - lidAngle) * Math.min(1, dt * 4.5);
      beamOpacity += (targetBeam - beamOpacity) * Math.min(1, dt * 5);

      crateRig.lidPivot.rotation.x = lidAngle;

      // Mechanical latches unlock and swing outward
      crateRig.leftLatch.rotation.x = -latchProgress * 0.85;
      crateRig.leftLatch.position.z = 0.535 + latchProgress * 0.09;
      crateRig.rightLatch.rotation.x = -latchProgress * 0.85;
      crateRig.rightLatch.position.z = 0.535 + latchProgress * 0.09;

      // Subtle vibration during lock activation
      const shake =
        curStage === 'lock_activate' ? Math.sin(elapsed * 55) * 0.025 : 0;
      stagePivot.position.x = shake;
      stagePivot.position.y = Math.sin(elapsed * 2.1) * 0.025;
      stagePivot.rotation.y = yaw;
      stagePivot.rotation.x = pitch;

      // Energy core spins faster when unlocking/opening
      crateRig.coreMesh.rotation.y += dt * (curStage === 'idle' ? 1.2 : 4.2);
      crateRig.coreMesh.rotation.x += dt * 1.1;
      crateRig.coreMesh.position.y =
        0.44 + (curStage === 'opening' || curStage === 'revealed' ? 0.22 + Math.sin(elapsed * 4) * 0.05 : 0);

      crateRig.coreLight.intensity =
        curStage === 'opening' ? 4.2 : curStage === 'lock_activate' ? 2.6 : 1.0 + Math.sin(elapsed * 3) * 0.25;
      (crateRig.lightBeam.material as THREE.MeshBasicMaterial).opacity = beamOpacity;
      crateRig.lightBeam.rotation.y = elapsed * 0.8;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      if (interactive) {
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      }
      crateRig.dispose();
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (domEl.parentElement === container) {
        container.removeChild(domEl);
      }
    };
  }, [variant, accentHex, interactive, compact]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full select-none ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      data-testid={`crate-3d-preview-${variant}`}
    />
  );
};
