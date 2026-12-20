// Draws the 3D body on Home with three.js. Loaded with a dynamic import once the page has drawn, so three.js and the
// models never hold up the page. Ported from the approved draft (docs/design/redesign-mockups.html).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { BODY, MESHES_OF, ORGAN_OF_MESH, type BodyOrgan, type Sex } from "./model";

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

/** How one organ is drawn: its colour (null: plain grey), and whether it glows. */
export type Look = { organ: BodyOrgan; color: string | null; glow: boolean };

/** What the drawing reports. Positions are in CSS pixels inside the box. */
export type Handlers = {
  /** A tap, not a drag: the mesh under it, or null; onBody when it missed the organs but hit the skin. */
  pick: (mesh: string | null, onBody: boolean, x: number, y: number) => void;
  /** The mouse moved over the drawing (mesh or null), or left it (null, -1, -1). */
  hover: (mesh: string | null, x: number, y: number) => void;
};

type Parts = { group: THREE.Group; skin: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; organs: Record<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>> };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class BodyView {
  readonly canvas: HTMLCanvasElement;
  /** Set by whoever shows the view: it is kept between visits to Home, so the page that shows it changes. */
  handlers: Handlers = { pick: () => {}, hover: () => {} };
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
  private dark = false;
  private looks: Look[] = [];
  private selected: BodyOrgan | null = null;
  private hovered: string | null = null;
  /** The organ the camera has moved in on, and the move in progress. */
  private focused: BodyOrgan | null = null;
  private moving = 0;

  /** Throws when the browser can't draw WebGL. */
  constructor() {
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

    // A tap on an organ, not a drag, picks it. Turning the body stops a camera move.
    let down: [number, number] | null = null;
    this.canvas.addEventListener("pointerdown", (e) => {
      down = [e.clientX, e.clientY];
      cancelAnimationFrame(this.moving);
    });
    this.canvas.addEventListener("pointerup", (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = this.canvas.getBoundingClientRect();
      const { mesh, onBody } = this.hit(e.clientX, e.clientY);
      this.handlers.pick(mesh, onBody, e.clientX - r.left, e.clientY - r.top);
    });
    // Pointing with a mouse: the organ under it brightens and the cursor becomes a hand.
    let queued = 0;
    this.canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(() => {
        const r = this.canvas.getBoundingClientRect();
        const { mesh } = this.hit(e.clientX, e.clientY);
        this.canvas.style.cursor = mesh ? "pointer" : "";
        if (mesh !== this.hovered) {
          this.hovered = mesh;
          this.restyle();
          this.draw();
        }
        this.handlers.hover(mesh, e.clientX - r.left, e.clientY - r.top);
      });
    });
    this.canvas.addEventListener("pointerleave", () => {
      cancelAnimationFrame(queued);
      this.canvas.style.cursor = "";
      if (this.hovered) {
        this.hovered = null;
        this.restyle();
        this.draw();
      }
      this.handlers.hover(null, -1, -1);
    });
  }

  /** The organ under a point (an organ wins over the great vessels running in front of it), or whether the skin is. */
  private hit(clientX: number, clientY: number): { mesh: string | null; onBody: boolean } {
    const body = this.sex && this.bodies[this.sex];
    if (!body) return { mesh: null, onBody: false };
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.cam);
    const hits = ray.intersectObjects(Object.values(body.organs), false);
    const hit = hits.find((h) => h.object.name !== "vessels") ?? hits[0];
    if (hit) return { mesh: hit.object.name, onBody: true };
    return { mesh: null, onBody: ray.intersectObject(body.skin, false).length > 0 };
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

  /** Where the camera looks from with nothing picked, or moved in on `organ`: height looked at, distance, turn. */
  private shot(organ: BodyOrgan | null) {
    const h = BODY[this.sex!].height, f = FRAME[this.kind];
    const mid = (h * (f.y0 + f.y1)) / 2, half = (h * (f.y1 - f.y0)) / 2;
    const d = half / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    if (!organ) return { y: mid, d, yaw: this.currentYaw() };
    const [x, y] = BODY[this.sex!].anchors[organ];
    // A little closer, a little towards the organ's side, and centred nearer its height.
    return { y: mid * 0.45 + y * 0.55, d: d * 0.74, yaw: THREE.MathUtils.clamp(x * 4, -0.45, 0.45) };
  }

  private currentYaw() {
    return Math.atan2(this.cam.position.x - this.ctl.target.x, this.cam.position.z - this.ctl.target.z);
  }

  private place(y: number, d: number, yaw: number) {
    this.ctl.minPolarAngle = 0;
    this.ctl.maxPolarAngle = Math.PI;
    this.ctl.target.set(0, y, 0);
    this.cam.position.set(Math.sin(yaw) * d, y + d * 0.06, Math.cos(yaw) * d);
    this.ctl.update();
    // It turns left and right only.
    this.ctl.minPolarAngle = this.ctl.maxPolarAngle = this.ctl.getPolarAngle();
  }

  private frame() {
    const s = this.shot(this.focused);
    this.place(s.y, s.d, this.focused ? s.yaw : this.yaw);
  }

  /** Eases the camera in on an organ, or back out to the whole body. */
  focus(organ: BodyOrgan | null) {
    if (!this.sex || organ === this.focused) return;
    this.focused = organ;
    cancelAnimationFrame(this.moving);
    const from = { y: this.ctl.target.y, d: this.cam.position.distanceTo(this.ctl.target), yaw: this.currentYaw() };
    const to = this.shot(organ);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, (now - started) / 650), k = ease(t);
      this.place(from.y + (to.y - from.y) * k, from.d + (to.d - from.d) * k, from.yaw + (to.yaw - from.yaw) * k);
      this.draw();
      if (t < 1) this.moving = requestAnimationFrame(step);
      else this.yaw = to.yaw;
    };
    this.moving = requestAnimationFrame(step);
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
   * Shows `sex`'s body in `box`. Every organ in `looks` is coloured; with an organ `selected` the others fade.
   * The box holds one `.body-tag` and one `.body-lead` per organ in `tagged`, in the same order, `[data-spot]`
   * elements placed on their organ, and a `.body-floor` ellipse: draw() places them.
   */
  async show(box: HTMLElement, kind: Kind, sex: Sex, dark: boolean, looks: Look[], selected: BodyOrgan | null, tagged: BodyOrgan[]) {
    await this.parts(sex);
    this.box = box;
    const framed = this.kind !== kind || this.sex !== sex;
    if (this.sex && this.sex !== sex) this.yaw = this.currentYaw();
    this.kind = kind;
    this.sex = sex;
    if (framed) this.frame();
    for (const [s, b] of Object.entries(this.bodies) as [Sex, Parts][]) b.group.visible = s === sex;
    this.dark = dark;
    this.looks = looks;
    this.selected = selected;
    this.anchors = tagged.map((o) => new THREE.Vector3(...BODY[sex].anchors[o]));
    await this.restyle();
    this.resize();
  }

  /** Colours the organs and places the glows, from the looks, the selection and the organ pointed at. */
  private async restyle() {
    const sex = this.sex, body = sex && this.bodies[sex];
    if (!sex || !body) return;
    const dark = this.dark, sel = this.selected;
    const skin = body.skin.material.uniforms;
    skin.uBase.value.set(dark ? 0x454952 : 0xf1efeb);
    skin.uRim.value.set(dark ? 0xd3d9e0 : 0x86837e);
    skin.uA.value = dark ? 0.7 : 0.66;
    skin.uMid.value = dark ? 0.2 : 0.18;

    const lookOf = (organ: BodyOrgan) => this.looks.find((l) => l.organ === organ);
    for (const [name, m] of Object.entries(body.organs)) {
      const organ = ORGAN_OF_MESH[name], look = lookOf(organ), mat = m.material;
      const faded = !!sel && sel !== organ;
      const picked = sel === organ;
      const color = !faded && look?.color ? new THREE.Color(look.color) : null;
      const strong = !!color && (picked || (!sel && look!.glow));
      const pointed = this.hovered === name;
      mat.color.set(color ?? (dark ? 0x6a6f78 : 0xcbc5bd));
      mat.emissive.set(color ?? (pointed ? (dark ? 0x9aa0a8 : 0x8a847c) : 0x000000));
      mat.emissiveIntensity = (strong ? (dark ? 0.3 : 0.25) : color ? 0.1 : 0) + (pointed ? 0.28 : 0);
      const base = name === "vessels" ? 0.28 : 0.42;
      mat.opacity = faded ? (pointed ? base : base * 0.4) : strong ? 1 : color ? 0.85 : pointed ? Math.min(1, base + 0.3) : base;
      mat.depthTest = !strong; // a glowing organ shows through the others
      m.renderOrder = strong ? 2 : 0;
    }

    // A soft glow around each glowing organ (the thyroid is only a glow and a dot).
    const glows = this.looks.filter((l) => l.color && (sel ? l.organ === sel : l.glow));
    const geo = await loadGeometry(sex);
    while (this.halos.length < glows.length) {
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, depthTest: false, depthWrite: false }));
      h.renderOrder = 1;
      this.scene.add(h);
      this.halos.push(h);
    }
    this.halos.forEach((h, i) => {
      const l = glows[i];
      h.visible = !!l;
      if (!l) return;
      const at = BODY[sex].anchors[l.organ];
      const r = l.organ === "thyroid" ? 0.05 : l.organ === "blood" ? 0.14 : Math.max(...MESHES_OF[l.organ].map((n) => geo[n].boundingSphere!.radius)) * 1.9;
      h.position.set(l.organ === "kidneys" ? 0 : at[0], at[1], at[2]);
      h.scale.set(r * 2, r * 2, 1);
      h.material.color.set(l.color!);
      h.material.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      h.material.opacity = dark ? 0.3 : 0.4;
      h.material.needsUpdate = true;
    });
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
    // Dots for organs without a mesh of their own (the thyroid), on their organ.
    for (const spot of box.querySelectorAll<HTMLElement>("[data-spot]")) {
      const at = BODY[this.sex].anchors[spot.dataset.spot as BodyOrgan];
      if (!at) continue;
      const p = new THREE.Vector3(...at).project(this.cam);
      spot.style.left = `${((p.x + 1) / 2) * this.W}px`;
      spot.style.top = `${((1 - p.y) / 2) * this.H}px`;
      spot.style.visibility = "visible";
    }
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
    cancelAnimationFrame(this.moving);
    this.ctl.dispose();
    for (const b of Object.values(this.bodies)) b!.group.traverse((o) => o instanceof THREE.Mesh && (o.material as THREE.Material).dispose());
    for (const h of this.halos) h.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
