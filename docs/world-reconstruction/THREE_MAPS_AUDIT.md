# OPERATION: WORLD REBORN — Complete Technical & Visual Audit (First 3 Maps)

**Target Maps**:
1. `neon_foundry` — **NEON FOUNDRY** (`120m × 120m`, 54 colliders, 10 spawns)
2. `dustline_outpost` — **DUSTLINE OUTPOST** (`120m × 120m`, 30 colliders, 10 spawns)
3. `skyport_terminal` — **SKYPORT TERMINAL** (`120m × 120m`, 29 colliders, 10 spawns)

**Explicitly Excluded (Untouched)**:
- `cyberia_1999` (`NEO-CYBERIA 1999`, `1200m × 1200m`) and `src/world/CyberiaCityRenderer.ts`
- All weapons, weapon finishes, Armory, Gunsmith, Locker, Operators, inventory/economy, auth/Firebase, matchmaking, player movement, and 1P camera.

**Recoverable Baseline Checkpoint**:
- Pre-reconstruction copies of `ArenaBuilder.ts`, `MapEnvironmentTextures.ts`, `NeonFoundryRemaster.ts`, `DustlineOutpostRemaster.ts`, `SkyportTerminalRemaster.ts`, `EnvironmentAssets.ts`, and `AudioManager.ts` saved to `/tmp/operation_zero_world_reborn_baseline/` (note: workspace has no `.git` repository).
- Live baseline screenshots captured via headless Chromium across all 3 maps (6 views total) prior to any edits.

**Tooling & Engineering Honesty Disclosure**:
- External offline DCC applications (Blender, Substance Painter/Designer, ZBrush, Megascans, glTF/GLB asset packs) are **not available** in this runtime environment.
- All reconstructed 3D architectural geometry, multi-part bevel/lathe/extrude/tube meshes, band-limited tileable PBR texture sets (sRGB albedo + Sobel/Gaussian tangent-space normal maps + calibrated roughness/metalness maps), lighting, and procedural Web Audio soundscapes are built directly in Three.js / HTML5 Canvas / Web Audio API for real-time execution on both desktop and mobile hardware.

---

## 1. Systemic Defects Found Across All 3 Maps (Code + Live Render Audit)

1. **Legacy Primitive Bleed-Through in `ArenaBuilder.ts`**:
   - `ArenaBuilder.ts` unconditionally emits generic primitive box meshes (`wallPanelsBatch`, `pillarShaftBatch`, `crateCoreBatch`, `hazardCoreBatch`, `core_monolith`, flat untextured ramp wedges, and translucent legacy floor strips) underneath all three remasters.
   - As a result, Dustline Outpost renders glowing sci-fi octagonal pillars with vertical neon strips inside a desert military compound; Skyport Terminal renders blocky navy boxes behind its titanium cladding; Neon Foundry renders primitive blocky crates and untextured flat gray ramp wedges.
2. **Untextured Flat Ramp Wedges**:
   - `ArenaBuilder.createRampWedgeGeometry` generates vertex positions with **no UV attribute at all**, forcing every ramp on all three maps to render as a flat, single-color geometric wedge with zero tread relief, non-slip ribs, or side stringer depth.
3. **Lack of True Tangent-Space Normal Maps & Calibrated Roughness Variation**:
   - Existing textures rely mostly on raw grayscale canvas bump maps without smooth height-to-normal Sobel filtering or paired roughness variation, causing metal, concrete, composite cladding, and sand to read with plastic/flat specular response.
4. **Raw Box Silhouettes & Sharp-Edged Overlays**:
   - Cover props, bunkers, kiosks, watchtower sections, security scanners, and crates are composed predominantly of raw `BoxGeometry` primitives without chamfered silhouettes, recessed frames, structural mullions, bolted baseplates, flanged pipes, or sculpted profiles.
5. **Ceiling / Horizon / Atmospheric Artifacts**:
   - Neon Foundry: pitch-black open void above trusses punctuated by harsh flat white unlit skylight rectangles (`MeshBasicMaterial`).
   - Dustline Outpost: hard-edged translucent cone triangles (`DUSTLINE_SUNBEAM_SHAFTS`) cutting visibly across the sky; low-poly 8-sided frustum mesas; flat razor-thin rigid canopy boards on plain poles; sharp rectangular brown concrete pads sitting awkwardly on sand.
   - Skyport Terminal: segmented kinked roof arch sticks; stark flat white/grey kiosk and spawn-shield blocks; low-detail wireframe icosahedron globe; monotonous blue-grey concourse palette lacking warm architectural contrast.

---

## 2. Per-Map Defect Inventory & Reconstruction Plan

### Map 1: `neon_foundry` — NEON FOUNDRY
- **Canonical Gameplay Constraints**: `120×120m`, 54 colliders, 10 spawns (`4 Alpha / 4 Omega / 2 FFA`), 6+ Training Range targets, slide ducts at `minY = 1.30m` (`slide_duct_west`, `slide_duct_east`), elevated side catwalks at `y = 3.00m`, central core platform at `y = 1.60m` with 4 ramps.
- **Visual Defects Observed in Baseline**:
  - Untextured flat gray central and catwalk ramps.
  - Stark flat white ceiling squares on pitch-black void (no corrugated steel roof deck or recessed skylight coffers).
  - Blocky legacy crate clusters and flat hazard barricades.
  - Giant unframed glowing cyan vertical bars on the 4 main structural pillars.
  - Monotonous repeating floor grid with weak micro-detail and flat slag grates.
  - Disconnected floating cyan/amber hoops around a basic central monolith.
- **Reconstruction Plan**:
  - Add proper UV-mapped ribbed steel/tread ramp geometry with beveled side stringers and bolted safety curbs.
  - Build a full corrugated dark-steel industrial roof deck with recessed skylight louver coffers, warm/cool industrial bay luminaires, catwalk steel truss undersides, and crane girder lattice bracing.
  - Reconstruct the Central Plasma Reactor with tiered armored containment ribs, tapered buttresses, flanged coolant manifolds, bolted base collars, recessed sight-glass viewport slats, controlled internal plasma core, and mechanically mounted gyro/turbine rings.
  - Upgrade pillars, bunkers (CNC hydraulic presses with exhaust manifolds & articulated gantry arms), crates (beveled ISO containers with recessed louver panels & corner castings), and slide ducts (ventilation louver housings & clearance chevrons strictly above `y = 1.30m`).
  - Upgrade floor with weathered multi-zone industrial steel/concrete PBR maps (albedo + tangent normal + roughness) and recessed grated molten slag channels.

### Map 2: `dustline_outpost` — DUSTLINE OUTPOST
- **Canonical Gameplay Constraints**: `120×120m`, 30 colliders, 10 spawns, `cargo_w_bridge` slide-under clearance `minY = 1.30m`, central watchtower deck at `y = 2.20m` with W/E ramps, east sniper ridge at `y = 3.20m` with N/S ramps.
- **Visual Defects Observed in Baseline**:
  - Legacy sci-fi glowing octagonal pillars rendered inside a desert military compound.
  - Sandbag bunkers rendered as razor-sharp rectangular boxes with flat 2D texture.
  - Hard-edged triangular cone sunbeam artifacts cutting across the sky.
  - Untextured dark ramp wedges with harsh white highlight edges.
  - Flat un-draped rigid canopy slabs on plain sticks.
  - Smooth low-poly frustum mesas and sharp-edged concrete floor rectangles.
- **Reconstruction Plan**:
  - Replace legacy sci-fi pillars on Dustline with genuine reinforced desert-concrete & weathered steel military watch-pylons (chamfered concrete shafts, steel tie collars, floodlight cages, zero neon strips).
  - Sculpt true 3D rounded/coursed sandbag breastworks (`ExtrudeGeometry` / beveled pillow courses + rebar stakes) around bunkers, parapets, and spawn shields.
  - Build draped/sagged curved camouflage shade canopies with perimeter steel trusses and corner guy-cables.
  - Reconstruct the Central Watchtower with beveled concrete armored base, recessed dark louver slits, overhanging sun-baffle eaves, steel observation balcony railings, comms dish mount, and textured steel/concrete textured ramps.
  - Replace harsh cone sunbeam polygons with ultra-soft radial atmospheric light shafts; replace low-poly frustum mesas with vertex-displaced stratified sandstone canyon escarpments; add multi-faceted weathered sandstone boulders and natural sand drifts feathering concrete slab edges.
  - Upgrade desert sand PBR maps (tileable asymmetric aeolian wind ripples + tangent normal + quartz roughness map) and weathered precast concrete T-wall blast barriers.

### Map 3: `skyport_terminal` — SKYPORT TERMINAL
- **Canonical Gameplay Constraints**: `120×120m`, 29 colliders, 10 spawns, `scanner_arch_w` & `scanner_arch_e` slide-under clearance `minY = 1.30m`, central boarding hub at `y = 2.00m` with 4 ramps, W/E departure gate decks at `y = 2.60m` with N/S ramps.
- **Visual Defects Observed in Baseline**:
  - Flat stark white/grey rectangular boxes for kiosks, spawn shields, central pylons, and scanner arches.
  - Kinked flat roof arch beams and barren concourse floor expanses.
  - Untextured dark-blue ramp wedges.
  - Primitive wireframe icosahedron holographic globe.
  - Overly monochromatic blue-grey palette lacking architectural warmth and material contrast.
- **Reconstruction Plan**:
  - Upgrade vaulted roof to smooth multi-segment curved aerospace I-beam arches with secondary cross-bracing, warm-wood/champagne-aluminum acoustic ceiling baffles, and framed glazed skylight coffers.
  - Reconstruct the Central Boarding Bridge with sculpted chamfered titanium pylons, recessed illuminated flight-status alcoves, multi-pane curtain glazing with satin aluminum mullions, bronze/amber architectural trim accents, and textured non-slip boarding ramps with brushed steel tread nosings and glass balustrades.
  - Reconstruct Kiosks (angled ergonomic check-in counters with recessed knee kicks, brushed champagne trim, glass sneeze/security shields, angled holo-terminals) and Security Scanner Corridors (beveled curved X-ray gantry shrouds, illuminated clearance portals strictly above `y = 1.30m`, conveyor roller beds, baggage lane dividers).
  - Upgrade Departure Gate Decks, glass curtain walls with exterior structural mullions & transoms, sculpted multi-part orbital shuttles, and a refined multi-ring kinetic orbital astrolabe chandelier.
  - Balance lighting with neutral architectural daylight + warm champagne concourse accents + restrained cyan wayfinding.

---

## 3. Shared Engineering Architecture
- **`src/world/WorldArchitectureKit.ts`** (new shared module):
  - Band-limited height-to-tangent-normal converter (`createNormalMapFromHeightCanvas`) + paired roughness canvas utilities.
  - UV-mapped `createTexturedRampWedgeGeometry` (fixing untextured flat wedges across all 3 maps!).
  - Procedural sculpted geometry primitives: `createBeveledBoxGeometry`, `createSandbagCourseGeometry`, `createDrapedCanopyGeometry`, `createStratifiedMesaGeometry`, `createSculptedBoulderGeometry`, `createVaultedArchRibGeometry`, `createFlangedPipeProfile`.
  - Clean disposal tracking & `InstancedMesh` helpers with per-instance color tinting and explicit `computeBoundingSphere()`.
- **`src/world/MapEnvironmentTextures.ts`**:
  - Upgraded PBR sets (color + tangent normal + roughness) for industrial deck/concrete/corrugated steel, desert sand/weathered precast concrete/sandstone/sandbags, and Skyport honed terrazzo/brushed titanium/warm acoustic wood-slat/architectural glass trim.
- **`src/world/ArenaBuilder.ts`**:
  - Preserves `cyberia_1999` 100% untouched.
  - Uses UV-mapped textured ramps for all 3 maps.
  - Eliminates legacy primitive box/sci-fi-pillar/flat-marking bleed-through on `neon_foundry`, `dustline_outpost`, and `skyport_terminal` where bespoke remaster geometry renders the collider cleanly 1:1.
- **`src/core/AudioManager.ts`**:
  - Enriched procedural Web Audio spatial ambience layers for `neon_foundry` (foundry turbine resonance + steam vent hiss), `dustline_outpost` (layered desert wind gusts + distant metallic guy-wire hum), and `skyport_terminal` (airy concourse ventilation + subtle high-altitude resonant air & distant PA harmonic tone), all kept strictly competitive-safe (low volume so footsteps and gunfire stay crystal clear).
