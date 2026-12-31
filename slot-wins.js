// The owner's three win pictures (2026-12-31): the kung fu cat, the lucky Buddha and the jade-gate dragon fly across
// the screen on a slot win, moving (WebGL), with the real amount in their empty banner. Picture only: the spin result,
// the balance and the payout are decided elsewhere.
(function () {
  'use strict';
  // times = how many times the bet came back. A win that only returns the bet or less is not celebrated.
  const CARDS = [
    { id: 'dragon', from: 60, title: 'MEGA WIN', ms: 4600, parts: [   // [x, y, rx, ry, move x, move y, speed, swell]
      [.53, .24, .17, .25, 0, .014, 3, .06], [.25, .47, .12, .19, .020, .018, 4, .03], [.83, .17, .11, .19, .004, .030, 7, 0], [.19, .20, .09, .17, .016, .006, 5, 0],
      [.87, .65, .11, .15, .006, .016, 3.4, 0], [.07, .43, .05, .08, 0, .022, 5.5, 0], [.09, .68, .05, .08, 0, .020, 4.6, 0], [.85, .66, .05, .08, 0, .020, 5.1, 0]] },
    { id: 'buddha', from: 25, title: 'BIG WIN', ms: 3900, parts: [
      [.24, .22, .11, .16, .006, .026, 4, .04], [.75, .14, .09, .15, .004, -.026, 4.6, 0], [.50, .14, .10, .15, .004, .013, 6, 0], [.55, .33, .14, .13, 0, .008, 6, .025],
      [.10, .22, .07, .22, .014, 0, 2.4, 0], [.90, .22, .07, .22, -.014, 0, 2.7, 0], [.18, .55, .09, .13, .009, .006, 3.5, .03], [.82, .55, .09, .13, -.009, .006, 3.9, .03]] },
    { id: 'cat', from: 2, title: 'WIN', ms: 3000, parts: [
      [.36, .35, .09, .14, .008, .006, 7, .16], [.68, .17, .09, .15, .006, .024, 5, 0], [.24, .52, .10, .18, .022, .006, 4.4, 0], [.29, .23, .10, .15, .006, .028, 9, 0],
      [.71, .50, .11, .11, .006, .026, 8, 0], [.50, .24, .13, .19, 0, .010, 5, .02], [.12, .24, .07, .22, .013, 0, 2.5, 0], [.87, .22, .07, .22, -.013, 0, 2.8, 0]] }
  ];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const pictures = {};
  CARDS.forEach(c => { const i = pictures[c.id] = new Image(); i.src = 'slots-web/wins/' + c.id + '.webp'; });

  const style = document.createElement('style');
  style.textContent = '#winShow{position:fixed;inset:0;z-index:60;pointer-events:none;display:grid;place-items:center;overflow:hidden}'
    + '#winShow i{position:absolute;inset:0;background:#0b0208b8}'
    + '#winShow .card{position:relative;width:min(98vw,165vh);aspect-ratio:1672/941;container-type:inline-size;border-radius:1.6vmin;box-shadow:0 0 4vmin #ffb52e}'
    + '#winShow .card>img,#winShow .card>canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit}'
    + '#winShow .words{position:absolute;left:8%;right:8%;top:74%;height:18%;display:flex;align-items:center;justify-content:center;gap:4cqw;white-space:nowrap;font:italic 900 7cqw/1 "Arial Black",Impact,system-ui,sans-serif;color:#fff36a;-webkit-text-stroke:.9cqw #6e1200;paint-order:stroke fill;text-shadow:0 0 2cqw #ffb300}'
    + '#winShow .words b{font-size:8.4cqw;color:#fff}';
  document.head.append(style);

  const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;varying vec2 uv;uniform sampler2D art;uniform float t;uniform vec4 A[8],B[8];
void main(){
  vec2 d=vec2(0.);
  for(int i=0;i<8;i++){vec2 q=(uv-A[i].xy)/A[i].zw;float g=exp(-2.*dot(q,q)),s=sin(t*B[i].z+float(i)*1.3);d+=g*(B[i].xy*s+(uv-A[i].xy)*B[i].w*(.5+.5*s));}
  // the gold frame and the empty banner for the words stay still
  float free=smoothstep(.015,.07,uv.x)*smoothstep(.985,.93,uv.x)*smoothstep(.01,.08,uv.y)*smoothstep(.74,.66,uv.y);
  vec3 c=texture2D(art,uv-d*free).rgb;
  float sweep=smoothstep(.07,0.,abs(uv.x+uv.y*.45-fract(t*.55)*2.2+.3));
  float warm=max(0.,c.r-c.b);
  gl_FragColor=vec4(c+sweep*(.12+.3*warm)+.05*warm*sin(t*6.),1.);
}`;
  let surface, gl, uniforms, frame, timer, node, ends = 0;
  function engine() {
    if (gl && !gl.isContextLost()) return true;
    surface = document.createElement('canvas'); surface.width = 1200; surface.height = 675;
    gl = surface.getContext('webgl', { antialias: false });
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return (gl = null, false);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return (gl = null, false);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    uniforms = { t: gl.getUniformLocation(program, 't'), A: gl.getUniformLocation(program, 'A'), B: gl.getUniformLocation(program, 'B') };
    return true;
  }
  function clear() { cancelAnimationFrame(frame); clearTimeout(timer); node?.remove(); node = null; ends = 0; }
  const left = () => Math.max(0, ends - performance.now());
  // words: the amount as the game shows it. Returns true when a picture was shown.
  function show(times, words) {
    const card = CARDS.find(c => times >= c.from);
    if (!card || times <= 1 || document.hidden || document.getElementById('cwJackpot')) return false;
    const img = pictures[card.id];
    if (!img.complete || !img.naturalWidth) return false;
    clear();
    node = document.createElement('div'); node.id = 'winShow'; node.setAttribute('aria-hidden', 'true');
    const dim = document.createElement('i'), box = document.createElement('div'), text = document.createElement('div'), amount = document.createElement('b');
    box.className = 'card'; text.className = 'words'; amount.textContent = words; text.append(card.title, amount);
    let moving = false;
    try {
      if (!still.matches && engine()) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.uniform4fv(uniforms.A, card.parts.flatMap(p => p.slice(0, 4))); gl.uniform4fv(uniforms.B, card.parts.flatMap(p => p.slice(4)));
        moving = true;
      }
    } catch (e) { console.warn('win picture', e.message); }
    box.append(moving ? surface : img.cloneNode(), text); node.append(dim, box); document.body.append(node);
    ends = performance.now() + card.ms;
    if (moving) {
      const start = performance.now(), mine = node;
      const paint = now => { if (node !== mine) return; gl.uniform1f(uniforms.t, (now - start) / 1000); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); frame = requestAnimationFrame(paint); };
      paint(start);
    }
    // across the screen: in from the right, a stop in the middle, out to the left
    const T = card.ms, frames = still.matches
      ? [{ opacity: 0, offset: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0, offset: 1 }]
      : [{ transform: 'translateX(110vw) scale(.7) rotate(6deg)', offset: 0, easing: 'cubic-bezier(.2,.8,.3,1.25)' },
        { transform: 'translateX(0) scale(1) rotate(0deg)', offset: 600 / T, easing: 'ease-in-out' },
        { transform: 'translateX(-1.5vw) scale(1.035) rotate(-.6deg)', offset: .5, easing: 'ease-in-out' },
        { transform: 'translateX(0) scale(1) rotate(0deg)', offset: 1 - 500 / T, easing: 'cubic-bezier(.6,-.2,.9,.5)' },
        { transform: 'translateX(-115vw) scale(.75) rotate(-6deg)', offset: 1 }];
    box.animate(frames, { duration: T, fill: 'both' });
    dim.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .86 }, { opacity: 0 }], { duration: T, fill: 'both' });
    timer = setTimeout(clear, T);
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  window.SlotWins = { show, clear, left };
})();
