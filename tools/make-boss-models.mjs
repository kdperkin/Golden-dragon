// Meshy GLB -> small game model: about 40,000 triangles, 1K WebP textures, meshopt. Needs: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
// node tools/make-boss-models.mjs <in.glb> assets/models/<name>.glb
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, textureCompress, meshopt } from '@gltf-transform/functions'; import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [, , src, out] = process.argv, d = await io.read(src), tris = () => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() || p.getAttribute('POSITION')).getCount() / 3, 0), n0 = tris();
await d.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, 40000 / n0), error: .004 }), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 86 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, d); console.log(out, Math.round(n0), '->', Math.round(tris()), 'triangles');
