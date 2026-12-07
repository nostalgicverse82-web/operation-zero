import * as THREE from 'three';

/**
 * Configures high-contrast PBR environment reflection intensity on all weapon materials.
 *
 * NOTE: Do NOT assign a module-global DataTexture to `std.envMap`, because Three.js caches
 * PMREM CubeUV WebGLRenderTargets per Texture instance in a WeakMap tied to the first
 * WebGLRenderer that renders it. Sharing a single Texture across the main game WebGLRenderer
 * and the Armory preview WebGLRenderer causes cross-context WebGL texture bind failures.
 * Instead, each renderer sets its own context-local `scene.environment` via PMREMGenerator + RoomEnvironment.
 */
const ENV_INTENSITY = 1.05;

export function applyWeaponEnvironment(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std && std.isMeshStandardMaterial) {
        if (std.envMap) {
          std.envMap = null;
        }
        const customIntensity = std.userData?.customEnvIntensity;
        std.envMapIntensity =
          typeof customIntensity === 'number' ? customIntensity : ENV_INTENSITY;
        std.needsUpdate = true;
      }
    }
  });
}
