# CS405 Project 2 — Space Racer

- **Platform:** Three.js `0.187.0` (`WebGPURenderer` + TSL), Vite `7.3.7`
- **GitHub Repository:** https://github.com/alperensarisen/CS405-Project2

---

## How to Run

Requires Node.js `>= 20.19` and a current Chrome or Edge browser (WebGPU enabled; falls back automatically to WebGL 2 if WebGPU is unavailable).

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

To run the unit tests for Bézier math and collision detection:

```bash
npm test
```

---

## Controls

| Key / Input | Action |
|---|---|
| `Enter` / `Space` (Start screen) | Launch mission (starts piecewise $C^1$ intro fly-in) |
| `W` `A` `S` `D` or Arrow keys | Steer spaceship up / left / down / right |
| `E` / `Q` (or `Shift` / `Ctrl`) | Increase / decrease speed (clamped between 24 and 60 u/s; cannot stop) |
| `Space` or Left Click | Fire twin wing-mounted lasers (capped fire rate) |
| `C` | Switch between **Chase** and **Cockpit** views (local-frame Bézier transition) |
| `P` | Pause / resume (`dt = 0`, scene keeps rendering) |
| `G` | Toggle **God Mode** (freezes game clock, detaches free camera; press `G` again to fly back along a cubic Bézier curve and resume) |
| `R` | Restart the run cleanly without reloading the page |
| **God Mode:** Mouse drag / `WASD` / `Q` `E` / `Shift` / Wheel | Look around, move, descend/ascend, speed boost, dolly |

---

## Technique Table

| ID | Technique | Code Location (File & Function) | Where It Shows in the Game |
|---|---|---|---|
| **T1** | UV-mapped textures & colour spaces (sRGB colour maps vs linear data maps) | `src/textures/procedural.js`: `configureTexture`, `makeShipTextures`, `makeAsteroidTextures` | Spacecraft hull panels and asteroid rocky surfaces (colour maps in `THREE.SRGBColorSpace`; normal/roughness/alpha maps in linear `THREE.NoColorSpace`). |
| **T2** | Equirectangular planet with object-space TSL spherical mapping + mipmap seam fix | `src/shaders/spherical.js`: `sphUV`, `wrappedSample`; `src/scene/planet.js`: `createPlanet` | Target planet straight ahead (`positionGeometry.normalize()` keeps continents fixed as the planet spins; dual shifted-UV `dFdx`/`dFdy` + `.grad()` removes the longitude wrap seam). |
| **T3** | Space sky dome surrounding the scene | `src/textures/procedural.js`: `makeSpaceSkyTexture`; `src/scene/sky.js`: `createSkyAndStar` | Starfield, seamless 3D-noise nebula clouds, and distant illuminating star rendered on a `BackSide` sky sphere centered on the camera (`depthWrite: false`, `depthTest: false`). |
| **T4** | Tangent-space normal maps | `src/textures/procedural.js`: `heightToNormalCanvas`, `makeShipTextures`, `makeAsteroidTextures` | Recessed panel grooves on the spacecraft hull and sunlit impact craters on every asteroid. |
| **T5** | Mipmaps & trilinear + anisotropic filtering | `src/textures/procedural.js`: `configureTexture`; `src/scene/planet.js`: `createPlanet` | Enabled on the planet, asteroid, and ship textures (`generateMipmaps = true`, `LinearMipmapLinearFilter`, `renderer.getMaxAnisotropy()`) to prevent aliasing/shimmering at distance. |
| **T6** | Non-base-colour textures (emissive, roughness, alpha) | `src/textures/procedural.js`: `makeShipTextures`, `makeAsteroidTextures`, `makeRadialGlowTexture`; `src/scene/ship.js`, `src/scene/combat.js` | `emissiveMap` (cyan energy vents on ship hull), `roughnessMap` (matte panel seams / dusty asteroid craters vs smoother plates/ridges), and `alphaMap` (additive glow halos on laser bolts and explosion flashes). |
| **S1** | Hierarchical scene graph (≥ 3 levels) with animated parts | `src/scene/ship.js`: `createShip` | 4-level ship hierarchy: `shipRoot → hullGroup → leftWingGroup/rightWingGroup → enginePod → flameGroup` (plus `hullGroup → mastGroup → radarDishGroup`), with pulsing engine flames, spinning turbines, rotating radar dish, and recoiling laser cannons. |
| **S2** | Cubic Bézier cameras (intro fly-in, chase camera, local-frame view switch) | `src/math/bezier.js`: `bernstein3`, `cubicBezier`, `deCasteljau`, `cubicBezierDerivative`, `c1NextControl`, `makeC1Segment`, `evalPiecewise`; `src/camera/cameraRig.js`: `SpaceCameraRig` | (a) 2-segment piecewise $C^1$ intro fly-in ending behind the ship; (b) chase camera position & look-at rebuilt with $P_1 = P_0 + v \cdot T/3$ for jerk-free $C^1$ trailing; (c) `C` switches Chase ↔ Cockpit along a ship-local cubic Bézier. |
| **S3** | Star light source, PBR lighting & planet day/night boundary | `src/scene/sky.js`: `createSkyAndStar`; `src/scene/planet.js`: `createPlanet` | Directional star light (`STAR_DIR`) + PBR `MeshStandardNodeMaterial` / `MeshPhysicalNodeMaterial`; target planet shows a sharp illuminated day hemisphere and dark night hemisphere. |
| **S4** | God mode free camera + Bézier return | `src/camera/cameraRig.js`: `enterGodMode`, `turnFree`, `updateFree`, `startGodReturn`, `updateGodReturn`; `src/main.js` | Press `G` to freeze the simulation (`dt = 0`) and fly freely to inspect ship/asteroids/planet; press `G` again to glide smoothly back along a cubic Bézier curve and resume play. |
| **3.3 #1** | **Instancing** | `src/scene/asteroids.js`: `createAsteroidField` | All 110 tumbling and drifting asteroids are drawn in a single `THREE.InstancedMesh` draw call with per-instance `Matrix4` transforms and per-instance colour tints (`setColorAt`). |
| **3.3 #2** | **Environment Mapping** | `src/scene/sky.js`: `createSkyAndStar`; `src/scene/ship.js`: `createShip` | The equirectangular space sky is assigned to `scene.environment` (`EquirectangularReflectionMapping`, PMREM pre-filtered), visibly reflecting stars and nebula on the ship's clearcoat hull and glossy cockpit canopy. |
| **3.3 #3** | **Multi-pass Post-Processing** | `src/shaders/postprocess.js`: `createPostProcessing`; `src/main.js` | Three.js r187 `RenderPipeline` + `pass(scene, camera)` + `BloomNode` (glowing lasers, engine flames, star, explosions) + final full-screen TSL pass with 8-sample radial speed blur, vignette, and red damage flash on collision. |

---

## Assets, Reused Code & AI Use

### Assets
- `public/textures/worldmap.jpg`: NASA Visible Earth — Blue Marble equirectangular world map, **Public Domain** (reused from CS405 Week 9 `race/textures/worldmap.jpg`).
- All spacecraft, asteroid (colour, normal, roughness, emissive), space sky, and radial alpha glow textures are generated procedurally on 2D HTML5 `<canvas>` elements in `src/textures/procedural.js`.

### Reused / Adapted Course Code
- `sphUV` and `wrappedSample` derivative seam fix in `src/shaders/spherical.js` adapted from CS405 Week 9 `race/_build/game.src.js` (Steps 4–5) and Lab 7 `envlab.js`.
- `rng` (`mulberry32`), `makeNoise3`, free-camera yaw/pitch controls, and render-pass counting adapted from CS405 Week 9 `race/lib.js`.
- Multi-pass `RenderPipeline` + `BloomNode` + radial speed blur + vignette pattern in `src/shaders/postprocess.js` adapted from CS405 Week 9 `race/_build/game.src.js` (Step 9).
- Cubic Bézier / Bernstein / de Casteljau / `c1NextControl` / `evalPiecewise` functions in `src/math/bezier.js` adapted from CS405 Week 6 lecture slides and Project 1 `src/math/curves.js`.

### AI Assistant Use
- **Tool:** Antigravity (Gemini)
- **What was asked:** Reviewing CS405 Weeks 1–9 lecture slides against the Project 2 specification, structuring the modular Three.js r187 / TSL implementation strictly within course concepts, and debugging build/runtime issues.
- **What was kept:** Core module scaffolding, TSL shaders, camera/collision logic, and unit tests, reviewed against the lecture slides for demo readiness.
