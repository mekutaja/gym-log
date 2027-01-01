import {
  BufferAttribute, BufferGeometry, Bone, Camera, CustomBlending, DataTexture, DoubleSide, InterleavedBuffer, InterleavedBufferAttribute,
  LinearSRGBColorSpace, MathUtils, Matrix4, Mesh, NearestFilter, OneFactor, PerspectiveCamera, PlaneGeometry, Quaternion, RepeatWrapping,
  RGBAFormat, Scene, ShaderMaterial, Skeleton, SkinnedMesh, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  type IUniform, type Texture,
} from 'three';
import type { Muscle } from '../domain/muscles';
import bodyUrl from './files/body.bin?url';
import crownUrl from './files/crown.bin?url';
import depthUrl from './files/depth.webp?url';
import headUrl from './files/head.jpg?url';
import idsUrl from './files/ids.png?url';
import rig from './files/rig.json';
import skinUrl from './files/skin.webp?url';

/** The 3D body, drawn on one canvas that moves from screen to screen. Loaded only when a screen needs it. See NOTICE.md. */
export interface Body3D {
  canvas: HTMLCanvasElement;
  /** Colours every muscle: 0–255 each, and how much it glows (0–1). Null leaves it marble. */
  paint(of: (m: Muscle) => { rgb: [number, number, number]; glow: number } | null): void;
  /** Turns him smoothly to this side, in radians: 0 is the front. */
  turnTo(yaw: number): void;
  readonly yaw: number;
  /** Called when a tap lands on a muscle, or beside one (null). */
  onTap: (m: Muscle | null) => void;
  /** Called while he turns. */
  onTurn: () => void;
  /** Called if the phone takes the drawing away for good. */
  onLost: () => void;
  /** Call after putting the canvas on a screen. */
  show(): void;
  /** How many times it has drawn. It stops when nothing moves. */
  readonly frames: number;
}

const MARBLE = [0.69, 0.675, 0.65];
const START_YAW = 0.45;

const LIGHT = `const vec3 L1=vec3(-.5126,.6524,.5592),L2=vec3(.9513,.1586,.2643);
vec3 lit(vec3 c,vec3 n,vec3 v,float a,float gloss,vec3 rim,float warm){float k1=dot(n,L1)*.5+.5;k1=k1*k1*k1*1.18;float f=pow(1.-clamp(dot(n,v),0.,1.),3.);
vec3 o=c*(vec3(.25,.25,.28)+vec3(1.02,1.,.97)*k1+vec3(.24,.26,.32)*max(dot(n,L2),0.))*a;
o+=mix(vec3(.16,.16,.18),vec3(.42,.26,.12),warm)*pow(max(dot(n,normalize(L1+v)),0.),38.)*gloss*a;o+=rim*f*.40*a;return o;}
vec3 soft(vec3 c){return c/(1.+max(max(c.r,c.g),c.b)*.12)*1.06;}`;

const BODY_VERTEX = `attribute vec4 skinIndex2,skinWeight2,nor;attribute float head;varying vec3 vO,vP,vR;varying vec2 vU;varying float vA,vH;varying mat3 vM;
#include <common>
#include <skinning_pars_vertex>
void main(){vU=uv;vR=position;vO=nor.xyz;vA=nor.w;vH=head;
mat4 m=mat4(0.);float all=0.;
for(int i=0;i<4;i++){m+=getBoneMatrix(skinIndex[i])*skinWeight[i]+getBoneMatrix(skinIndex2[i])*skinWeight2[i];all+=skinWeight[i]+skinWeight2[i];}
m/=all;vM=normalMatrix*mat3(m);vec4 p=modelViewMatrix*(m*vec4(position,1.));vP=p.xyz;gl_Position=projectionMatrix*p;}`;

// mode 0: the body, 2: only what glows, 3: the muscle's number, for taps.
// style: how dark the furrows between the muscles are, how deep they look, how much the marble shines.
const BODY_FRAGMENT = `uniform sampler2D cells,face,skin,ids,depths;uniform vec3 rim,headC;uniform vec3 style;uniform float headS;uniform int mode;varying vec3 vO,vP,vR;varying vec2 vU;varying float vA,vH;varying mat3 vM;
${LIGHT}
void main(){bool head=vH>.5;int id=head?0:int(texture2D(ids,vU).r*42.5+.5);vec3 tx=head?vec3(0.):texture2D(depths,vU).rgb;vec4 c=texelFetch(cells,ivec2(id,0),0);
if(mode==3){gl_FragColor=vec4(float(id)/255.,0.,1.,1.);return;}
float in_=smoothstep(.02,.30,tx.g);
if(mode==2){gl_FragColor=vec4(c.rgb*c.a*in_,1.);return;}
vec3 o=normalize(vO),v=normalize(-vP);float shade=mix(.38,1.,smoothstep(0.,.95,vA));
if(!head)o=normalize(o+(texture2D(skin,vU).xyz-.50196)*style.y);
vec3 n=normalize(vM*o);
if(head){vec3 q=(vR-headC)/headS;float w=smoothstep(-.084,-.064,q.y+.222*(q.z+.05)-.012*exp(-(q.z-.012)*(q.z-.012)/.001024));
// hair, eyes and lips come from a map of normals around the head
if(w>0.){vec3 d=normalize(q+vec3(0.,.0229,0.));vec2 at=vec2(atan(d.x,d.z)/6.2831853+.5,1.-(1.570796-asin(d.y))/2.520796);
vec3 h=normalize(vM*(textureLod(face,at,0.).xyz*2.-1.));n=normalize(mix(n,h,w*smoothstep(.1,.45,dot(n,h))));}
if(q.z>.105&&q.y>-.0906)shade*=mix(.22,1.,smoothstep(.3,1.25,length((vec2(abs(q.x),q.y)-vec2(.0092,-.0669))/vec2(.0058,.0042))));} // nostrils
float line=1.-style.x*tx.b*mix(.55,1.,step(.001,c.a));
float warm=id>0?smoothstep(0.,.2,c.a)*in_:0.;vec3 base=mix(texelFetch(cells,ivec2(0,0),0).rgb,c.rgb,id>0?in_:0.);
vec3 col=lit(base,n,v,shade*line,style.z,mix(rim,vec3(1.,.62,.28),warm),warm);
col+=base*c.a*in_*.12*line*(.5+.5*clamp(dot(n,v),0.,1.));
gl_FragColor=vec4(soft(col),1.);}`;

const CROWN_VERTEX = 'attribute vec4 nor;varying vec3 vN,vP;varying float vA;void main(){vA=nor.w;vec4 q=modelViewMatrix*vec4(position,1.);vP=q.xyz;vN=normalMatrix*nor.xyz;gl_Position=projectionMatrix*q;}';
const CROWN_FRAGMENT = `varying vec3 vN,vP;varying float vA;void main(){vec3 n=normalize(vN),v=normalize(-vP);if(dot(n,v)<0.)n=-n;float f=pow(1.-clamp(dot(n,v),0.,1.),3.),a=mix(.2,1.,vA);
vec3 L1=normalize(vec3(-.55,.7,.6)),L2=normalize(vec3(.9,.15,.25)),c=vec3(1.,.55,.15);float k1=dot(n,L1)*.5+.5;k1=k1*k1*k1*1.2;
vec3 col=c*(vec3(.27,.27,.30)+vec3(1.02,1.,.97)*k1+vec3(.24,.26,.32)*max(dot(n,L2),0.))*a+vec3(.5,.34,.16)*pow(max(dot(n,normalize(L1+v)),0.),30.)*a+vec3(1.,.62,.28)*f*.35*a+c*.1*a;
gl_FragColor=vec4(col/(1.+max(max(col.r,col.g),col.b)*.12)*1.06,1.);}`;

/** A gzipped file, unpacked. */
async function unpack(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`Could not load ${url}`);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Points are stored as 16 bit steps inside a box. */
function spread(q: Uint16Array, box: Float32Array, n: number): Float32Array {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = box[k] + (q[i * 4 + k] / 65535) * box[3 + k];
  return pos;
}

/** Reads one piece of a file after the other. */
function reader(buf: ArrayBuffer) {
  const [n, tris] = new Uint32Array(buf, 0, 2);
  let at = 32;
  const next = <A extends ArrayBufferView>(A: new (b: ArrayBuffer, o: number, n: number) => A, count: number): A => {
    const a = new A(buf, at, count);
    at += a.byteLength;
    return a;
  };
  return { n, tris, box: new Float32Array(buf, 8, 6), next };
}

function bodyMesh(buf: ArrayBuffer, material: ShaderMaterial): { body: SkinnedMesh; bones: Bone[] } {
  const { n, tris, box, next } = reader(buf);
  const q = next(Uint16Array, n * 4);
  const nor = next(Int8Array, n * 4);
  const uv = next(Uint16Array, n * 2);
  // Eight joints a point: with four, hips and shoulders crease.
  const joints = new InterleavedBuffer(next(Uint8Array, n * 8), 8);
  const weights = new InterleavedBuffer(next(Uint8Array, n * 8), 8);
  const g = new BufferGeometry();
  g.setIndex(new BufferAttribute(next(Uint16Array, tris * 3), 1));
  g.setAttribute('position', new BufferAttribute(spread(q, box, n), 3));
  g.setAttribute('head', new BufferAttribute(Float32Array.from({ length: n }, (_, i) => q[i * 4 + 3]), 1));
  g.setAttribute('nor', new BufferAttribute(nor, 4, true));
  g.setAttribute('uv', new BufferAttribute(uv, 2, true));
  g.setAttribute('skinIndex', new InterleavedBufferAttribute(joints, 4, 0));
  g.setAttribute('skinIndex2', new InterleavedBufferAttribute(joints, 4, 4));
  g.setAttribute('skinWeight', new InterleavedBufferAttribute(weights, 4, 0, true));
  g.setAttribute('skinWeight2', new InterleavedBufferAttribute(weights, 4, 4, true));

  const body = new SkinnedMesh(g, material);
  body.frustumCulled = false;
  const at = rig.bones.map((b) => new Vector3().fromArray(b.at));
  const bones = rig.bones.map((b, i) => {
    const bone = new Bone();
    bone.position.copy(at[i]);
    if (b.p >= 0) bone.position.sub(at[b.p]);
    return bone;
  });
  bones.forEach((b, i) => (i ? bones[rig.bones[i].p] : body).add(b));
  body.bind(new Skeleton(bones, at.map((p) => new Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new Matrix4());
  // He stands.
  bones.forEach((b, i) => b.quaternion.copy(new Quaternion().fromArray(rig.stand.turns, i * 4).normalize()));
  bones[0].position.fromArray(rig.stand.root);
  return { body, bones };
}

function crownMesh(buf: ArrayBuffer): Mesh {
  const { n, tris, box, next } = reader(buf);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(spread(next(Uint16Array, n * 4), box, n), 3));
  g.setAttribute('nor', new BufferAttribute(next(Int8Array, n * 4), 4, true));
  g.setIndex(new BufferAttribute(next(Uint16Array, tris * 3), 1));
  const crown = new Mesh(g, new ShaderMaterial({ side: DoubleSide, vertexShader: CROWN_VERTEX, fragmentShader: CROWN_FRAGMENT }));
  crown.frustumCulled = false;
  return crown;
}

let once: Promise<Body3D> | undefined;
/** The one 3D body. Fails on phones that can't draw it, or offline before its files were ever loaded; then a later call tries again. */
export function body3d(): Promise<Body3D> {
  once ??= build().catch((e) => {
    once = undefined;
    throw e;
  });
  return once;
}

async function build(): Promise<Body3D> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  // `alpha`: the card behind shows through.
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  const image = (url: string): Promise<Texture> => new TextureLoader().loadAsync(url);
  const files = await Promise.all([unpack(bodyUrl), unpack(crownUrl), image(headUrl), image(skinUrl), image(idsUrl), image(depthUrl)]).catch((e) => {
    renderer.dispose();
    renderer.forceContextLoss();
    throw e;
  });
  const [bodyFile, crownFile, face, skin, ids, depths] = files;
  face.wrapS = RepeatWrapping;
  skin.anisotropy = 4;
  ids.minFilter = ids.magFilter = NearestFilter;
  ids.generateMipmaps = false;

  renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
  renderer.autoClear = false;
  renderer.outputColorSpace = LinearSRGBColorSpace; // colours here are written as they should appear
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 0.1, 30);
  const target = new Vector3(0, 0.93, 0);

  // One texel per piece of muscle: its colour and how much it glows. Texel 0 is everything without a muscle.
  const cells = new Uint8Array(64 * 4);
  const cellTexture = new DataTexture(cells, 64, 1, RGBAFormat);
  const uniforms: Record<string, IUniform> = {
    cells: { value: cellTexture }, face: { value: face }, skin: { value: skin }, ids: { value: ids }, depths: { value: depths },
    rim: { value: new Vector3(0.62, 0.64, 0.7) }, style: { value: new Vector3(0.72, 1.9, 0.75) },
    headC: { value: new Vector3().fromArray(rig.head.c) }, headS: { value: rig.head.s },
  };
  const material = (mode: number) => new ShaderMaterial({ uniforms: { ...uniforms, mode: { value: mode } }, vertexShader: BODY_VERTEX, fragmentShader: BODY_FRAGMENT });
  const solid = material(0);
  const glow = material(2);
  const number = material(3);

  const { body, bones } = bodyMesh(bodyFile, solid);
  scene.add(body);
  const crown = crownMesh(crownFile);
  const head = rig.bones.findIndex((b) => b.n === 'head');
  crown.position.fromArray(rig.bones[head].at).negate();
  bones[head].add(crown);

  // Glow: what is lit, drawn small and blurred. It goes behind the body, so that the muscles stay sharp.
  const glowA = new WebGLRenderTarget(4, 4);
  const glowB = new WebGLRenderTarget(4, 4);
  const onePixel = new WebGLRenderTarget(1, 1);
  const quad = new Mesh<PlaneGeometry, ShaderMaterial>(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new Scene().add(quad);
  const quadCamera = new Camera();
  const quadMaterial = (fragment: string, own: Record<string, IUniform>, extra = {}) => new ShaderMaterial({
    uniforms: { t: { value: null }, ...own }, depthTest: false, depthWrite: false, ...extra,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D t;${fragment}`,
  });
  const blur = quadMaterial('uniform vec2 d;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/32.);s+=texture2D(t,u+d*float(i)).rgb*g;w+=g;}gl_FragColor=vec4(s/w,1.);}', { d: { value: new Vector2() } });
  const add = quadMaterial('uniform float k;void main(){vec3 c=texture2D(t,u).rgb*k;gl_FragColor=vec4(c,max(max(c.r,c.g),c.b));}', { k: { value: 1 } },
    { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor });
  const drawQuad = (m: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(quadScene, quadCamera);
  };
  const drawBody = (m: ShaderMaterial, withCrown: boolean) => {
    body.material = m;
    crown.visible = withCrown;
    renderer.render(scene, camera);
  };

  function draw() {
    const need = Math.max(2.02, 0.82 / camera.aspect);
    const far = need / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2));
    const tilt = 0.06;
    camera.position.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)).multiplyScalar(far).add(target);
    camera.lookAt(target);
    renderer.setRenderTarget(glowA);
    renderer.clear();
    drawBody(glow, false);
    blur.uniforms.t.value = glowA.texture;
    blur.uniforms.d.value.set(1.3 / glowA.width, 0);
    drawQuad(blur, glowB);
    blur.uniforms.t.value = glowB.texture;
    blur.uniforms.d.value.set(0, 1.3 / glowA.height);
    drawQuad(blur, glowA);
    renderer.setRenderTarget(null);
    renderer.clear();
    add.uniforms.t.value = glowA.texture;
    add.uniforms.k.value = 0.8;
    drawQuad(add, null);
    drawBody(solid, true);
    add.uniforms.k.value = 0.1;
    drawQuad(add, null);
    frames++;
  }

  let yaw = START_YAW;
  let goal: number | null = null;
  let speed = 0;
  let frames = 0;
  let waiting = 0;
  let last = 0;
  let drag: { id: number; x: number; moved: number } | null = null;

  /** Draws the next frame, and keeps going only while he turns. */
  function wake() {
    if (!waiting) waiting = requestAnimationFrame(step);
  }
  function step(now: number) {
    waiting = 0;
    if (!canvas.isConnected || !canvas.clientWidth) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (goal !== null) {
      yaw += (goal - yaw) * (calm.matches ? 1 : 1 - Math.exp(-dt * 7));
      if (Math.abs(goal - yaw) < 0.002) {
        yaw = goal;
        goal = null;
      }
    } else if (!drag && Math.abs(speed) > 0.0005) {
      yaw += speed;
      speed = calm.matches ? 0 : speed * Math.exp(-dt * 4);
    }
    draw();
    api.onTurn();
    if (goal !== null || (!drag && Math.abs(speed) > 0.0005)) wake();
    else last = 0;
  }

  function size() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const k = 200 / Math.max(w, h);
    for (const t of [glowA, glowB]) t.setSize(Math.round(w * k), Math.round(h * k));
    if (waiting) cancelAnimationFrame(waiting);
    step(performance.now()); // at once: a new size empties the canvas
  }
  new ResizeObserver(size).observe(canvas);

  function muscleAt(x: number, y: number): Muscle | null {
    const box = canvas.getBoundingClientRect();
    const px = new Uint8Array(4);
    camera.setViewOffset(box.width, box.height, x - box.left, y - box.top, 1, 1);
    renderer.setRenderTarget(onePixel);
    renderer.clear();
    drawBody(number, false);
    renderer.readRenderTargetPixels(onePixel, 0, 0, 1, 1, px);
    renderer.setRenderTarget(null);
    camera.clearViewOffset();
    return px[2] && px[0] ? (rig.cells[px[0] - 1] as Muscle | null) : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    goal = null;
    speed = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.moved += Math.abs(dx) + Math.abs(e.movementY);
    speed = -dx * 0.0095;
    yaw += speed;
    wake();
  });
  const up = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const tap = e.type === 'pointerup' && drag.moved < 8;
    drag = null;
    if (tap) api.onTap(muscleAt(e.clientX, e.clientY));
    else wake();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: 0.25, ArrowRight: -0.25 }[e.key];
    if (!d) return;
    e.preventDefault();
    goal = null;
    yaw += d;
    wake();
  });
  // A phone may drop the drawing while the app is in the background, and give it back later.
  let lost = 0;
  canvas.addEventListener('webglcontextlost', () => {
    lost = window.setTimeout(() => {
      once = undefined;
      api.onLost();
    }, 3000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    wake();
  });

  const api: Body3D = {
    canvas,
    paint(of) {
      cells.fill(0);
      cells.set([...MARBLE.map((v) => v * 255), 0]);
      rig.cells.forEach((m, i) => {
        const p = m ? of(m as Muscle) : null;
        cells.set(p ? [...p.rgb, p.glow * 255] : [...MARBLE.map((v) => v * 255), 0], (i + 1) * 4);
      });
      cellTexture.needsUpdate = true;
      wake();
    },
    turnTo(to) {
      speed = 0;
      goal = yaw + Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw));
      wake();
    },
    get yaw() {
      return yaw;
    },
    onTap: () => {},
    onTurn: () => {},
    onLost: () => {},
    show: size,
    get frames() {
      return frames;
    },
  };
  return api;
}
