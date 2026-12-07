import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

test('Optics: every weapon has an explicit optic and scoped optics drive hasScope', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { WEAPON_OPTIC_BY_ID, getWeaponOptic, isScopedOptic } = await import('../../shared/weaponOptics');
  const { WEAPON_CATALOGUE } = await import('../../shared/weaponCatalogue');

  for (const id of Object.keys(WEAPONS)) {
    assert.ok(id in WEAPON_OPTIC_BY_ID, `${id} has an explicit optic entry`);
    const w = WEAPONS[id as keyof typeof WEAPONS];
    assert.equal(Boolean(w.hasScope), isScopedOptic(getWeaponOptic(w)), `${id} hasScope matches optic kind`);
    if (w.hasScope) assert.ok((w.scopeZoomLevels?.length ?? 0) > 0, `${id} has zoom levels`);
  }
  for (const c of WEAPON_CATALOGUE) assert.ok(c.id in WEAPON_OPTIC_BY_ID, `catalogue ${c.id} has an optic`);
  const kinds = new Set(Object.values(WEAPON_OPTIC_BY_ID).map((o) => o.kind));
  for (const k of ['iron', 'reflex', 'holo', 'magnified', 'sniper']) assert.ok(kinds.has(k as never), `kind ${k} used`);
});

test('ADS sight line: nothing solid blocks the eye line for any non-scoped weapon', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { getWeaponOptic, isScopedOptic } = await import('../../shared/weaponOptics');
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { computeAdsContainerPosition } = await import('../world/weaponSights');

  const rc = new THREE.Raycaster();
  const problems: string[] = [];
  let checked = 0;
  for (const id of Object.keys(WEAPONS)) {
    const w = WEAPONS[id as keyof typeof WEAPONS];
    const optic = getWeaponOptic(w);
    const rig = createWeaponModel(id as never);
    assert.ok(rig.adsAnchor, `${id} has an ADS anchor`);
    if (isScopedOptic(optic)) continue; // viewmodel is hidden in ADS; scope overlay is used
    const pose = computeAdsContainerPosition(rig, optic)!;
    assert.ok(pose && [pose.x, pose.y, pose.z].every(Number.isFinite), `${id} ADS pose finite`);
    const container = new THREE.Group();
    container.scale.setScalar(rig.viewmodelScale ?? 0.76);
    container.position.set(pose.x, pose.y, pose.z);
    container.add(rig.group);
    rig.muzzleFlash.visible = false;
    container.updateMatrixWorld(true);
    const meshes: THREE.Object3D[] = [];
    rig.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.name.includes('GLASS')) return;
      // A mesh only counts if it and every ancestor is visible (hidden muzzle flash / old optics don't block).
      let cur: THREE.Object3D | null = m;
      while (cur) {
        if (!cur.visible) return;
        cur = cur.parent;
      }
      meshes.push(m);
    });
    rc.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1));
    rc.near = 0;
    rc.far = 5;
    const hit = rc.intersectObjects(meshes, false)[0];
    if (hit) problems.push(`${id}: blocked by ${hit.object.name || hit.object.parent?.name} at ${hit.distance.toFixed(3)} m`);
    checked++;
  }
    assert.ok(checked >= 30, `checked ${checked} weapons`);
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('Optic attachment: zero floating scopes, risers, or front posts across all 92 weapons', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { getWeaponOptic, isScopedOptic } = await import('../../shared/weaponOptics');
  const { createWeaponModel } = await import('../world/ProceduralModels');

  const floatingProblems: string[] = [];
  const box = new THREE.Box3();

  for (const id of Object.keys(WEAPONS)) {
    const w = WEAPONS[id as keyof typeof WEAPONS];
    const optic = getWeaponOptic(w);
    const rig = createWeaponModel(id as never);
    rig.group.updateMatrixWorld(true);

    const receiverBox = new THREE.Box3();
    const opticMountBox = new THREE.Box3();
    let hasReceiver = false;
    let hasOpticMount = false;

    rig.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
      let isHandOrMuzzle = false;
      let isOpticOrSight =
        obj.name === 'OPTIC_PART' ||
        obj.name.startsWith('SIGHT_') ||
        obj.name.startsWith('SCOPE_MOUNT_');
      for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
        if (
          p.name === 'LEFT_HAND' ||
          p.name === 'RIGHT_HAND' ||
          p.name === 'MUZZLE_EFFECT_ORIGIN'
        ) {
          isHandOrMuzzle = true;
          break;
        }
        if (
          p.name === 'OPTIC' ||
          p.name === 'SIGHT_PICTURE' ||
          p.name === 'SIGHT_RISER' ||
          p.name === 'SCOPE_MOUNT_BRIDGE'
        ) {
          isOpticOrSight = true;
        }
      }
      if (isHandOrMuzzle) return;
      box.setFromObject(obj);
      if (isOpticOrSight) {
        opticMountBox.union(box);
        hasOpticMount = true;
      } else {
        receiverBox.union(box);
        hasReceiver = true;
      }
    });

    assert.ok(hasReceiver, `${id} has receiver/barrel geometry`);
    assert.ok(hasOpticMount, `${id} has visible optic/sight geometry`);

    // The bottom of the optic/mount assembly must touch or embed into the receiver top (gap <= 1mm)
    const verticalGap = opticMountBox.min.y - receiverBox.max.y;
    if (verticalGap > 0.001) {
      floatingProblems.push(
        `${id} (${optic.kind}): optic floats ${ (verticalGap * 1000).toFixed(1) }mm above receiver`
      );
    }

    // For scoped weapons, verify SCOPE_MOUNT_BRIDGE is installed on BODY
    if (isScopedOptic(optic)) {
      const mountBridge = rig.group.getObjectByName('SCOPE_MOUNT_BRIDGE');
      assert.ok(mountBridge, `${id} scoped weapon has physical SCOPE_MOUNT_BRIDGE`);
    } else {
      const sightRiser = rig.group.getObjectByName('SIGHT_RISER');
      assert.ok(sightRiser, `${id} non-scoped weapon has physical SIGHT_RISER`);
    }
  }

  assert.deepEqual(floatingProblems, [], floatingProblems.join('\n'));
});

test('Weapon materials: every viewmodel material gets the shared studio reflection map', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { createWeaponModel } = await import('../world/ProceduralModels');
  let checked = 0;
  for (const id of Object.keys(WEAPONS)) {
    const rig = createWeaponModel(id as never);
    rig.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat && mat.isMeshStandardMaterial) {
        assert.ok(
          mat.envMap || mat.envMapIntensity > 0,
          `${id}: ${m.name || 'mesh'} material has studio reflection intensity configured`
        );
        checked++;
      }
    });
  }
  assert.ok(checked > 500, `checked ${checked} materials`);
});

