// ============================================================
//  3D bosses: the owner's Meshy models, lit and animated in WebGL, drawn into the table in place of the flat art.
//  Built into vendor/boss3d.js by tools/build-boss3d.sh. A boss with no model file keeps its flat animated art.
//  Movement happens on the graphics card: bodies snake, wings beat toward and away from the player, tails sweep.
// ============================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// yaw turns the model so its head points right. kind picks the movement. w: width on the table, in character sizes.
// flip: a model made to be seen from the front (monks, toad). Heading left it is mirrored, never turned to show its back.
const BOSSES = {
  'Lucky monk': { file: 'golden-monk', yaw: 0, kind: 0, w: 2.45, h: 1, flip: true }, 'Golden lucky monk': { file: 'golden-monk', yaw: 0, kind: 0, w: 2.7, h: 1, flip: true },
  'Golden phoenix': { file: 'golden-phoenix', yaw: 90, kind: 1, w: 3.6, h: 1.05 }, 'Nile serpent dragon': { file: 'nile-serpent', yaw: 90, kind: 2, w: 5.4, h: .62 },
  'Electric blue dragon': { file: 'electric-dragon', yaw: 90, kind: 2, w: 4.6, h: .8 }, 'Golden toad': { file: 'golden-toad', yaw: 0, kind: 3, w: 2.4, h: 1.05, flip: true },
};
const HEAD = `uniform float uT,uKind,uLag;
mat2 rr(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 bossBend(vec3 p){                                   // p: x -0.5 tail .. 0.5 head, y up, z toward the player
  float b=clamp(.5-p.x,0.,1.);
  if(uKind<.5){ float t=smoothstep(.66,1.,b)*step(p.y,.12); p.z+=t*.2*sin(uT*3.6-b*5.); p.x+=t*.05*(1.-cos(uT*3.6-b*5.));
    float r=smoothstep(-.02,.22,p.y); p.x+=r*.018*sin(uT*1.9); p.y+=r*.012*abs(sin(uT*3.1)); p.z+=.012*sin(uT*2.4-b*4.)*(1.-r); }
  else if(uKind<1.5){ float s=max(0.,abs(p.y)-.07),sd=sign(p.y),w=uT*3.5,on=smoothstep(.0,.05,s)*(1.-smoothstep(.62,.8,b));
    float a=.95*sin(w-s*2.6),f=.42*sin(w-1.2-s*1.8); float o=s; p.y=mix(p.y,sd*(.07+o*cos(a)*cos(f)),on); p.z+=on*o*sin(a); p.x+=on*o*sin(f)*.8;
    float t=smoothstep(.55,1.,b); p.z+=t*.09*sin(w*.8-b*8.); p.y+=t*.05*sin(w*.8-b*7.+1.); }
  else if(uKind<2.5){ float A=.015+.085*smoothstep(.12,.9,b),ph=uT*3.2-b*8.; p.x-=p.y*A*cos(ph)*6.5; p.y+=A*sin(ph)+uLag*b*b*.45; p.z+=A*.9*cos(ph*.9+.6); }
  return p; }
`;
let R, scene, cam, env, key, rim, S = 640, load = {}, live = new Map(), ready = {}, off = false, tick = 0;
function setup() {
  if (R || off) return !!R;
  try {
    const c = document.createElement('canvas'); R = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    R.setSize(S, S, false); R.setClearColor(0, 0); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene(); env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .03).texture; scene.environment = env; scene.environmentIntensity = 1.05;
    key = new THREE.DirectionalLight(0xfff0cf, 2.6); key.position.set(-1.2, 2.4, 2.6); rim = new THREE.DirectionalLight(0x7fb6ff, 2.2); rim.position.set(1.5, .6, -2.4); scene.add(key, rim);
    cam = new THREE.PerspectiveCamera(24, 1, .1, 20); c.addEventListener('webglcontextlost', e => { e.preventDefault(); off = true; });
    // a phone that puts the game in the background takes the 3D picture away; take it back when it returns
    c.addEventListener('webglcontextrestored', () => { off = false; });
    return true;
  } catch (e) { off = true; return false; }
}
async function fetchBoss(name) {
  const d = BOSSES[name]; if (!d || load[name] || !setup()) return load[name];
  return load[name] = (async () => {
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const g = await L.loadAsync('assets/models/' + d.file + '.glb');
    const uni = { uT: { value: 0 }, uKind: { value: d.kind }, uLag: { value: 0 } }, root = new THREE.Group(), turn = new THREE.Matrix4().makeRotationY(d.yaw * Math.PI / 180), box = new THREE.Box3(), parts = [];
    g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (o.isMesh) { const m = turn.clone().multiply(o.matrixWorld), geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox(); box.union(geo.boundingBox.clone().applyMatrix4(m)); parts.push([o, m]); } });
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = 1 / size.x, fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
    for (const [o, m] of parts) {
      const to = fit.clone().multiply(m), back = to.clone().invert(), mat = o.material; mat.side = THREE.DoubleSide; mat.envMapIntensity = 1.15;
      mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, uni, { uTo: { value: to }, uBack: { value: back } });
        sh.vertexShader = 'uniform mat4 uTo,uBack;\n' + HEAD + sh.vertexShader
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
 { vec3 q=(uTo*vec4(position,1.)).xyz,n0=normalize(mat3(uTo)*objectNormal),t1=normalize(cross(n0,abs(n0.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(n0,t1); float e=.004; vec3 b0=bossBend(q);
   vec3 nn=cross(bossBend(q+t1*e)-b0,bossBend(q+t2*e)-b0); objectNormal=normalize(mat3(uBack)*(dot(nn,nn)>1e-14?normalize(nn):n0)); }`)
          .replace('#include <begin_vertex>', 'vec3 transformed=(uBack*vec4(bossBend((uTo*vec4(position,1.)).xyz),1.)).xyz;'); };
      const me = new THREE.Mesh(o.geometry, mat); me.matrixAutoUpdate = false; me.matrix.copy(to); me.frustumCulled = false; root.add(me);
    }
    root.visible = false; scene.add(root); R.compile(scene, cam); ready[name] = { root, uni, d, hw: size.y * k }; return ready[name];
  })().catch(() => null);
}
/** One frame of a boss into its own small canvas. o: { t, dir, pitch, turn, flash, lag }. Returns the canvas. */
function frame(name, id, o) {
  const b = ready[name]; if (!b || off) return null; let v = live.get(id);
  if (!v) { const c = document.createElement('canvas'); c.width = c.height = S; v = { c, g: c.getContext('2d'), face: o.dir }; live.set(id, v); }
  v.used = ++tick; v.face += (o.dir - v.face) * .12;                                         // turns around in 3D instead of flipping
  b.uni.uT.value = o.t; b.uni.uLag.value = o.lag || 0; const hop = o.hop || { up: 0, sq: 0 };
  const flip = !!b.d.flip;
  b.root.rotation.set(.08 + .05 * Math.sin(o.t * .9), (o.spin || 0) + (flip ? .16 * Math.sin(o.t * .7) : (1 - v.face) * Math.PI / 2 + .2 * Math.sin(o.t * .7) + (v.face > 0 ? -.16 : .16)), 0); b.root.scale.set(1 + .13 * hop.sq, 1 - .15 * hop.sq, 1 + .13 * hop.sq);
  for (const n in ready) if (ready[n]) ready[n].root.visible = n === name; key.intensity = 2.6 + (o.flash || 0) * 9;
  cam.position.set(0, 0, 1.42 / 2 / Math.tan(12 * Math.PI / 180)); cam.lookAt(0, 0, 0); R.render(scene, cam); v.g.setTransform(1, 0, 0, 1, 0, 0); v.g.clearRect(0, 0, S, S);
  if (flip) { const k = Math.sign(v.face || 1) * Math.max(.06, Math.abs(v.face)); v.g.setTransform(k, 0, 0, 1, S / 2 * (1 - k), 0); }
  v.g.drawImage(R.domElement, 0, 0); return v.c;
}
window.GDBoss3D = { BOSSES, load: fetchBoss, frame, has: n => !!ready[n] && !off, drop: id => live.delete(id), size: n => BOSSES[n].w * 1.42, box: n => ({ w: 1 / 1.42, h: (ready[n] ? ready[n].hw : .5) / 1.42 }), stop: () => { off = true; }, get off() { return off; } };
