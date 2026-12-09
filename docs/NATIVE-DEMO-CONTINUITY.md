# One Stellarium window for all six experiments

**Acceptance criterion:** Keep one native Stellarium process and its original main window on the right of Hermes Desktop from launch through experiments 1–6 and back to the live sky. Use Hermes chat for transitions. No Preview, second renderer, replacement window, or renderer restart during the sequence. Preserve the experiment results, including the Mars trajectory and the illustrative warped/unwarped M31 comparison.

| Experiment | Current renderer path | Work to qualify |
|---|---|---|
| 1 Reveal, 2 Big Dipper, 4 Sunrises, 5 Hyades | Ordinary native Stellarium scene | Verify each transition drains playback and restores the prior scene without replacing the window. Confirm the endpoint in native Stellarium. |
| 3 Next Stop: Mars | Separate Stellarium process and mutable minor-body catalog | Prototype loading and removing the generated spacecraft and camera objects in the original renderer, preserving the incoming profile, selection, observer, and clock. Stellarium 26.3 declares `SolarSystem::reloadPlanets()` as a public slot; availability and safe restoration in this workflow still need live verification. Do not enable this in the demo until verified. |
| 6 Gravitational Lensing | Native M31 reference, with the warp and comparison implemented in the WebGL web client | Move the illustrative warp and bypass comparison into the native rendering path. Merely centering M31 is not completion. Keep the distinction between a synthetic warp and observed lensing. |

## Continuity check

From the Windows dev checkout serving the demo, with the owned renderer connected:

```powershell
$baseline = Join-Path (Resolve-Path .local) 'stellarium-demo-continuity.json'
.\scripts\check-native-demo-continuity.ps1 | Set-Content -LiteralPath $baseline -Encoding UTF8
# At each experiment's visible endpoint and after each handoff:
.\scripts\check-native-demo-continuity.ps1 -Baseline $baseline
```

The read-only check requires one Stellarium process with a main window in the session, the launcher's process identity, and the original PID, start time and HWND. Pair it with process/window observation throughout each transition to catch transient windows, plus an actual native frame and experiment-specific readback at each endpoint. Test `1 → 2 → 3 → 4 → 5 → 6 → 1` without restarting anything. Current live checks do not qualify the complete sequence.

In the Windows development sweep, 1, 2, 4 and 5 reached their native endpoints. The Mars route validated without starting its secondary renderer; the native M31 reference validated without running the web comparison. Reveal ran again after the M31 check. Window identity remained stable during 934 sampled checks. These are partial results, not native-only qualification for 3 or 6.
