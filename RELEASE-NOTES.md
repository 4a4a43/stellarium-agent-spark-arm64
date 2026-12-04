## Current tester source release

Command drafts retain the displayed view until Ask. Mars uses computer UTC at Ask and selects the first eligible sampled day with a checked intercept, ranking routes within that day. Both JPL vector tables are included and integrity checked. Sunrise fixes the horizon before sampling and restores tracking/mount on exit. See `docs/LENSING-SCIENCE-VALIDATION.md` for recorded x64 evidence and `docs/WINDOWS-ARM64.md` for the Windows ARM64 shell-only path. Prior entries below are historical, not this release’s test results.

## December 2, 2026 — private tester update

The basic command picker offers 18 editable Stellarium commands. Selecting one fills the prompt; only Ask submits it. The sidecar replaces the branded app header and keeps the hardware indicator, Reset sky, Fullscreen and Agent in its footer. The Investigation journal shows allowlisted tool steps, teaching notes and evidence. A confirmed playback endpoint adds a summary and a labeled Science fact; reduced motion displays narration immediately. See `docs/endpoint-science-facts.md` for the background sources.

These are separate source handoffs: Windows x64 (RTX 5090) and **Linux ARM64 (DGX Spark)**. The Linux tester is not a native Windows ARM64 RTX Spark EXE. Future Windows ARM64 for RTX Spark is a separate target; no port, installer or third repository is included. Existing offline provisioning and redistribution boundaries still apply.

Verification on Windows x64: 33 passed, 1 skipped, 0 failed. Browser fixtures also passed: journal 8/8, reduced motion 8/8, command handoffs 12/12. The Spark inventory correctly rejected this Windows host. HTTP asset bytes and the rendered 18-command picker and six fixture journal endpoints passed. No live native playback, inference, GPU dispatch or ARM64 execution was tested.
