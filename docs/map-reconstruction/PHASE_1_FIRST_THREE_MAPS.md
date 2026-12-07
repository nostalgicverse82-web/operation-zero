# OPERATION ZERO — ENVIRONMENTAL ASCENSION
## Phase 1 Checkpoint Documentation: First Three Maps Reconstruction

> **Scope Statement:** This milestone covers complete 3D visual reconstruction and enhancement of **ONLY** the first three playable maps (`neon_foundry`, `dustline_outpost`, `skyport_terminal`).
>
> **NEO-CYBERIA 1999 (`cyberia_1999`):** **`RESERVED FOR TWO-SESSION RECONSTRUCTION — NOT MODIFIED`**
> Zero edits were made to `shared/cyberia1999CityData.ts`, `src/world/CyberiaCityRenderer.ts`, or `CYBERIA_1999_MAP` dimensions, geometry, lighting, colliders, or spawns.

---

## 1. Existing Map Inventory & Pre-Reconstruction Audit

| Map ID | Display Name | Playable Footprint | Colliders | Spawns | Pre-Upgrade Visual State | Post-Upgrade State |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `neon_foundry` | **NEON FOUNDRY** | `120m × 120m` | `54` (preserved 1:1) | `10` (4A / 4O / 2FFA) | Existing `NeonFoundryRemaster.ts` (trusses, static crane, reactor core, bunkers, silos) | **Elevated Industrial Megafacility**: active molten smelting furnace bays, 4 rotating exhaust turbines, oscillating overhead crane trolley, vertical pipe risers & red valve handwheels, caged wall ladders, articulated robotic gantry arms, floor oil/wear decals, rising thermal embers, industrial ambience audio |
| `dustline_outpost` | **DUSTLINE OUTPOST** | `120m × 120m` | `30` (preserved 1:1) | `10` (4A / 4O / 2FFA) | Generic dark-brown indoor `ArenaBuilder` boxes + 5 cyan indoor roof girders + floating neon torus ring | **Complete Sunlit Desert Military Reconstruction** (`DustlineOutpostRemaster.ts`): open sunlit desert sky dome, `±280m` extended desert terrain with dunes & sandstone mesas, weathered concrete fortifications, 4 corner watchtowers & barbed-wire crests, central watchtower with animated rotating radar dish, sandbag breastworks & camo sunshades, corrugated military ISO containers, timber/steel sniper ridge cribbing, 4 multi-part military utility vehicles parked outside combat lanes, diesel generators with cables, wind-blown desert dust, arid wind ambience |
| `skyport_terminal` | **SKYPORT TERMINAL** | `120m × 120m` | `29` (preserved 1:1) | `10` (4A / 4O / 2FFA) | Generic dark-blue indoor `ArenaBuilder` boxes + 5 flat roof girders + floating torus ring | **Complete High-Altitude Orbital Transport Hub Reconstruction** (`SkyportTerminalRemaster.ts`): stratosphere orbital sky dome & cloud deck, sweeping vaulted brushed-titanium roof arches & skylights, panoramic curtain-wall glazing, 2 exterior docked multi-part orbital shuttles, animated exterior orbital transit pod, architectural terrazzo concourse floor & anti-slip walkways, illuminated orbital departure flight boards & gate wayfinding signage, glass balustrades, cantilevered departure gate canopies, X-ray baggage scanner portals, holographic check-in kiosks, airy terminal ambience |
| `cyberia_1999` | **NEO-CYBERIA 1999** | `1200m × 1200m` | `418` (unchanged) | Unchanged | Existing megacity renderer | **`RESERVED FOR TWO-SESSION RECONSTRUCTION — NOT MODIFIED`** |

---

## 2. Character-to-Environment Scale Audit

All geometry, props, railings, canopies, doorways, and vehicles across the three reconstructed maps are anchored strictly to OPERATION ZERO's canonical operator scale:

- **Operator Standing Height:** `1.80m` (`eyeHeight = 1.60m`, collider width `0.84m`)
- **Waist-High Tactical Cover & Parapets:** `1.20m–1.35m` (preserved 1:1 on Foundry barriers, Dustline sandbag bunkers & watchtower parapets, and Skyport check-in kiosks & gate windscreens)
- **Safety Railings & Glass Balustrades:** `1.05m` (`catwalk_west/east`, `ridge_east_rail_outer`, `gate_west/east_rail_outer`, central boarding bridge)
- **Slide-Under Tactical Clearances:** `1.30m` exact headroom preserved on `slide_duct_west/east` (Foundry), `cargo_w_bridge` (Dustline), and `scanner_arch_w/e` (Skyport)
- **Overhead Canopies & Arch Clearances:** `3.8m–4.2m` beneath Dustline bunker/ridge sunshades and Skyport departure gate canopies; `11.15m–16.4m` for main hall bridge crane & vaulted roof arches
- **Military Utility Vehicles (Dustline Outpost):** `5.10m` length × `2.28m` width × `2.05m` height — grounded at `y = 0` with contact shadows and positioned cleanly in outer motor-pool corners (`|x|=51.5, |z|=49.5`, `>25m` clear of spawns and combat lanes)

---

## 3. Shared Rendering, Animation, Audio & Performance Architecture

- **`src/world/MapEnvironmentTextures.ts`**: Seeded procedural PBR `CanvasTexture` pipeline (`SRGBColorSpace` for albedo maps, `NoColorSpace` for bump maps, anisotropy capped by `AdaptiveGraphicsManager`, full GPU disposal tracking), atmospheric sky domes, and shared `InstancedMesh` batch builder.
- **Controlled Environmental Motion (`src/App.tsx`)**: Zero-allocation frame loop supporting `oscillate_x` (Foundry bridge crane trolley), `spin_z` (Foundry exhaust turbines), `radar_sweep` (Dustline watchtower radar dish), `spin_y` (Skyport concourse chandelier), `shuttle_patrol` (Skyport exterior orbital transit pod), `rising_embers` (Foundry smelting embers), and `desert_dust` (Dustline wind dust).
- **Per-Map Atmospheric Lighting Calibration**:
  - *Neon Foundry*: Balanced industrial cool-slate overhead daylight vs. warm amber smelting furnace & core contrast.
  - *Dustline Outpost*: Warm golden-hour desert sun (`#fff0cc`, angled `(-42, 52, 30)`), bright desert sky fill, low-density warm horizon dust haze (`fogDensity: 0.0046`).
  - *Skyport Terminal*: Crisp high-altitude orbital daylight (`#f8fafc`), bright hemisphere skylight (`#e0f2fe`), clean cool cyan architectural accent lighting.
- **Environmental Audio (`src/core/AudioManager.ts`)**: Added canonical footstep surface mapping for `dustline_outpost` (`dirt`/`concrete`/`metal`) and `skyport_terminal` (`metal`/`concrete`), plus subtle Web Audio map ambience (`startMapAmbience` / `stopMapAmbience`) mixed at `ambientVolume * 0.055` so footsteps, gunfire, and combat callouts always remain dominant.
- **Mobile & Software-WebGL Optimisation**:
  - Static architecture batched via `THREE.InstancedMesh` to keep draw calls low on 4 GB Android devices.
  - Distant prop/particle counts scale down cleanly on `low` profile and software WebGL (`isSoftwareGl`).
  - Every geometry, material, and procedural texture created by all three remasters is registered in `disposables` and disposed cleanly on map switch.

---

## 4. Collision, Spawn & Game-Mode Compatibility

- All `StaticBoxCollider` coordinates, bounds, ramp axes (`x+`, `x-`, `z+`, `z-`), and slide clearances in `shared/mapData.ts` remain **100% identical** for `neon_foundry`, `dustline_outpost`, `skyport_terminal`, and `cyberia_1999`.
- All 10 spawn positions and yaw angles per map, `TRAINING_TARGETS`, server hit validation, bot pathing, Armory, Marketplace, Loadouts, and all 92 weapons / 7 operators remain completely unaffected.

---

## 5. Verification Summary

- **Automated Unit Tests:** `src/world/__tests__/environmentalAscensionMaps.test.ts` verifies 1:1 collider/spawn preservation, `1.3m` slide clearances, operator scale standards, `cyberia_1999` untouched integrity, headless 3D build + disposal for all 3 maps, and footstep surface mapping.
- **Build & Static Lint Verification:** Verified via `compile_applet` (Vite production build) and `lint_applet` (TypeScript + ESLint).
- **Live Browser Gameplay Inspection:** Verified via headless Chromium (`playwright-cli`) at `1440×900` across live gameplay sessions on `neon_foundry`, `dustline_outpost`, and `skyport_terminal`, checking framing, visibility, material contrast, absence of floating props/Z-fighting, and zero runtime console errors.
- **Note on Toolchain:** All 3D geometry and PBR textures were authored directly in Three.js procedural TypeScript/Canvas pipelines available in this runtime environment (no external Blender CLI or unhosted external asset URLs were used or claimed).
