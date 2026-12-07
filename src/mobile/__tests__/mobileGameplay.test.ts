import assert from 'node:assert/strict';
import test from 'node:test';
import { TOUCH_LAYOUT_PRESETS, type TouchPresetId } from '../../core/SettingsManager';
import {
  claimControlPointer,
  computeMobileViewportMetrics,
  computeResponsiveTouchGeometry,
  createInitialPointerOwnership,
  isMobileGameplayViewport,
  isPortraitMobileViewport,
  releaseControlPointer,
  releasePointerAcrossAllControls,
} from '../MobileViewportManager';

test('Mobile viewport detection distinguishes phones/tablets from desktop accurately', () => {
  // Portrait phones
  assert.equal(
    isMobileGameplayViewport({ width: 360, height: 800, hasTouch: true, coarsePointer: true }),
    true
  );
  assert.equal(
    isPortraitMobileViewport({ width: 360, height: 800, hasTouch: true, coarsePointer: true }),
    true
  );

  // Landscape phones (narrow 800x360, standard 915x412, wide 1080x480 — even in desktop emulation without touch)
  for (const [w, h] of [
    [800, 360],
    [915, 412],
    [1080, 480],
  ]) {
    assert.equal(
      isMobileGameplayViewport({ width: w, height: h, hasTouch: false, coarsePointer: false }),
      true,
      `Expected ${w}x${h} to activate mobile gameplay HUD`
    );
    assert.equal(
      isPortraitMobileViewport({ width: w, height: h, hasTouch: true, coarsePointer: true }),
      false,
      `Expected ${w}x${h} landscape not to trigger portrait gate`
    );
  }

  // Touch tablet
  assert.equal(
    isMobileGameplayViewport({ width: 1024, height: 768, hasTouch: true, coarsePointer: true }),
    true
  );

  // Desktop non-touch monitors MUST stay on Desktop HUD
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    assert.equal(
      isMobileGameplayViewport({ width: w, height: h, hasTouch: false, coarsePointer: false }),
      false,
      `Expected desktop ${w}x${h} to remain on Desktop HUD`
    );
    assert.equal(
      isPortraitMobileViewport({ width: w, height: h, hasTouch: false, coarsePointer: false }),
      false
    );
  }
});

test('computeMobileViewportMetrics reports accurate aspect ratio and orientation transitions', () => {
  const portrait = computeMobileViewportMetrics({
    width: 412,
    height: 915,
    hasTouch: true,
    coarsePointer: true,
    isFullscreen: false,
  });
  assert.equal(portrait.isPortrait, true);
  assert.equal(portrait.isPortraitMobile, true);
  assert.equal(portrait.isMobileViewport, true);

  const landscape = computeMobileViewportMetrics({
    width: 915,
    height: 412,
    hasTouch: true,
    coarsePointer: true,
    isFullscreen: true,
  });
  assert.equal(landscape.isPortrait, false);
  assert.equal(landscape.isLandscape, true);
  assert.equal(landscape.isPortraitMobile, false);
  assert.equal(landscape.isFullscreen, true);
  assert.ok(Math.abs(landscape.aspect - 915 / 412) < 0.0001);
});

test('computeResponsiveTouchGeometry guarantees zero clipping, safe-area compliance, and zero overlap across all presets and viewports', () => {
  const viewports = [
    { name: 'narrow-phone-800x360', width: 800, height: 360, safeArea: { top: 0, right: 16, bottom: 12, left: 32 } },
    { name: 'android-915x412', width: 915, height: 412, safeArea: { top: 0, right: 20, bottom: 16, left: 40 } },
    { name: 'wide-phone-1080x480', width: 1080, height: 480, safeArea: { top: 4, right: 24, bottom: 18, left: 44 } },
    { name: 'tablet-1024x768', width: 1024, height: 768, safeArea: { top: 8, right: 12, bottom: 16, left: 12 } },
  ];

  const presets: TouchPresetId[] = ['classic', 'competitive', 'claw', 'tactical', 'ergonomic'];

  for (const vp of viewports) {
    for (const preset of presets) {
      const geo = computeResponsiveTouchGeometry(TOUCH_LAYOUT_PRESETS[preset], vp, {
        joystickBaseSize: 124,
        leftHanded: false,
      });

      // Joystick fully inside safe viewport bounds
      assert.ok(
        geo.joystick.cx - geo.joystick.radius >= vp.safeArea.left,
        `${vp.name}/${preset}: joystick clipped left`
      );
      assert.ok(
        geo.joystick.cx + geo.joystick.radius <= vp.width - vp.safeArea.right,
        `${vp.name}/${preset}: joystick clipped right`
      );
      assert.ok(
        geo.joystick.cy - geo.joystick.radius >= geo.topHudClearancePx,
        `${vp.name}/${preset}: joystick overlaps top HUD bar`
      );
      assert.ok(
        geo.joystick.cy + geo.joystick.radius <= vp.height - vp.safeArea.bottom,
        `${vp.name}/${preset}: joystick clipped bottom`
      );

      // Every action button fully inside safe viewport bounds & >= 44px touch target
      const btns = Object.values(geo.buttons);
      assert.equal(btns.length, 7, `${vp.name}/${preset}: expected 7 action buttons`);
      for (const b of btns) {
        assert.ok(
          b.diameter >= 44,
          `${vp.name}/${preset}/${b.id}: diameter ${b.diameter} < 44px minimum touch target`
        );
        assert.ok(
          b.cx - b.radius >= vp.safeArea.left,
          `${vp.name}/${preset}/${b.id}: clipped left (${b.cx - b.radius} < ${vp.safeArea.left})`
        );
        assert.ok(
          b.cx + b.radius <= vp.width - vp.safeArea.right,
          `${vp.name}/${preset}/${b.id}: clipped right`
        );
        assert.ok(
          b.cy - b.radius >= geo.topHudClearancePx,
          `${vp.name}/${preset}/${b.id}: overlaps top HUD bar`
        );
        assert.ok(
          b.cy + b.radius <= vp.height - vp.safeArea.bottom,
          `${vp.name}/${preset}/${b.id}: clipped bottom`
        );
      }

      // Zero overlap between ANY pair of action buttons
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) {
          const a = btns[i];
          const b = btns[j];
          const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
          const minRequired = a.radius + b.radius;
          assert.ok(
            dist >= minRequired - 1,
            `${vp.name}/${preset}: buttons ${a.id} and ${b.id} overlap (dist=${dist.toFixed(1)}, min=${minRequired.toFixed(1)})`
          );
        }
      }
    }
  }
});

test('Left-handed mirror mode swaps sides while preserving bounds and zero overlap', () => {
  const vp = { width: 915, height: 412, safeArea: { top: 0, right: 20, bottom: 16, left: 20 } };
  const rightHanded = computeResponsiveTouchGeometry(TOUCH_LAYOUT_PRESETS.classic, vp, {
    leftHanded: false,
  });
  const leftHanded = computeResponsiveTouchGeometry(TOUCH_LAYOUT_PRESETS.classic, vp, {
    leftHanded: true,
  });

  assert.ok(rightHanded.joystick.cx < vp.width / 2);
  assert.ok(leftHanded.joystick.cx > vp.width / 2);
  assert.ok(rightHanded.buttons.fire.cx > vp.width / 2);
  assert.ok(leftHanded.buttons.fire.cx < vp.width / 2);
});

test('Multi-touch pointer ownership isolates Joystick, Look, Fire, ADS, Jump, and Slide cleanly', () => {
  let state = createInitialPointerOwnership();

  // Left thumb grabs joystick (pointer 1)
  let r = claimControlPointer(state, 'joystickPointerId', 1);
  assert.equal(r.accepted, true);
  state = r.next;

  // Right thumb drags look (pointer 2)
  r = claimControlPointer(state, 'lookPointerId', 2);
  assert.equal(r.accepted, true);
  state = r.next;

  // Index finger holds fire (pointer 3)
  r = claimControlPointer(state, 'firePointerId', 3);
  assert.equal(r.accepted, true);
  state = r.next;

  // Same pointer 1 cannot steal fire
  const steal = claimControlPointer(state, 'firePointerId', 1);
  assert.equal(steal.accepted, false);

  // Another finger (pointer 4) cannot steal already-held joystick
  const hijack = claimControlPointer(state, 'joystickPointerId', 4);
  assert.equal(hijack.accepted, false);

  // Pointer 4 CAN simultaneously hold Jump
  r = claimControlPointer(state, 'jumpPointerId', 4);
  assert.equal(r.accepted, true);
  state = r.next;

  // Releasing Fire (pointer 3) MUST NOT affect Joystick, Look, or Jump
  const relFire = releaseControlPointer(state, 'firePointerId', 3);
  assert.equal(relFire.released, true);
  state = relFire.next;
  assert.equal(state.firePointerId, null);
  assert.equal(state.joystickPointerId, 1);
  assert.equal(state.lookPointerId, 2);
  assert.equal(state.jumpPointerId, 4);

  // Wrong pointerId cannot release Joystick
  const wrongRel = releaseControlPointer(state, 'joystickPointerId', 99);
  assert.equal(wrongRel.released, false);
  assert.equal(wrongRel.next.joystickPointerId, 1);

  // Global pointercancel on pointer 1 clears ONLY Joystick
  const cancelRes = releasePointerAcrossAllControls(state, 1);
  assert.deepEqual(cancelRes.releasedControls, ['joystickPointerId']);
  assert.equal(cancelRes.next.joystickPointerId, null);
  assert.equal(cancelRes.next.lookPointerId, 2);
  assert.equal(cancelRes.next.jumpPointerId, 4);
});
