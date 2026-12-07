# OPERATION ZERO — Mobile-First Marketplace, Gunsmith & Locker Redesign

## 1. Summary of Mobile UI Issues Found
Before this redesign, mobile screens (`< 1024px` width or `<= 560px` height) inherited desktop-oriented split panels, compressed left rails, oversized multi-row headers, and desktop-calibrated 3D camera offsets. On portrait phones (`360×800` to `430×932`), headers and multi-row category grids crowded the viewport, text truncated aggressively, inspection buttons overlapped 3D models, and tall operators or long sniper rifles could clip at the top or bottom of the preview stage.

## 2. Architecture of the New Mobile-First Layout
Mobile-first views are isolated in dedicated modules under `src/ui/mobile/` and gated strictly on `isMobileViewport` inside `src/ui/MainMenu.tsx`:
- `src/ui/mobile/MobileBottomNav.tsx` — Fixed 5-tab mobile bottom navigation (`Lobby`, `Market`, `Armory`, `Gunsmith`, `Locker`) with `>= 44px` tap targets, active gold bar, landscape compact mode, and `env(safe-area-inset-bottom)` padding.
- `src/ui/mobile/MobileShowcase3D.tsx` — Reusable mobile 3D showcase wrapper around the existing single shared `WeaponPreview3D` renderer.
- `src/ui/mobile/mobileCameraFraming.ts` — Pure bounding-box FOV camera fitter, responsive showcase height calculator, touch gesture classifier, search filter, and 7-operator dossier metadata.
- `src/ui/mobile/MobileMarketplace.tsx` — Mobile-first Marketplace covering `All Items`, `Operator Suits`, `Ultra (92)`, `Gun Skins`, `Crates`, `Offers`, `Emblems`, `Exchange`, and `Redeem`.
- `src/ui/mobile/MobileGunsmith.tsx` — Mobile-first Gunsmith (`workshop`) with searchable 92-weapon picker bottom sheet, quick `S1–S4` slot pills, large 3D weapon showcase, and tabbed lower deck (`Stats`, `Factory`, `Ultra Finishes`, `Optics`, `Rig & Parts`, `Slot & Actions`).
- `src/ui/mobile/MobileLocker.tsx` — Mobile-first Locker with horizontally scrollable categories, full-width 3D operator/weapon showcase, expandable dossier, preview-only 2-column grid, and sticky Equip/Unlock CTA.

> **Armory Preservation Note**: Per explicit user instruction, the **Armory** was restored to its **exact original implementation** on both desktop and mobile (see `docs/ui/ARMORY_RESTORATION_CHECKPOINT.md`).

## 3. Desktop Preservation Verification
All desktop (`1440×900`) JSX branches, angled golden-yellow left navigation rail, desktop split-screen panels, and desktop 3D camera settings remain completely untouched (`!isMobileViewport`). Live browser verification at `1440×900` confirmed Desktop Marketplace and Desktop Armory render identically with zero mobile nav elements visible.

## 4. Global Mobile Navigation Redesign
- Top header stays compact (`44px` portrait, `36px` landscape), with the dev-only Animation Lab button hidden below `lg` (`>= 1024px`) so phones never crowd the header.
- Bottom navigation bar provides 5 direct thumb-zone destinations (`Lobby`, `Market`, `Armory`, `Gunsmith`, `Locker`), replacing the compressed desktop left rail on mobile Marketplace, Gunsmith, and Locker (in both portrait and landscape).
- Legacy `mobile-bottom-dock` test IDs remain preserved in an `sr-only` container for compatibility.

## 5. Reusable Mobile 3D Showcase Architecture
`MobileShowcase3D` wraps `WeaponPreview3D` with `mobileShowcase={true}` and `hideControls={true}`, sharing the application's single `THREE.WebGLRenderer` (zero duplicate WebGL contexts).
- Uses real `THREE.Box3().setFromObject(...)` measurements passed through `computeBoundingBoxCameraFit` to calculate camera distance against both vertical and horizontal FOV.
- Guarantees head-to-boots framing across all 7 operators (with `padding = 1.26` clearance for tall helmet crests and boots) and proportional framing across all 92 weapons.
- Compact top-right cluster (`Zoom +`, `Zoom -`, `Reset`, `Inspect`) and bottom single-row quick strip expand on demand into grouped tabs (`Camera`, `Pose/Anim`, `Gear/Hands`), with `stopPropagation` isolating button taps from canvas orbit gestures.

## 6. Marketplace Mobile Redesign
- Real-time search bar + horizontally scrollable single-line tabs (`All Items`, `Operator Suits`, `Ultra (92)`, `Gun Skins`, `Crates`, `Offers`, `Emblems`, `Exchange`, `Redeem`).
- **Operator Suits**: Full-width 3D character showcase, expandable operator dossier, 2-column grid for all 7 operators, strict preview-only selection (tapping a card previews without auto-equipping), and sticky bottom `EQUIP NOW` / `BUY` / `✓ EQUIPPED` CTA.
- **92-Weapon Ultra & Skin Catalog**: Windowed pagination (`24` initial cards + `Load More`) to keep mobile scroll smooth.
- **Landscape (`844×390`)**: 2-column layout placing the full-height 3D showcase on the left (`48%`) and search/tabs/catalog/CTA on the right (`52%`).

## 7. Gunsmith Mobile Redesign
- Compact weapon selector bar (`GUNSMITH · Category`, active weapon name, `Change` bottom-sheet picker across all 92 weapons) + quick `S1–S4` loadout slot pills.
- Large 3D weapon showcase with `3/4`, `Side`, `Optic`, `Muzzle`, `ADS`, `Orbit`, `Inspect`, `Reload`, `Fire`, and `Hands` inspection controls.
- Single-section lower deck (`Stats`, `Factory`, `Ultra Finishes`, `Optics`, `Rig & Parts`, `Slot & Actions`) preventing vertical wall-of-controls overload.

## 8. Locker Mobile Redesign
- Horizontally scrollable categories (`Operator Chassis`, `Weapon Finishes`, `Emblems`, `Banners`).
- Full-width 3D showcase for operators and weapon finishes (and crisp emblem/banner showcase cards for flat cosmetics), expandable details, preview-only 2-column grid, and sticky Equip/Unlock bottom CTA.

## 9. Touch Gesture Handling & Camera Inspection Controls
- Single-finger drag on the 3D showcase orbits smoothly; two-finger pinch zooms; overlay buttons stop pointer/touch propagation so pressing buttons never jerks the camera.
- Pure `classifyTouchGesture` helper separates taps (`<= 10px`), pinch (`2+` pointers), horizontal orbit, and vertical scroll cleanly.

## 10. Responsive Viewport Testing
Verified via unit tests (`npx --yes tsx --test src/ui/mobile/__tests__/mobileCameraFraming.test.ts` — 7/7 passing) and live headless Chromium Playwright sessions across:
- `360×800` (compact portrait phone — `scrollWidth === innerWidth`)
- `390×844` (standard iPhone portrait — Marketplace, Gunsmith, Locker, and restored Armory)
- `430×932` (large portrait phone — `scrollWidth === innerWidth`)
- `844×390` (mobile landscape — full-height left 3D showcase + right controls, zero header crowding)
- `1440×900` (desktop regression — original Marketplace and Armory verified untouched)
- Zero console errors across all verified views.

## 11. Performance & Low-End Mobile Optimization
- Single shared `THREE.WebGLRenderer` reused across all 3D showcases (no extra WebGL context creation).
- Windowed catalog rendering (`24` items + Load More) avoids rendering 100+ DOM cards at once.
- Existing adaptive graphics and software-WebGL handling remain untouched.

## 12. Accessibility & Ergonomics
- Primary navigation and action buttons enforce `>= 44px` tap targets in portrait.
- Native semantic elements (`<nav>`, `<button>`, `<input type="search">`) with explicit `aria-label`, `role="tablist"`, `aria-selected`, `aria-expanded`, and `aria-current="page"`.
- Respects existing reduced-motion settings and safe-area insets.

## 13. Modified & Created Files
- Created `src/ui/mobile/mobileCameraFraming.ts`
- Created `src/ui/mobile/__tests__/mobileCameraFraming.test.ts`
- Created `src/ui/mobile/MobileBottomNav.tsx`
- Created `src/ui/mobile/MobileShowcase3D.tsx`
- Created `src/ui/mobile/MobileMarketplace.tsx`
- Created `src/ui/mobile/MobileGunsmith.tsx`
- Created `src/ui/mobile/MobileLocker.tsx`
- Updated `src/ui/WeaponPreview3D.tsx` (optional `mobileShowcase`, controlled preset/hands, zoom/reset props; desktop path unchanged)
- Updated `src/ui/MainMenu.tsx` (gated mobile Marketplace, Gunsmith, Locker, and `MobileBottomNav` strictly on `isMobileViewport`; restored original Armory on both PC and mobile)
- Created `docs/ui/MOBILE_FIRST_MARKETPLACE_GUNSMITH_LOCKER_REDESIGN.md`
- Created `docs/ui/ARMORY_RESTORATION_CHECKPOINT.md`

## 14. Remaining Limitations (Honest Report)
- Live Playwright testing runs on headless Chromium with SwiftShader CPU WebGL, so physical multi-touch pinch gestures on real iOS/Android hardware were verified through pointer-event logic and unit tests rather than a physical touch digitizer.
- Restored original Armory on narrow portrait (`390×844`) keeps its exact original 3-column layout by explicit user requirement, which is tight horizontally on portrait phones and best viewed in mobile landscape or desktop.

## 15. Future Mobile UI Improvements
- Optional bottom-sheet filter for Marketplace rarity/weapon-class filtering.
- Haptic micro-feedback (`navigator.vibrate`) on mobile Equip / Purchase confirmation where supported.
