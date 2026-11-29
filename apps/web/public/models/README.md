# Optional animal models

The client can use generated animal geometry when an optional model is unavailable. To add an external model:

1. Choose a model with a license that permits your intended use and redistribution. Kenney and Quaternius offer packs with permissive licenses, but verify the license of the specific pack you download.
2. Export a `.glb` from Blender using **File → Export → glTF Binary**. Enable **Apply Modifiers** if needed. Optional optimization: `npx @gltf-transform/cli optimize in.glb out.glb`.
3. Place the file in this directory and configure `manifest.json`:

```json
{
  "bear": { "file": "bear.glb", "rotY": 0, "anims": { "idle": "Idle", "run": "Run", "daze": "Death" } },
  "cat": { "file": "cat.glb" }
}
```

- Keys are animal IDs from `packages/shared/src/animals.ts`.
- The model is scaled to approximately 1.9 metres high, with its feet on the ground. Set `"rotY": 3.14159` if it faces backwards.
- `anims` maps game actions to animation clip names in the file. Inspect those names in Blender or a glTF viewer; omit the mapping when no matching clips exist.
- Keep the original asset license and attribution with redistributed models. This example does not license supplied character designs or certify every model as CC0.
