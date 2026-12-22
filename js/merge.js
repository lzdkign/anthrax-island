// Performance: bake static scenery meshes that share a parent + material into one mesh (fewer draw calls, incl. the shadow pass).
// Only touches plain static Meshes; anything passed in "skip" (characters, vehicles, animated markers, particles) is left alone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

export function mergeStatic(scene, skip = []) {
  scene.updateMatrixWorld(true);
  const skipSet = new Set();
  for (const s of skip) if (s) s.traverse(o => skipSet.add(o));
  const byParent = new Map();
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skipSet.has(o)) return;
    if (Array.isArray(o.material) || o.children.length || !o.visible || o.morphTargetInfluences) return;
    if (o.material.transparent && o.material.opacity < 1) return; // keep transparent sorting per object
    if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    const g = o.geometry; if (!g.attributes.position) return;
    const sig = Object.keys(g.attributes).sort().map(k => k + ':' + g.attributes[k].itemSize).join(',') + '|' + !!g.index;
    const key = o.material.uuid + '|' + sig + '|' + o.castShadow + o.receiveShadow + '|' + o.renderOrder + '|' + o.layers.mask;
    let pm = byParent.get(o.parent); if (!pm) byParent.set(o.parent, pm = new Map());
    let arr = pm.get(key); if (!arr) pm.set(key, arr = []);
    arr.push(o);
  });
  let before = 0, after = 0;
  for (const [parent, pm] of byParent) {
    const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    for (const arr of pm.values()) {
      before += arr.length;
      if (arr.length < 3) { after += arr.length; continue; }
      const geos = arr.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; });
      let merged = null;
      try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
      for (const g of geos) g.dispose();
      if (!merged) { after += arr.length; continue; }
      const m = new THREE.Mesh(merged, arr[0].material);
      m.castShadow = arr[0].castShadow; m.receiveShadow = arr[0].receiveShadow; m.renderOrder = arr[0].renderOrder; m.layers.mask = arr[0].layers.mask;
      m.name = 'merged-static';
      for (const o of arr) { parent.remove(o); o.geometry.dispose(); }
      parent.add(m); after++;
    }
  }
  return { before, after };
}
