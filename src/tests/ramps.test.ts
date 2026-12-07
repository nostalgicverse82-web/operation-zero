import assert from 'node:assert/strict';
import test from 'node:test';

async function load() {
  const { MAP_LIST } = await import('../../shared/mapData');
  const { createInitialKinematicState, stepPlayerMovement } = await import('../../shared/physics');
  return { MAP_LIST, createInitialKinematicState, stepPlayerMovement };
}

const input = (i: number, yaw: number, forward = 1, right = 0) => ({
  seq: i, dt: 1 / 60, forward, right, jump: false, sprint: false, crouch: false, slide: false, ads: false, yaw, pitch: 0,
});

test('Ramps: every ramp in every map can be climbed on foot without jumping', async () => {
  const { MAP_LIST, createInitialKinematicState, stepPlayerMovement } = await load();
  let checked = 0;
  for (const map of MAP_LIST) {
    for (const c of map.colliders.filter((k) => k.isRamp)) {
      const cx = (c.minX + c.maxX) / 2;
      const cz = (c.minZ + c.maxZ) / 2;
      let sx = cx;
      let sz = cz;
      if (c.rampAxis === 'z+') sz = c.minZ - 3;
      if (c.rampAxis === 'z-') sz = c.maxZ + 3;
      if (c.rampAxis === 'x+') sx = c.minX - 3;
      if (c.rampAxis === 'x-') sx = c.maxX + 3;
      let best = 0;
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const st = createInitialKinematicState({ x: sx, y: c.minY || 0, z: sz, yaw });
        let maxY = 0;
        for (let i = 0; i < 400; i++) {
          stepPlayerMovement(st, input(i, yaw), map);
          maxY = Math.max(maxY, st.position.y);
        }
        best = Math.max(best, maxY);
      }
      assert.ok(best >= c.maxY - 0.05, `${map.id}/${c.id}: reached ${best.toFixed(2)} of ${c.maxY}`);
      checked++;
    }
  }
  assert.ok(checked >= 20);
});

test('Ramps: the high side of a ramp is still a solid wall from ground level', async () => {
  const { MAP_LIST, createInitialKinematicState, stepPlayerMovement } = await load();
  const map = MAP_LIST.find((m) => m.id === 'neon_foundry')!;
  const c = map.colliders.find((k) => k.id === 'core_ramp_north')!; // axis z+, high end at maxZ
  // Stand just beside the ramp (outside minX) at the HIGH end and walk sideways into it.
  const st = createInitialKinematicState({ x: c.minX - 2, y: 0, z: c.maxZ - 0.5, yaw: 0 });
  // Find a yaw whose forward moves toward +x.
  let yawToX = 0;
  let bestDx = -Infinity;
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const probe = createInitialKinematicState({ x: 0, y: 0, z: 0, yaw });
    for (let i = 0; i < 30; i++) stepPlayerMovement(probe, input(i, yaw), map);
    if (probe.position.x > bestDx) { bestDx = probe.position.x; yawToX = yaw; }
  }
  let maxY = 0;
  for (let i = 0; i < 300; i++) {
    stepPlayerMovement(st, input(i, yawToX), map);
    maxY = Math.max(maxY, st.position.y);
  }
  assert.ok(maxY < 0.3, `must not be lifted onto the ramp from its tall side (maxY=${maxY.toFixed(2)})`);
  assert.ok(st.position.x < c.minX + 0.1, 'must not pass through the tall side wall');
});
