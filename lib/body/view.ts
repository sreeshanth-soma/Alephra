// Draws the 3D body on Home with three.js. Loaded with a dynamic import once the page has drawn, so three.js and the
// models never hold up the page. Ported from the approved draft (docs/design/redesign-mockups.html).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { BODY, MESHES_OF, type Organ, type Sex } from "./model";

const ORGAN_MESHES = ["kidneys", "heart", "liver", "pancreas", "vessels"];

// Each model is fetched and parsed once per page; the geometry is shared.
const geometry: Partial<Record<Sex, Promise<Record<string, THREE.BufferGeometry>>>> = {};

function loadGeometry(sex: Sex) {
  geometry[sex] ??= (async () => {
    const res = await fetch(`/body/${sex}.glb`);
    if (!res.ok) throw new Error(`body ${sex}: ${res.status}`);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await res.arrayBuffer(), "");
    gltf.scene.updateMatrixWorld(true);
    const out: Record<string, THREE.BufferGeometry> = {};
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      // The models are quantized: copy the positions out as plain floats, so normals can be computed.
      const src = o.geometry.attributes.position as THREE.BufferAttribute;
      const pos = new Float32Array(src.count * 3);
      for (let i = 0; i < src.count; i++) {
        pos[i * 3] = src.getX(i);
        pos[i * 3 + 1] = src.getY(i);
        pos[i * 3 + 2] = src.getZ(i);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setIndex(Array.from(o.geometry.index!.array as ArrayLike<number>));
      geo.applyMatrix4(o.matrixWorld);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      out[o.name] = geo;
    });
    return out;
  })();
  geometry[sex]!.catch(() => delete geometry[sex]);
  return geometry[sex]!;
}

// Frosted skin: see-through in the middle, denser at the edges.
const skinMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uBase: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uA: { value: 0.6 }, uMid: { value: 0.16 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uBase; uniform vec3 uRim; uniform float uA; uniform float uMid; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.0);
        float d = 0.62 + 0.38 * max(dot(n, normalize(vec3(-0.35, 0.75, 0.6))), 0.0);
        gl_FragColor = vec4(mix(uBase * d, uRim, f), mix(uMid, uA, f)); }`,
  });

let halo: THREE.CanvasTexture | null = null;
function haloTexture() {
  if (halo) return halo;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return (halo = new THREE.CanvasTexture(c));
}

export type Kind = "desk" | "phone";
/** How each size frames the body: the share of its height shown, and where its middle sits across the box. */
const FRAME: Record<Kind, { y0: number; y1: number; fx: number }> = {
  desk: { y0: -0.02, y1: 1.03, fx: 0.4 },
  phone: { y0: 0.36, y1: 1.02, fx: 0.43 },
};

export type LitOrgan = { organ: Organ; tone: string };

type Parts = { group: THREE.Group; skin: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; organs: Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>> };

export class BodyView {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(18, 1, 0.1, 40);
  private ctl: OrbitControls;
  private bodies: Partial<Record<Sex, Parts>> = {};
  private halos: THREE.Sprite[] = [];
  private sex: Sex | null = null;
  private yaw = -0.32;
  private kind: Kind = "desk";
  private box: HTMLElement | null = null;
  private anchors: THREE.Vector3[] = [];
  private W = 0;
  private H = 0;

  /** Throws when the browser can't draw WebGL. */
  constructor(onPick: (mesh: string) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.canvas = this.renderer.domElement;
    this.ctl = new OrbitControls(this.cam, this.canvas);
    Object.assign(this.ctl, { enableZoom: false, enablePan: false, rotateSpeed: 0.5 });
    // It only turns sideways, so a finger moving up and down still scrolls the page.
    this.canvas.style.touchAction = "pan-y";
    this.ctl.addEventListener("change", () => this.draw());
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(-1.5, 2.5, 3);
    const rim = new THREE.DirectionalLight(0xffffff, 0.7);
    rim.position.set(2, 1, -2);
    this.scene.add(key, rim);

    // A tap on an organ, not a drag, picks its body system.
    const ray = new THREE.Raycaster();
    let down: [number, number] | null = null;
    this.canvas.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
    this.canvas.addEventListener("pointerup", (e) => {
      const body = this.sex && this.bodies[this.sex];
      if (!down || !body || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = this.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam);
      // The great vessels run in front of the heart and the other organs: an organ under the finger wins.
      const hits = ray.intersectObjects(Object.values(body.organs), false);
      const hit = hits.find((h) => h.object.name !== "vessels") ?? hits[0];
      if (hit) onPick(hit.object.name);
    });
  }

  private async parts(sex: Sex) {
    if (this.bodies[sex]) return this.bodies[sex]!;
    const geo = await loadGeometry(sex);
    const group = new THREE.Group();
    const skin = new THREE.Mesh(geo.skin, skinMaterial());
    skin.renderOrder = 3;
    group.add(skin);
    const organs: Parts["organs"] = {};
    for (const name of ORGAN_MESHES) {
      const m = new THREE.Mesh(geo[name], new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0, transparent: true, depthWrite: false }));
      m.name = name;
      group.add(m);
      organs[name] = m;
    }
    this.scene.add(group);
    return (this.bodies[sex] = { group, skin, organs });
  }

  private frame() {
    const h = BODY[this.sex!].height, f = FRAME[this.kind];
    const mid = (h * (f.y0 + f.y1)) / 2, half = (h * (f.y1 - f.y0)) / 2;
    const d = half / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    this.ctl.minPolarAngle = 0;
    this.ctl.maxPolarAngle = Math.PI;
    this.ctl.target.set(0, mid, 0);
    this.cam.position.set(Math.sin(this.yaw) * d, mid + d * 0.06, Math.cos(this.yaw) * d);
    this.ctl.update();
    // It turns left and right only.
    this.ctl.minPolarAngle = this.ctl.maxPolarAngle = this.ctl.getPolarAngle();
  }

  /** Fits the drawing to the box: the camera is shifted so the body's middle sits at FRAME.fx across it. */
  resize() {
    if (!this.box) return;
    const W = this.box.offsetWidth, H = this.box.offsetHeight, fx = FRAME[this.kind].fx;
    if (!W || !H) return;
    const Wf = 2 * (1 - fx) * W;
    this.cam.aspect = Wf / H;
    this.cam.setViewOffset(Wf, H, (1 - 2 * fx) * W, 0, W, H);
    this.renderer.setSize(W, H, false);
    this.W = W;
    this.H = H;
    this.draw();
  }

  /**
   * Shows `sex`'s body in `box`, with `lit` organs coloured. The box holds one `.body-tag` and one `.body-lead` per lit
   * organ, in the same order, and a `.body-floor` ellipse: draw() places them.
   */
  async show(box: HTMLElement, kind: Kind, sex: Sex, dark: boolean, lit: LitOrgan[]) {
    const body = await this.parts(sex);
    this.box = box;
    const framed = this.kind !== kind || this.sex !== sex;
    if (this.sex && this.sex !== sex) this.yaw = Math.atan2(this.cam.position.x - this.ctl.target.x, this.cam.position.z - this.ctl.target.z);
    this.kind = kind;
    this.sex = sex;
    if (framed) this.frame();

    const tone = lit.map((l) => new THREE.Color(l.tone));
    const whole = lit.findIndex((l) => l.organ === "body");
    for (const [s, b] of Object.entries(this.bodies) as [Sex, Parts][]) b.group.visible = s === sex;
    const skin = body.skin.material.uniforms;
    skin.uBase.value.set(dark ? 0x454952 : 0xf1efeb);
    skin.uRim.value.set(dark ? 0xd3d9e0 : 0x86837e);
    if (whole >= 0) {
      skin.uBase.value.lerp(tone[whole], 0.3);
      skin.uRim.value.lerp(tone[whole], 0.45);
    }
    skin.uA.value = dark ? 0.7 : 0.66;
    skin.uMid.value = dark ? 0.2 : 0.18;
    for (const [name, m] of Object.entries(body.organs)) {
      const i = lit.findIndex((l) => MESHES_OF[l.organ].includes(name)), on = i >= 0, mat = m.material;
      mat.color.set(on ? tone[i] : dark ? 0x6a6f78 : 0xcbc5bd);
      mat.emissive.set(on ? tone[i] : 0x000000);
      mat.emissiveIntensity = on ? (dark ? 0.3 : 0.25) : 0;
      mat.opacity = on ? 1 : name === "vessels" ? 0.28 : 0.42;
      mat.depthTest = !on; // a lit organ shows through the others
      m.renderOrder = on ? 2 : 0;
    }

    // A soft glow around each lit organ (or where the thyroid sits). The whole body gets a tint, not a glow.
    const geo = await loadGeometry(sex);
    while (this.halos.length < lit.length) {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthTest: false, depthWrite: false }));
      h.renderOrder = 1;
      this.scene.add(h);
      this.halos.push(h);
    }
    this.anchors = lit.map((l) => new THREE.Vector3(...BODY[sex].anchors[l.organ]));
    this.halos.forEach((h, i) => {
      const l = lit[i];
      h.visible = false;
      if (!l) return;
      const at = BODY[sex].anchors[l.organ];
      const r =
        l.organ === "body" ? 0 : l.organ === "thyroid" ? 0.05 : l.organ === "blood" ? 0.14 : Math.max(...MESHES_OF[l.organ].map((n) => geo[n].boundingSphere!.radius)) * 1.9;
      h.visible = r > 0;
      h.position.set(l.organ === "kidneys" ? 0 : at[0], at[1], at[2]);
      h.scale.set(r * 2, r * 2, 1);
      h.material.color.copy(tone[i]);
      h.material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      h.material.opacity = dark ? 0.3 : 0.4;
      h.material.needsUpdate = true;
    });
    this.resize();
  }

  draw() {
    const box = this.box;
    if (!box || !this.sex || !this.W) return;
    this.renderer.render(this.scene, this.cam);
    // A dot on each lit organ and a dashed line to its label at the right. Labels that would overlap move apart,
    // and the stack stays inside the box.
    const tags = [...box.querySelectorAll<HTMLElement>(".body-tag")];
    const leads = [...box.querySelectorAll<SVGGElement>(".body-lead")];
    const pts = this.anchors.map((a) => {
      const p = a.clone().project(this.cam);
      return [((p.x + 1) / 2) * this.W, Math.min(this.H - 40, Math.max(36, ((1 - p.y) / 2) * this.H))];
    });
    const order = pts.map((_, i) => i).sort((a, b) => pts[a][1] - pts[b][1]);
    const hh = (i: number) => (tags[i]?.offsetHeight || 50) / 2;
    const ty: number[] = [];
    let prev = -Infinity;
    for (const i of order) prev = ty[i] = Math.max(pts[i][1], prev + hh(i) * 2 + 10);
    let next = Infinity;
    for (const i of [...order].reverse()) next = ty[i] = Math.min(ty[i], this.H - hh(i) - 4, next - hh(i) * 2 - 10);
    tags.forEach((tag, i) => {
      const lead = leads[i];
      if (!pts[i] || !lead) return;
      tag.style.top = `${ty[i]}px`;
      tag.style.visibility = "visible";
      const [ax, ay] = pts[i], tx = this.W - tag.offsetWidth;
      const line = lead.querySelector("line")!, dot = lead.querySelector("circle")!;
      line.setAttribute("x1", String(ax));
      line.setAttribute("y1", String(ay));
      line.setAttribute("x2", String(tx));
      line.setAttribute("y2", String(ty[i]));
      dot.setAttribute("cx", String(ax));
      dot.setAttribute("cy", String(ay));
    });
    const floor = box.querySelector(".body-floor");
    if (floor) {
      const fp = new THREE.Vector3(0, 0, 0).project(this.cam);
      const s = this.H / (BODY[this.sex].height * (FRAME[this.kind].y1 - FRAME[this.kind].y0));
      floor.setAttribute("cx", String(((fp.x + 1) / 2) * this.W));
      floor.setAttribute("cy", String(((1 - fp.y) / 2) * this.H));
      floor.setAttribute("rx", String(0.3 * s));
      floor.setAttribute("ry", String(0.035 * s));
    }
  }

  dispose() {
    this.ctl.dispose();
    for (const b of Object.values(this.bodies)) b!.group.traverse((o) => o instanceof THREE.Mesh && (o.material as THREE.Material).dispose());
    for (const h of this.halos) h.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
