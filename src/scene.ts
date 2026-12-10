import * as THREE from 'three';
import { buildPineTree } from './pine-tree';

const GOLD = 0xe6bb68;
const dummy = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
let seed = 2048;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
const range = (a: number, b: number) => a + random() * (b - a);

function glowTexture(warm = true) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,250,225,1)');
  gradient.addColorStop(.1, warm ? 'rgba(255,224,150,.9)' : 'rgba(255,255,255,.9)');
  gradient.addColorStop(.3, warm ? 'rgba(255,190,80,.28)' : 'rgba(255,255,255,.28)');
  gradient.addColorStop(1, warm ? 'rgba(255,170,60,0)' : 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function sparkleTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
  glow.addColorStop(0, 'rgba(255,255,255,.8)'); glow.addColorStop(.2, 'rgba(255,255,255,.2)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 128, 128);
  ctx.beginPath(); ctx.moveTo(64, 3); ctx.lineTo(70, 57); ctx.lineTo(125, 64); ctx.lineTo(70, 70); ctx.lineTo(64, 125); ctx.lineTo(57, 70); ctx.lineTo(3, 64); ctx.lineTo(57, 57); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

const giftColors = [0x831f32, 0x9b293a, 0xc79c55, 0x164c3c, 0xa64539, 0xeadbc1];
export function createGift(index = 0, size = .55) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: giftColors[index % giftColors.length], roughness: .48, metalness: .18 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: index % 6 === 2 ? 0x742333 : GOLD, metalness: .68, roughness: .27 });
  const addBox = (x: number, y: number, z: number, material: THREE.Material, parent: THREE.Group, py = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), material);
    mesh.position.y = py; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  addBox(size, size * .88, size, bodyMat, group, size * .44);
  addBox(size * .17, size * .89, size * 1.012, ribbonMat, group, size * .44);
  addBox(size * 1.012, size * .89, size * .17, ribbonMat, group, size * .44);
  const lid = new THREE.Group(); lid.position.y = size * .88; group.add(lid);
  addBox(size * 1.075, size * .12, size * 1.075, bodyMat, lid, size * .035);
  addBox(size * .17, size * .13, size * 1.085, ribbonMat, lid, size * .035);
  addBox(size * 1.085, size * .13, size * .17, ribbonMat, lid, size * .035);
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, size * .13, 0),
      new THREE.Vector3(side * size * .33, size * .46, size * .015),
      new THREE.Vector3(side * size * .42, size * .26, -size * .06),
      new THREE.Vector3(0, size * .14, 0),
    ]);
    lid.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 22, size * .045, 5, false), ribbonMat));
    const tail = new THREE.Mesh(new THREE.BoxGeometry(size * .13, size * .32, size * .018), ribbonMat);
    tail.position.set(side * size * .2, size * .09, size * .32); tail.rotation.z = side * -.36; lid.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(size * .095, 10, 8), ribbonMat);
  knot.scale.set(1, .7, .8); knot.position.y = size * .15; lid.add(knot);
  group.userData.lid = lid;
  return group;
}

type Gift = { id: number; mesh: THREE.Group; home: THREE.Vector3; state: 'tree' | 'falling' | 'ground' | 'opened'; velocity: THREE.Vector3; bounces: number; land: THREE.Vector3; };
export class ChristmasScene {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(37, 1, .1, 100);
  tree = new THREE.Group();
  gifts: Gift[] = [];
  onGift: (id: number) => void = () => {};
  onLanded: (count: number) => void = () => {};
  onImpact: (intensity: number) => void = () => {};
  onRotate: () => void = () => {};
  private clock = new THREE.Clock();
  private observer: ResizeObserver;
  private snow: THREE.Points;
  private snowPositions: Float32Array;
  private lamps: THREE.Points;
  private lightBulbs!: THREE.InstancedMesh;
  private lightSparkles!: THREE.Points;
  private lightColor = new THREE.Color();
  private lightPalettes = [
    [0xffc048, 0xff982e, 0xffdf8c],
    [0xff3f65, 0x35ed91, 0xffcf4c],
    [0x419fff, 0x9474ff, 0x69efff],
    [0xff67b8, 0x64edb6, 0xba76ff],
  ].map(palette => palette.map(color => new THREE.Color(color)));
  private lastLightUpdate = -1;
  private targetRotation = .08;
  private rotation = .08;
  private lastInteraction = 0;
  private shakeAt = -10;
  private pointer = { down: false, x: 0, startX: 0, startY: 0, moved: false };
  private raycaster = new THREE.Raycaster();
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private frame = 0;
  private paused = false;
  private glow: THREE.Texture;
  private star: THREE.Group;
  private starGlow: THREE.Sprite;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.setClearColor(0, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    this.renderer.domElement.setAttribute('aria-label', 'Cây thông Giáng sinh 3D. Kéo để xoay cây, chạm hộp quà đã rơi để mở.');
    this.renderer.domElement.setAttribute('role', 'img');
    container.appendChild(this.renderer.domElement);
    this.camera.position.set(0, 4.5, 15.5); this.camera.lookAt(0, 4.0, 0);
    this.scene.fog = new THREE.FogExp2(0x071d18, .025);
    this.scene.add(new THREE.AmbientLight(0x9ac2a4, 1.9));
    this.scene.add(new THREE.HemisphereLight(0xdbe9ff, 0x243b24, 2.1));
    const key = new THREE.DirectionalLight(0xffdb9e, 4.3); key.position.set(-5, 9, 7); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x81a5b8, 2.8); rim.position.set(4, 6, -5); this.scene.add(rim);
    const front = new THREE.PointLight(0xffbd62, 30, 15, 2); front.position.set(1, 3.5, 4); this.scene.add(front);
    this.glow = glowTexture();
    this.createGround(); this.scene.add(this.tree); this.createTree();
    this.lamps = this.createLights();
    [this.star, this.starGlow] = this.createStar();
    this.createGifts();
    const snowGeometry = new THREE.BufferGeometry();
    this.snowPositions = new Float32Array(650 * 3);
    for (let i = 0; i < 650; i++) { this.snowPositions[i * 3] = range(-11, 11); this.snowPositions[i * 3 + 1] = range(-1, 13); this.snowPositions[i * 3 + 2] = range(-6, 7); }
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snow = new THREE.Points(snowGeometry, new THREE.PointsMaterial({ color: 0xf8f6e6, size: .035, transparent: true, opacity: .65, depthWrite: false }));
    this.scene.add(this.snow);
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(container); this.resize();
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointermove', this.pointerMove);
    canvas.addEventListener('pointerup', this.pointerUp);
    canvas.addEventListener('pointercancel', () => { this.pointer.down = false; });
    document.addEventListener('visibilitychange', () => { this.paused = document.hidden; this.clock.getDelta(); });
    this.animate();
  }

  private createGround() {
    const geometry = new THREE.SphereGeometry(3.65, 80, 28);
    geometry.scale(1, .105, .83);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i);
      positions.setY(i, positions.getY(i) + Math.sin(x * 3.2) * Math.cos(z * 2.8) * .028);
    }
    geometry.computeVertexNormals();
    const island = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xa6b8ac, roughness: 1 }));
    island.position.y = -.16; this.scene.add(island);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0x61866c, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(13, 8, 1); halo.position.set(0, 3, -3.5); this.scene.add(halo);
    const shadowCanvas = document.createElement('canvas'); shadowCanvas.width = shadowCanvas.height = 128;
    const ctx = shadowCanvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(5,20,12,.75)'); g.addColorStop(1, 'rgba(5,20,12,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = .228; this.scene.add(shadow);
    const spots = new THREE.InstancedMesh(new THREE.SphereGeometry(.025, 4, 3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), 300);
    for (let i = 0; i < 300; i++) { const a = range(0, Math.PI * 2), r = Math.sqrt(random()) * 3.5; dummy.position.set(Math.cos(a) * r, .16 + .09 * (1 - r / 3.5), Math.sin(a) * r * .8); dummy.scale.setScalar(range(.5, 2)); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); spots.setMatrixAt(i, dummy.matrix); }
    this.scene.add(spots);
  }

  private createTree() { buildPineTree(this.tree, random); }

  private createLights() {
    const points: THREE.Vector3[] = [];
    const bulbs: THREE.Vector3[] = [];
    for (let i = 0; i <= 800; i++) {
      const t = i / 800, y = .95 + t * 6.9, angle = t * Math.PI * 2 * 6.5;
      const r = 3.18 * Math.pow(1 - (y - .5) / 7.6, .86);
      const point = new THREE.Vector3(Math.cos(angle) * r, y + .055 * Math.sin(angle * 2), Math.sin(angle) * r);
      points.push(point); if (i % 5 === 0) bulbs.push(point);
    }
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0xaa8546, transparent: true, opacity: .75 })); this.tree.add(wire);
    this.lightBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.057, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), bulbs.length);
    bulbs.forEach((v, i) => { dummy.position.copy(v); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); this.lightBulbs.setMatrixAt(i, dummy.matrix); this.lightBulbs.setColorAt(i, this.lightPalettes[0][i % 3]); }); this.tree.add(this.lightBulbs);
    const geometry = new THREE.BufferGeometry().setFromPoints(bulbs);
    const colors = new Float32Array(bulbs.length * 3);
    bulbs.forEach((_, i) => this.lightPalettes[0][i % 3].toArray(colors, i * 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const glowing = new THREE.Points(geometry, new THREE.PointsMaterial({ map: glowTexture(false), color: 0xffffff, vertexColors: true, size: .95, transparent: true, opacity: .95, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    const sparkleGeometry = new THREE.BufferGeometry().setFromPoints(bulbs.filter((_, i) => i % 7 === 0));
    sparkleGeometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sparkleGeometry.attributes.position.count * 3), 3));
    this.lightSparkles = new THREE.Points(sparkleGeometry, new THREE.PointsMaterial({ map: sparkleTexture(), color: 0xffffff, vertexColors: true, size: .4, transparent: true, opacity: .85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tree.add(this.lightSparkles);
    this.tree.add(glowing); return glowing;
  }

  private createStar(): [THREE.Group, THREE.Sprite] {
    const group = new THREE.Group(); group.position.y = 8.07;
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 === 0 ? .49 : .215; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) shape.moveTo(x, y); else shape.lineTo(x, y); } shape.closePath();
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .11, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .045, bevelThickness: .04 }), new THREE.MeshStandardMaterial({ color: 0xffd77d, emissive: 0xffb83e, emissiveIntensity: .6, metalness: .65, roughness: .26 }));
    star.position.z = -.055; group.add(star);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffcc76, transparent: true, opacity: .68, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(2.8, 2.8, 1); group.add(glow);
    const light = new THREE.PointLight(0xffcb78, 8, 5, 2); light.position.z = .6; group.add(light);
    this.tree.add(group); return [group, glow];
  }

  private createGifts() {
    // Front and back branches both hold gifts, so rotating is rewarding.
    const positions = [
      [-1.1, 5.0, 1.05], [.95, 4.15, 1.65], [-1.6, 2.9, 1.75], [1.85, 1.85, 1.9], [-1.3, 1.0, 2.5],
      [1.05, 5.75, -.3], [-1.55, 3.8, -1.2], [1.95, 2.65, -1.6], [-1.7, 1.7, -2.1], [.45, 6.5, .7],
    ];
    positions.forEach((p, i) => {
      const mesh = createGift(i, i === 9 ? .42 : .55 + i % 3 * .035); mesh.position.set(p[0], p[1], p[2]); mesh.rotation.set(.04, i * .8, -.035); mesh.userData.giftId = i;
      this.tree.add(mesh);
      this.gifts.push({ id: i, mesh, home: mesh.position.clone(), state: 'tree', velocity: new THREE.Vector3(), bounces: 0, land: new THREE.Vector3() });
    });
  }

  dropGifts() {
    const remaining = this.gifts.filter(g => g.state === 'tree');
    if (!remaining.length || this.clock.elapsedTime - this.shakeAt < 1.45 || this.gifts.some(g => g.state === 'falling')) return false;
    this.shakeAt = this.clock.elapsedTime;
    // Select the gifts nearest the viewer first.
    this.tree.updateMatrixWorld(true);
    remaining.sort((a, b) => b.mesh.getWorldPosition(new THREE.Vector3()).z - a.mesh.getWorldPosition(new THREE.Vector3()).z);
    const selected = remaining.slice(0, 2);
    selected.forEach((g) => {
      const slot = this.gifts.filter(v => v.state !== 'tree').length;
      this.scene.attach(g.mesh); g.state = 'falling'; g.bounces = 0;
      const x = [-1.35, 1.15, -.15, -2.25, 2.2, -.8, .6, -1.8, 1.8, 0][slot];
      g.land.set(x, .13, 2.45 + slot % 3 * .48);
      const fallTime = Math.sqrt(Math.max(.1, g.mesh.position.y - .13) * 2 / 9);
      g.velocity.set((g.land.x - g.mesh.position.x) / fallTime, 1.2, (g.land.z - g.mesh.position.z) / fallTime);
    });
    this.lastInteraction = this.clock.elapsedTime; return true;
  }

  get remaining() { return this.gifts.filter(g => g.state === 'tree').length; }
  get waiting() { return this.gifts.filter(g => g.state === 'ground').length; }

  markOpened(id: number) {
    const gift = this.gifts.find(g => g.id === id);
    if (gift) {
      gift.state = 'opened'; gift.mesh.scale.setScalar(.82);
      const lid = gift.mesh.userData.lid as THREE.Group; lid.visible = false;
    }
  }
  reset() {
    this.gifts.forEach(g => { this.tree.add(g.mesh); g.mesh.position.copy(g.home); g.mesh.rotation.set(.04, g.id * .8, -.035); g.mesh.scale.setScalar(1); const lid = g.mesh.userData.lid as THREE.Group; lid.visible = true; lid.position.y = (.55 + g.id % 3 * .035) * .88; if (g.id === 9) lid.position.y = .42 * .88; lid.rotation.set(0, 0, 0); g.state = 'tree'; });
    this.onLanded(0);
  }

  rotateBy(amount: number) { this.targetRotation += amount; this.lastInteraction = this.clock.elapsedTime; this.onRotate(); }

  private pointerDown = (e: PointerEvent) => {
    this.pointer = { down: true, x: e.clientX, startX: e.clientX, startY: e.clientY, moved: false };
    this.renderer.domElement.setPointerCapture(e.pointerId); this.lastInteraction = this.clock.elapsedTime;
  };
  private pointerMove = (e: PointerEvent) => {
    if (!this.pointer.down) {
      const hit = this.hitGift(e); this.container.style.cursor = hit !== null ? 'pointer' : 'grab'; return;
    }
    const delta = e.clientX - this.pointer.x;
    if (Math.hypot(e.clientX - this.pointer.startX, e.clientY - this.pointer.startY) > 6) this.pointer.moved = true;
    this.targetRotation += delta * .007; this.pointer.x = e.clientX; this.onRotate();
  };
  private pointerUp = (e: PointerEvent) => {
    if (this.pointer.down && !this.pointer.moved) { const hit = this.hitGift(e); if (hit !== null) this.onGift(hit); }
    this.pointer.down = false;
  };
  private hitGift(e: PointerEvent): number | null {
    const bounds = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((e.clientX - bounds.left) / bounds.width * 2 - 1, -(e.clientY - bounds.top) / bounds.height * 2 + 1), this.camera);
    const objects = this.gifts.filter(g => g.state === 'ground' || g.state === 'opened').map(g => g.mesh);
    const intersections = this.raycaster.intersectObjects(objects, true);
    if (!intersections.length) return null;
    let object: THREE.Object3D | null = intersections[0].object;
    while (object && object.userData.giftId === undefined) object = object.parent;
    return object?.userData.giftId ?? null;
  }
  private resize() {
    const width = this.container.clientWidth, height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    // Keep the entire tree and snowy base in view on narrow devices.
    const verticalDistance = 10.5 / (2 * Math.tan(THREE.MathUtils.degToRad(37 / 2)));
    const horizontalDistance = 7.3 / (2 * Math.tan(THREE.MathUtils.degToRad(37 / 2)) * this.camera.aspect);
    this.camera.position.z = Math.max(verticalDistance, horizontalDistance);
    this.camera.updateProjectionMatrix(); this.renderer.setSize(width, height);
  }
  private animate = () => {
    this.frame = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), .045), t = this.clock.elapsedTime;
    if (this.paused) return;
    if (!this.pointer.down && t - this.lastInteraction > 7 && !this.reduced) this.targetRotation += dt * .035;
    this.rotation = THREE.MathUtils.damp(this.rotation, this.targetRotation, 7, dt);
    const shaking = Math.max(0, 1 - (t - this.shakeAt) / 1.3);
    this.tree.rotation.y = this.rotation;
    this.tree.rotation.z = this.reduced ? 0 : Math.sin(t * 33) * .035 * shaking;
    this.starGlow.material.opacity = this.reduced ? .6 : .6 + Math.sin(t * 1.8) * .09;
    (this.lamps.material as THREE.PointsMaterial).opacity = this.reduced ? .85 : .88 + Math.sin(t * 1.25) * .1;
    if (t - this.lastLightUpdate > .05) {
      const cycle = this.reduced ? 0 : t / 6;
      const palette = Math.floor(cycle) % this.lightPalettes.length;
      const next = (palette + 1) % this.lightPalettes.length;
      const blend = THREE.MathUtils.smoothstep(cycle % 1, .5, 1);
      const colors = this.lamps.geometry.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < colors.count; i++) {
        const twinkle = this.reduced ? 1 : .5 + .55 * Math.pow(.5 + .5 * Math.sin(t * 2.15 + i * 1.7), 2);
        this.lightColor.copy(this.lightPalettes[palette][i % 3]).lerp(this.lightPalettes[next][i % 3], blend).multiplyScalar(twinkle);
        colors.setXYZ(i, this.lightColor.r, this.lightColor.g, this.lightColor.b);
        this.lightBulbs.setColorAt(i, this.lightColor);
      }
      const sparkles = this.lightSparkles.geometry.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < sparkles.count; i++) {
        const strength = this.reduced ? 0 : Math.pow(.5 + .5 * Math.sin(t * 2.1 + i * 2.37), 14) * .85;
        this.lightColor.copy(this.lightPalettes[palette][(i * 7) % 3]).lerp(this.lightPalettes[next][(i * 7) % 3], blend).lerp(new THREE.Color(0xfff0ce), .25).multiplyScalar(strength);
        sparkles.setXYZ(i, this.lightColor.r, this.lightColor.g, this.lightColor.b);
      }
      sparkles.needsUpdate = true;
      colors.needsUpdate = true; this.lightBulbs.instanceColor!.needsUpdate = true; this.lastLightUpdate = t;
    }
    for (const g of this.gifts) {
      if (g.state === 'falling') {
        g.velocity.y -= 9 * dt; g.mesh.position.addScaledVector(g.velocity, dt);
        g.mesh.rotation.x += dt * .65; g.mesh.rotation.z += dt * .45;
        if (g.mesh.position.y <= .14) {
          g.mesh.position.y = .14;
          this.onImpact(g.bounces ? .3 : .75);
          if (g.bounces < 1 && !this.reduced) { g.velocity.y = Math.abs(g.velocity.y) * .25; g.velocity.x *= .3; g.velocity.z *= .3; g.bounces++; }
          else { g.state = 'ground'; g.mesh.position.copy(g.land); g.mesh.rotation.set(0, g.id * .6, 0); this.onLanded(this.waiting); }
        }
      } else if (g.state === 'ground' && !this.reduced) {
        g.mesh.position.y = .15 + Math.sin(t * 2.1 + g.id) * .045;
      }
    }
    if (!this.reduced) {
      for (let i = 0; i < this.snowPositions.length / 3; i++) { this.snowPositions[i * 3 + 1] -= dt * (.18 + i % 7 * .045); this.snowPositions[i * 3] += Math.sin(t * .3 + i) * dt * .035; if (this.snowPositions[i * 3 + 1] < -.5) this.snowPositions[i * 3 + 1] = 12; }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  };
  dispose() { cancelAnimationFrame(this.frame); this.observer.disconnect(); this.renderer.dispose(); }
}

export class RevealScene {
  onReveal: () => void = () => {};
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, .1, 20);
  private gift: THREE.Group;
  private elapsed = 0;
  private frame = 0;
  private clock = new THREE.Clock();
  private glow: THREE.Sprite;
  private hinge = new THREE.Group();
  private revealed = false;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private container: HTMLElement, index: number) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.4;
    this.camera.aspect = container.clientWidth / container.clientHeight; this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 1.55, 4.5); this.camera.lookAt(0, .62, 0);
    container.appendChild(this.renderer.domElement);
    this.scene.add(new THREE.AmbientLight(0xffe5bd, 2.8));
    const key = new THREE.DirectionalLight(0xffe0ad, 5); key.position.set(-3, 5, 4); this.scene.add(key);
    const rim = new THREE.PointLight(0xffb84e, 16); rim.position.set(0, 1.5, -.5); this.scene.add(rim);
    this.gift = createGift(index, .95); this.gift.rotation.y = -.5; this.gift.position.y = -.05; this.scene.add(this.gift);
    // Clicking opens the box immediately: no lid remains in the reveal scene.
    const lid = this.gift.userData.lid as THREE.Group;
    lid.traverse(object => { if (object instanceof THREE.Mesh) { object.material = Array.isArray(object.material) ? object.material.map(material => material.clone()) : object.material.clone(); } });
    this.hinge.position.set(0, .95 * .88, -.95 * .535);
    this.gift.add(this.hinge); this.hinge.add(lid);
    lid.position.set(0, 0, .95 * .535);
    lid.visible = false;
    // A dark inset and lining make the opened box read as a hollow container.
    const lining = new THREE.Mesh(new THREE.PlaneGeometry(.78, .78), new THREE.MeshStandardMaterial({ color: 0x3b1c16, roughness: 1, side: THREE.DoubleSide }));
    lining.rotation.x = -Math.PI / 2; lining.position.y = .95 * .881; this.gift.add(lining);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffca76, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.position.set(0, .9, -.1); this.glow.scale.set(3, 3, 1); this.scene.add(this.glow);
    this.frame = requestAnimationFrame(this.animate);
  }
  private animate = () => {
    this.frame = requestAnimationFrame(this.animate); this.elapsed = this.clock.getElapsedTime();
    const t = this.reduced ? 3 : this.elapsed;
    const entrance = THREE.MathUtils.smoothstep(t, 0, .42);
    const opening = THREE.MathUtils.clamp((t - .38) / .95, 0, 1);
    const eased = 1 - Math.pow(1 - opening, 3);
    const settle = opening >= 1 ? Math.sin((t - 1.33) * 13) * Math.exp(-(t - 1.33) * 6) * .035 : 0;
    this.hinge.rotation.x = -1.82 * eased + settle;
    this.gift.position.y = -.05 - (1 - entrance) * .18;
    this.gift.scale.setScalar(.9 + entrance * .1);
    this.gift.rotation.y = -.5;
    this.gift.rotation.z = t < .38 && !this.reduced ? Math.sin(t * 37) * .018 * Math.sin(t / .38 * Math.PI) : 0;
    const magic = THREE.MathUtils.smoothstep(t, .55, .95);
    const lid = this.gift.userData.lid as THREE.Group;
    lid.visible = false;
    this.glow.material.opacity = magic * (.48 - THREE.MathUtils.smoothstep(t, 1.5, 3) * .15);
    if (!this.revealed && t >= .75) { this.revealed = true; this.onReveal(); }
    this.renderer.render(this.scene, this.camera);
  };
  dispose() {
    cancelAnimationFrame(this.frame);
    this.scene.traverse(object => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); const mats = Array.isArray(object.material) ? object.material : [object.material]; mats.forEach(m => m.dispose()); } });
    const material = this.glow.material; material.map?.dispose(); material.dispose();
    this.renderer.dispose(); this.container.replaceChildren();
  }
}
