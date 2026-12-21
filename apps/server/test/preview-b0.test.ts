import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { GAME_MODES, SKINS } from '@bb/shared';
import { previewFixtures } from '../../web/src/engine/preview-fixtures';
import { attachFurShells, furShellCount } from '../../web/src/engine/fur-shell';
import { applySkinShader } from '../../web/src/engine/skin-shader';

test('fur quality keeps mobile/low at zero and desktop medium/high at three/five', () => {
  for (const quality of ['low', 'medium', 'high', 'ultra', 'custom']) assert.equal(furShellCount(quality, true), 0);
  assert.equal(furShellCount('low', false), 0);
  assert.equal(furShellCount('medium', false), 3);
  assert.equal(furShellCount('high', false), 5);
  assert.equal(furShellCount('ultra', false), 5);
  assert.equal(furShellCount('custom', false), 3);
});

test('preview covers all round-mode formats and phases using isolated H0 snapshots', () => {
  for (const [mode, rules] of Object.entries(GAME_MODES)) {
    if (!('roundSec' in rules)) continue;
    for (const format of rules.formats) for (const phase of ['play', 'round_end', 'match_end', ...(mode === 'team_score' ? ['overtime'] : [])]) {
      assert.ok(previewFixtures.some(f => f.snapshot.modeState?.mode === mode && f.format === format && f.snapshot.modeState.phase === phase));
    }
  }
  assert.equal(new Set(previewFixtures.flatMap(f => f.snapshot.mechanics?.map(m => m.kind) ?? [])).size, 7);
  assert.notEqual(previewFixtures[0].snapshot.modeState, previewFixtures[1].snapshot.modeState);
});

test('fur owns only cloned materials and follows the existing skeleton', () => {
  const root = new THREE.Group(), geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshToonMaterial();
  const originalHook = material.onBeforeCompile;
  const mesh = new THREE.SkinnedMesh(geometry, material);
  const bone = new THREE.Bone(); mesh.add(bone); mesh.bind(new THREE.Skeleton([bone])); root.add(mesh);
  let geometryDisposed = 0, sourceDisposed = 0;
  geometry.addEventListener('dispose', () => geometryDisposed++);
  material.addEventListener('dispose', () => sourceDisposed++);
  for (const count of [0, 3, 5] as const) {
    const handle = attachFurShells(root, count);
    assert.equal(handle.shells.length, count);
    for (const shell of handle.shells) {
      assert.equal(shell.geometry, geometry);
      assert.equal((shell as THREE.SkinnedMesh).skeleton, mesh.skeleton);
      assert.equal(shell.parent, mesh);
      assert.notEqual(shell.material, material);
    }
    handle.dispose(); handle.dispose();
    assert.equal(mesh.material, material);
    assert.equal(mesh.children.length, 1);
  }
  assert.equal(material.onBeforeCompile, originalHook);
  assert.equal(geometryDisposed, 0); assert.equal(sourceDisposed, 0);
});

test('fur retains patterned skin hook, clock, and separate layer uniforms', () => {
  const material = new THREE.MeshToonMaterial(), clock = { value: 12 };
  applySkinShader(material, SKINS.sakura, clock);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
  const originalKey = material.customProgramCacheKey();
  const handle = attachFurShells(mesh, 3);
  const shaders = handle.shells.map(shell => {
    const mat = shell.material as THREE.Material;
    assert.ok(mat.customProgramCacheKey().startsWith(originalKey));
    // The hook reads only these fields; GPU compilation is covered by the browser runner.
    const shader = { vertexShader: THREE.ShaderLib.toon.vertexShader, fragmentShader: THREE.ShaderLib.toon.fragmentShader, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.equal(shader.uniforms.bbTime, clock);
    return shader;
  });
  assert.equal(shaders[0].uniforms.bbFurLayer.value, 1 / 3);
  assert.equal(shaders[2].uniforms.bbFurLayer.value, 1);
  assert.equal(material.customProgramCacheKey(), originalKey);
  handle.dispose(); mesh.geometry.dispose(); material.dispose();
});
