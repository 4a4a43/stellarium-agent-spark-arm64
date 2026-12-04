# Celestial Explorer — Spark ARM64 test handoff

**Windows RTX Spark?** Use the Windows tester, not this DGX Linux quickstart. See [Windows ARM64 bootstrap and stop conditions](docs/WINDOWS-ARM64.md). [Lensing presenter card](docs/LENSING-SCIENCE-VALIDATION.md).

This is the browser canvas from the `celestial-browser-polish` working tree, not a packaged planetarium. The canvas and Discovery Engine share a loopback Node server. Seeing the picker does not mean a telescope view, model or GPU kernel is running.

## First launch on Spark (Linux arm64)

Use an already provisioned native Node >=22.12 and a modern browser. No npm install, build, downloads, credentials or model are needed to start the shell. From a directory where you want a fresh checkout:

```sh
git clone https://github.com/4a4a43/celestial-test-spark-arm64.git
cd celestial-test-spark-arm64
uname -m                       # expect aarch64
node -p '[process.version, process.platform, process.arch]'  # linux, arm64
node --test
node scripts/smoke.mjs
CELESTIAL_ISOLATED_PREVIEW=1 PORT=3200 node server.mjs
```

Open `http://127.0.0.1:3200/celestial-app`; `/` opens Discovery Engine. Stop with Ctrl-C. If browsing from another machine, forward the port with `ssh -N -L 3200:127.0.0.1:3200 user@spark` (replace the SSH destination); do not expose the server or native control ports. WebGL then runs on the **client**, not Spark. Use a browser running on Spark to qualify its GPU.

## What can run, and what is missing

| Canvas picker (in order) | What remains before a Spark demonstration |
|---|---|
| 1 Reveal the Universe Around Us | Local model + owned native sky; verify atmosphere, galactic grid, ground and fresh frames at every transition. |
| 2 The Sky in 190,000 Years | Same; native star catalogs, culture, epoch/pointing readback, actual playback and Today restoration. |
| 3 Next Stop: Mars | Model and a separate owned Mars renderer/profile. The manifest-pinned Earth/Mars numeric tables are included. `/mars-transfer` is a physics UI, not a substitute for native flight. Arrival is an intercept. |
| 4 A Year of Sunrises | Model + native sunrise samples at the selected site, horizon playback and delayed live-clock restoration. |
| 5 Star Cluster Evolution | Model + owned native Hyades catalog playback. The optional seeded particle simulation is separate: port the NVIDIA FP64 OpenCL worker and validate dispatch/readback. Catalog extrapolation is not an N-body result. |
| 6 Gravitational Lensing Lab | Digest-pinned model planner, owned native M31 reference/live frames, client WebGL2. The renderer gate requires an NVIDIA RTX-number string and rejects software; a genuine nonmatching Spark renderer still fails. Qualify actual renderer and shader results before adapting that gate. |
| 7 Gravitational Playground | Implemented but **on hold**, disabled in the picker. Needs pinned planner, ported gravity worker, native Jupiter reference and validation; do not enable just because a driver is detected. |
| 8 Exoplanet Transit Lab | Disabled; companion lab not implemented. Distinct from Discovery Engine photometry. |
| 9 Asteroid Deflection Lab | Disabled; not implemented. |
| 10 Adaptive Optics Lab | Disabled; not implemented. |

**Other routes and features.** Synthetic transit samples, seeded survey, educational orbital transfers and the mechanical hoist math use local JS; the mechanical design agent requires a local model. Kepler-69 Q3 derived measurements and manifest are included; raw FITS is not. Reading measurements is independent of agent analysis. Galaxy catalog metadata and JADES associations are present; gallery JPEGs and detail tiles are not. For a galaxy investigation provision hash-matching approved assets, local text inference and the local `qwen3-vl:4b-instruct` vision model. Ordinary sky navigation, object inspection/picking, advanced scenarios (including satellite, supernova, exoplanet and optics), measurement tools and live stream all depend on native integration; no substitute sky frames are provided. Speech dictation is gated to Windows x64 and verified whisper runtime/model artifacts: port the launcher and integrity checks, provision licensed ARM assets and verify microphone capture locally. Typed input does not require speech.

## Local capability checks (on the target)

Run `node scripts/check-spark.mjs` first. It checks this Node process, the AArch64 ELF and version of `/usr/bin/stellarium` (or `STELLARIUM_BIN`), and the installed tag plus digest on loopback Ollama. A nonzero exit means a prerequisite is missing or wrong. Obtain owner approval before offline provisioning. It does not start, download or qualify anything.

1. **Inventory:** `curl -fsS http://127.0.0.1:3200/api/device`; compare with `nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv`. Missing or unsupported fields are unknown, not zero capacity. Inventory is not proof of GPU work.
2. **Inference:** Have the device owner provision a licensed local Ollama runtime and approved model outside Git, bound to `127.0.0.1:11434`. Check `curl -fsS http://127.0.0.1:11434/api/tags`; restart the server with `LOCAL_MODEL=nemotron-bolt:latest` in addition to the launch variables. For text inference compare the installed digest to `CHECKPOINT` in `core/inference/checkpoint.mjs`; a tag alone is insufficient. Run a real Ask, inspect tool results, token counts and `curl -fsS http://127.0.0.1:11434/api/ps` for the loaded digest and placement. Do not count deterministic results as inference.
3. **Native:** Port `core/celestial/{runtime,mars-native-runtime,picking}.mjs` before trying live sky. The current launcher expects a Windows executable, private profiles, a platform-specific picker and specific data layouts, not a system `stellarium` on PATH. Use an approved native ARM build compatible with the 26.3 APIs/data and offline plugin catalogs; check their manifest hashes. Use separate private ordinary/Mars profiles, credentials, writable frame directories and owned drawable processes. Verify actual listener scope (isolated ports 8295/8296 are not a bind restriction), authentication, no online catalog updates, window identity, native timestamps, coordinates, clock, fresh changing frames, input and delayed restoration in both profiles. Do not attach to an existing personal renderer. `/api/celestial/status` separates staged runtime from connection; neither alone proves playback.
4. **Compute:** If already available, use `clinfo` to inspect GPU device/vendor and `cl_khr_fp64`. `core/experiments/{cluster-compute,gravity}.mjs` select Windows Python; `compute/opencl_gpu.py` loads `OpenCL.dll`. Port process launch and ABI/ICD loading for Linux ARM64, retain NVIDIA GPU-only selection, then compare numerical output against a reference and record actual device, dispatch and readback. CUDA availability alone does not implement OpenCL. Check WebGL2 separately on the presenting browser; do not label a software renderer as Spark acceleration.

## Scope and notices

Source-only local evaluation handoff. No installers, runtime binaries, model weights, secrets, native profiles, screenshots, galaxy images, or upstream Git history. Runtime/data manifests describe dependencies; they are not evidence the artifacts are present. Includes jpeg-js source and licenses under `vendor/jpeg-js`, Kaizen CSS with license/provenance under `public/vendor/kaizen`, and the existing NVIDIA branding for this test UI. The solar-system catalog identifies its Stellarium source/license; science data manifests retain their provenance. This handoff is not redistribution or branding clearance. No desktop wrapper is included. Spark hardware, Linux native rendering, real inference, GPU dispatch and dictation are **not qualified by a clean-clone smoke**.

## Polished shell smoke

Run `node scripts/smoke.mjs` and `node --test` before setting native launch flags. On `/celestial-app`, open the sidecar: count 18 commands excluding the placeholder, choose one, edit its draft, and confirm no Ask was sent. Check that Reset sky, Fullscreen and Agent are in the footer. On an independently provisioned native host, submit a featured experiment: pause before the endpoint (no conclusion), finish playback (summary plus one Science fact), then replay or switch experiments (old conclusion clears). Repeat with reduced motion. Record shell, native frames, local model and GPU results separately.

Automated rendered fixture: `node scripts/check-client-handoffs.mjs shell` (Edge on Windows; Chromium on Linux, or set `BROWSER_EXE`). It blocks production API dispatch and does not need Mars vector files.
