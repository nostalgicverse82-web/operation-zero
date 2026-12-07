# OPERATION ZERO — Competitive 3D Multiplayer Tactical Arena FPS

**Operation Zero** is a browser-based 3D first-person multiplayer tactical arena shooter built with **Three.js (WebGL PBR)**, **Web Audio API procedural synthesis**, and an authoritative **30 Hz Node.js + Express + Socket.IO** backend server.

---

## 1. Key Features & Architecture

- **Momentum-Driven FPS Movement (`shared/physics.ts`)**:
  - Deterministic capsule-vs-world collision (`1.8m` standing height, `1.1m` crouch height, `0.95m` slide height, `0.35m` radius).
  - Time-based ground acceleration, friction, air control, sprinting, crouching with overhead headroom clearance checks, momentum sliding, bounded slide-hopping (`MAX_HORIZONTAL_SPEED = 14.5 m/s`), and smooth foot-climb traversal across all 20 arena ramps.
- **Data-Driven 92-Weapon Arsenal (`shared/weapons.ts`, `shared/weaponCatalogue.ts`, `shared/weaponOptics.ts` & `server/WeaponSystem.ts`)**:
  - Preserves all 4 original signature weapons (**VX-47 Pulse Rifle** `assault_rifle`, **K9 Vector SMG** `smg`, **SR-90 Rail Lance** `sniper_rifle`, **SG-12 Breacher** `shotgun`), all 23 legacy archetype weapons, and all **65 Operation Zero Catalogue Weapons** (92 total weapons) across Assault Rifles, SMGs, Shotguns, Snipers, DMRs, LMGs, Pistols/Sidearms, and Launchers/Bows.
  - Every catalogue and signature weapon features a dedicated 12+ component 3D first-person viewmodel (`src/world/weapons/`), explicit optics (`iron`, `reflex`, `holo`, `magnified`, `sniper`) with unobstructed ADS eye-line anchors (`src/world/weaponSights.ts`), and server-authoritative burst, charge, heat/cone-beam, teammate-heal, frontal energy shield, and ballistic/explosive projectile mechanics (`server/ProjectileSystem.ts`).
- **4 Playable Tactical Arenas (`shared/mapData.ts` & `src/world/ArenaBuilder.ts`)**:
  - **Neon Foundry** (`neon_foundry`, `120m × 120m`), **Dustline Outpost** (`dustline_outpost`, `120m × 120m`), **Skyport Terminal** (`skyport_terminal`, `120m × 120m`), and **NEO-CYBERIA 1999** (`cyberia_1999`, `480m × 480m` full enterable Cyber-Metropolis with multi-room building interiors, skybridges, and outer district skyscraper lobbies).
- **Authoritative 30 Hz Multiplayer Server (`server/GameServer.ts`)**:
  - Server-side input validation, token-bucket rate limiting, shot sequence deduplication, hitscan/pellet/cone/projectile ray validation against static walls and Head/Torso hitboxes, client-side prediction reconciliation, and remote entity interpolation with synchronized `aimYaw`/`aimPitch` third-person weapon props, character chassis skins, and weapon finishes.
  - Game Modes: **Free For All (FFA)**, **Team Deathmatch (TDM)**, **Hardpoint** (awards objective `score` and `hardpointPoints` without inflating eliminations), **Kill Confirmed**, **Gun Game**, **Sniper Arena**, **Shotgun Arena**, and **Offline Training Range**.
- **Server-Authoritative Economy & 6-Digit Promotional Redeem Code System (`server/EconomyManager.ts`)**:
  - Persistent server-validated wallets (`N-Coins` & `Diamonds`), idempotent transaction ledger, anti-arbitrage one-way Diamond-to-N-Coin exchange (0 XP), one-time supply crate enforcement, and SHA-256 hashed 6-digit promotional redeem codes with owner campaign creation (`ADMIN_SECRET`).
- **Global Comms, Friends, Direct Messages & Party Invitations (`server/SocialManager.ts` & `src/ui/SocialChatDrawer.tsx`)**:
  - Real-time global chat with profanity filtering and rate limiting, friend requests by Callsign or Player ID, private 1-on-1 Direct Messages, 1-click 6-digit Party Room invitations, mute/block controls, and a non-intrusive red-dot unread indicator.

---

## 2. System Requirements

- **Node.js**: `v20.0.0` or newer (tested with Node `v22.x`).
- **Browser**: Any modern desktop browser supporting WebGL2, Pointer Lock API, and Web Audio API (Chrome, Edge, Firefox, Safari).

---

## 3. Setup, Development & Production Commands

### Windows (PowerShell / Command Prompt) & Linux / macOS

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start the server (listens on `0.0.0.0:3000` by default)**:
   ```bash
   npm run dev
   ```

3. **Run automated unit & multiplayer integration tests**:
   ```bash
   npm test
   ```

4. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

---

## 4. How to Host & Join a Local Network (LAN) Match

1. Start the server on the host computer (`npm run dev` or `npm start`).
2. Connect the host and client computers to the same Wi-Fi or Ethernet LAN.
3. Find the host computer's LAN IPv4 address:
   - **Windows PowerShell**: Run `ipconfig` and look for `IPv4 Address` (e.g., `192.168.1.42`).
   - **Linux / macOS**: Run `ip a` or `ifconfig`.
   - Or click **Join Local LAN** inside the Operation Zero main menu to see the server's automatically detected LAN endpoints.
4. **Windows Firewall**: When prompted by Windows Defender Firewall, allow Node.js access on **Private networks**. Do not disable your firewall completely.
5. On client devices, open a browser to `http://<HOST_LAN_IP>:3000` and join the same room in the **Server Browser** or enter the host's **Room Code** in **Play With Friends**.
   - *Note*: Guest Wi-Fi networks, corporate networks, and some mobile hotspots enable wireless client isolation that blocks device-to-device connections.

---

## 5. Keyboard & Mouse Controls

| Input | Action |
| :--- | :--- |
| `W`, `A`, `S`, `D` | Move Forward, Left, Backward, Right |
| `Space` | Jump (press during slide for Slide-Hop) |
| `Left Shift` | Sprint |
| `E` or `C` / `Ctrl` | Initiate Momentum Slide / Crouch |
| `Mouse Move` / `Arrows` | Aim Camera (Yaw & Pitch) |
| `Left Click` / `F` | Fire Equipped Weapon |
| `Right Click` | Aim Down Sights (ADS) |
| `R` | Reload Weapon |
| `1` – `4` / `Mouse Wheel` | Switch Weapons (Rifle, SMG, Sniper, Shotgun) |
| `Tab` | Hold for Live Scoreboard |
| `Esc` or `P` | Pause Menu / Release Pointer Lock |
| `M` | Mute / Unmute Audio |
