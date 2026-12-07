# OPERATION ZERO — Honest Graphics & GPU Capability Matrix

## 1. Engineering Honesty Principle
OPERATION ZERO runs on **Three.js r170 over WebGL2** in browsers and Android System WebView.
The graphics subsystem (`src/performance/PcGpuCapabilityMatrix.ts`, `src/performance/AdaptiveGraphicsManager.ts`, `src/ui/DeviceIntelligencePanel.tsx`) strictly separates:
1. **Available Now in Web Client (WebGL2)** — genuinely implemented and active in the live renderer.
2. **Requires Native PC Rendering Backend (DX12 / Vulkan + Vendor SDK)** — hardware capabilities that **cannot** be invoked from browser WebGL2/WebGPU JavaScript and are therefore **never** presented as fake toggles or simulated shaders.

## 2. PC & Mobile GPU Classification Matrix (`src/performance/PcGpuCapabilityMatrix.ts`)

| Hardware Family | Example GPUs | Active WebGL2 Features | Native-Only Vendor Hardware Capabilities (Requires DX12/Vulkan Build) |
| --- | --- | --- | --- |
| **NVIDIA GTX 10 / 16 Series** | GTX 1080 Ti, GTX 1060, GTX 1660 Ti | Dynamic Resolution Scaling (DRS), PCF Soft Shadows, MSAA, ACES Filmic Tonemapping, PBR Env Reflections, Instanced Geometry | **NO DLSS** (no Tensor Cores — no Super Resolution, no Frame Gen, no Multi Frame Gen). Hardware supports NVIDIA Reflex only in a native DX12/Vulkan build. |
| **NVIDIA RTX 20 / 30 Series** | RTX 2070, RTX 2080 Ti, RTX 3060, RTX 3080 | Same WebGL2 suite + Ultra tier presets | Native-only: DLSS Super Resolution, DLAA, Ray Reconstruction, Reflex. **No DLSS 3/4 Frame Generation** on RTX 20/30. |
| **NVIDIA RTX 40 Series** | RTX 4070, RTX 4080, RTX 4090 | Same WebGL2 suite + Ultra tier presets | Native-only: DLSS Super Resolution, DLAA, Ray Reconstruction, **DLSS Frame Generation**, Reflex. (No Multi Frame Gen). |
| **NVIDIA RTX 50 Series** | RTX 5070, RTX 5080, RTX 5090 | Same WebGL2 suite + Ultra tier presets | Native-only: DLSS Super Resolution, DLAA, Ray Reconstruction, DLSS Frame Generation, **DLSS Multi Frame Generation**, Reflex. |
| **AMD Radeon RX / RDNA** | RX 6700 XT, RX 7800 XT, RX 7900 XTX | Full WebGL2 suite + DRS | Native-only: AMD FSR 3/4 temporal upscaling & frame generation, Anti-Lag 2. |
| **Intel Arc / Integrated** | Arc A770, Iris Xe, UHD Graphics | Adaptive WebGL2 tier + DRS | Native-only: Intel XeSS (XMX on Arc, DP4a fallback). |
| **Apple Silicon** | M1 / M2 / M3 / M4 | Full WebGL2 suite + High-DPI scaling | Native-only: MetalFX Spatial/Temporal upscaling. |
| **Mobile GPUs** | Qualcomm Adreno, ARM Mali, Apple A-series | Mobile-tuned WebGL2 + thermal DRS + draw-call batching | Native-only: Vulkan / Metal native pipelines, Adreno GSR. |

## 3. Display Refresh-Rate Gated FPS Caps
`getSupportedFpsCapOptions(detectedDisplayHz, isHighRefreshVerified)` enforces that high-refresh FPS caps (`90 FPS`, `120 FPS`, `144 FPS`) are **disabled** unless the client measures a supporting display refresh rate (`requestAnimationFrame` cadence). A standard 60Hz display never falsely promises 90 FPS or 120 FPS.

## 4. WebGPU Evaluation
`assessGraphicsCapabilities()` detects `navigator.gpu` availability honestly and reports its readiness state (`WebGPU API detected` vs `Unavailable`), while keeping the verified **WebGL2 (Three.js r170)** pipeline active in production until full Three.js WebGPU shader parity across all 4 maps and 92 weapons is validated.
