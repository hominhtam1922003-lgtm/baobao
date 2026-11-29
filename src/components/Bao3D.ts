import { renderBaoSvg } from './BaoMascot';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
let threePromise: Promise<any> | null = null;
let styleReady = false;
const STYLE = [
  '.bao-3d-wrap{display:flex;flex-direction:column;align-items:center;gap:7px;width:232px;max-width:100%;}',
  '.bao-3d-stage{position:relative;width:232px;height:246px;overflow:hidden;border:2px solid var(--border-path);border-radius:24px;background:radial-gradient(circle at 50% 38%,rgba(255,255,255,.75),rgba(255,247,220,.6) 55%,rgba(216,247,238,.5));box-shadow:0 5px 0 rgba(61,54,84,.06),0 18px 28px -16px rgba(61,54,84,.3);touch-action:none;}',
  '.bao-3d-stage:before{content:"";position:absolute;inset:10px;border:1px dashed rgba(31,200,169,.22);border-radius:19px;pointer-events:none;}',
  '.bao-3d-canvas{position:relative;z-index:2;display:block;width:100%;height:100%;cursor:grab;outline:none;}',
  '.bao-3d-canvas.is-dragging{cursor:grabbing;}',
  '.bao-3d-fallback{position:absolute;z-index:1;inset:0;display:grid;place-items:center;transition:opacity .2s;}',
  '.bao-3d-fallback.is-hidden{opacity:0;pointer-events:none;}',
  '.bao-3d-fallback svg{width:180px;height:180px;}',
  '.bao-3d-line{max-width:232px;color:var(--ink);font-size:13px;font-weight:800;line-height:1.35;text-align:center;}',
  '.bao-3d-hint{color:var(--comm-lip);font-size:11px;font-weight:800;}',
  '.bao-3d-actions{display:flex;gap:6px;}',
  '.bao-3d-action{border:1.5px solid var(--border-path);border-radius:999px;padding:5px 10px;background:rgba(255,255,255,.82);color:var(--ink);font:inherit;font-size:11px;font-weight:800;cursor:pointer;box-shadow:0 2px 0 rgba(61,54,84,.06);transition:transform .15s,background .15s;}',
  '.bao-3d-action:hover,.bao-3d-action:focus-visible{background:var(--comm-soft);transform:translateY(-2px);outline:none;}',
  '@media (max-width:640px){.bao-3d-wrap{width:100%;}.bao-3d-stage{width:min(232px,100%);height:230px;}.bao-3d-line{font-size:12px;}}',
].join('');

function ensureStyles(): void {
  if (styleReady || typeof document === 'undefined') return;
  styleReady = true;
  const style = document.createElement('style');
  style.dataset.bao3dStyles = 'true';
  style.textContent = STYLE;
  document.head.appendChild(style);
}

function loadThree(): Promise<any> {
  if (!threePromise) threePromise = import(/* @vite-ignore */ THREE_URL);
  return threePromise;
}

export function renderBao3D(opts: { size?: number } = {}): string {
  ensureStyles();
  const size = opts.size ?? 192;
  return '<div class="bao-3d-wrap" data-bao-3d style="width:' + Math.min(252, size + 40) + 'px">' +
    '<div class="bao-3d-stage" style="height:' + Math.min(260, size + 54) + 'px">' +
    '<canvas class="bao-3d-canvas" data-bao-3d-canvas aria-label="Mô hình gấu trúc Bao 3D — kéo để xoay"></canvas>' +
    '<div class="bao-3d-fallback" data-bao-3d-fallback>' + renderBaoSvg({ mood: 'happy', size: Math.min(size, 190), interactive: true, label: 'Gấu trúc Bao' }) + '</div></div>' +
    '<div class="bao-3d-line" data-bao-3d-line>Chào bạn! Kéo mình để xoay nhé ✨</div>' +
    '<div class="bao-3d-actions" aria-label="Tương tác với Bao">' +
    '<button type="button" class="bao-3d-action" data-bao-3d-action="tap">♡ Vuốt ve</button>' +
    '<button type="button" class="bao-3d-action" data-bao-3d-action="dance">♬ Nhảy nào</button>' +
    '</div><div class="bao-3d-hint">Kéo để xoay · chạm để tương tác</div></div>';
}

function sphere(THREE: any, parent: any, material: any, pos: [number, number, number], scale: [number, number, number], segments = 28): any {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, 20), material);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function tube(THREE: any, parent: any, material: any, points: [number, number, number][], radius: number): any {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 8, false), material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makePanda(THREE: any): { root: any; head: any; leftArm: any; rightArm: any; leftLeg: any; rightLeg: any; tail: any } {
  const root = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf8f3e9, roughness: 0.88 });
  const bright = new THREE.MeshStandardMaterial({ color: 0xfffbf2, roughness: 0.82 });
  const black = new THREE.MeshStandardMaterial({ color: 0x262322, roughness: 0.9 });
  const softBlack = new THREE.MeshStandardMaterial({ color: 0x39322e, roughness: 0.92 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x4d847b, roughness: 0.96 });
  const tealLight = new THREE.MeshStandardMaterial({ color: 0x70a297, roughness: 0.92 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xd96b2f, roughness: 0.9 });
  const brown = new THREE.MeshStandardMaterial({ color: 0x4d3022, roughness: 0.4, metalness: 0.25 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb98242, roughness: 0.5, metalness: 0.25 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x464341, roughness: 0.88 });
  const sole = new THREE.MeshStandardMaterial({ color: 0xe8dece, roughness: 0.78 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9e6546, roughness: 0.17, metalness: 0.18, transparent: true, opacity: 0.57, clearcoat: 1, depthWrite: false });

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.x = -0.38;
  rightLeg.position.x = 0.38;
  root.add(leftLeg, rightLeg);
  [leftLeg, rightLeg].forEach((leg: any, index: number) => {
    const x = index === 0 ? -0.04 : 0.04;
    sphere(THREE, leg, black, [x, -1.22, 0.03], [0.25, 0.48, 0.26], 22);
    sphere(THREE, leg, shoe, [x, -1.67, 0.16], [0.38, 0.2, 0.53], 22);
    sphere(THREE, leg, sole, [x, -1.79, 0.22], [0.39, 0.055, 0.54], 22);
    for (let i = 0; i < 3; i += 1) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.02), sole);
      lace.position.set(x, -1.58 + i * 0.07, 0.47);
      lace.rotation.z = index === 0 ? -0.08 : 0.08;
      leg.add(lace);
    }
  });
  sphere(THREE, root, black, [0, -0.42, 0], [0.7, 0.83, 0.54]);
  sphere(THREE, root, white, [0, -0.97, 0.05], [0.61, 0.5, 0.5]);
  sphere(THREE, root, orange, [0, -0.46, 0.51], [0.43, 0.58, 0.08]);
  sphere(THREE, root, teal, [-0.5, -0.47, 0.42], [0.23, 0.7, 0.19]);
  sphere(THREE, root, teal, [0.5, -0.47, 0.42], [0.23, 0.7, 0.19]);
  for (let i = 0; i < 5; i += 1) tube(THREE, root, i % 2 ? tealLight : teal, [[-0.31, -0.78 + i * 0.13, 0.61], [0, -0.79 + i * 0.13, 0.64], [0.31, -0.78 + i * 0.13, 0.61]], 0.009);
  [-0.49, 0.49].forEach((x) => sphere(THREE, root, gold, [x, x > 0 ? -0.34 : -0.02, 0.64], [0.055, 0.055, 0.025], 16));

  const tail = sphere(THREE, root, black, [-0.73, -0.83, -0.38], [0.33, 0.37, 0.31]);
  tail.rotation.z = -0.35;
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.62, 0.08, 0.08);
  rightArm.position.set(0.62, 0.08, 0.08);
  root.add(leftArm, rightArm);
  [leftArm, rightArm].forEach((arm: any, index: number) => {
    const side = index === 0 ? -1 : 1;
    sphere(THREE, arm, tealLight, [side * 0.08, -0.35, 0.03], [0.23, 0.43, 0.22]);
    sphere(THREE, arm, softBlack, [side * 0.1, -0.68, 0.1], [0.17, 0.18, 0.17]);
  });

  const head = new THREE.Group();
  head.position.y = 1.03;
  root.add(head);
  sphere(THREE, head, bright, [0, 0, 0], [0.98, 0.9, 0.79], 40);
  [-1, 1].forEach((side) => {
    sphere(THREE, head, black, [side * 0.73, 0.67, -0.03], [0.29, 0.32, 0.25]);
    sphere(THREE, head, black, [side * 0.38, -0.03, 0.68], [0.28, 0.38, 0.11]);
    sphere(THREE, head, softBlack, [side * 0.38, -0.05, 0.79], [0.052, 0.067, 0.025], 20);
    sphere(THREE, head, bright, [side * 0.36, -0.02, 0.815], [0.014, 0.018, 0.008], 12);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 12, 48), brown);
    ring.position.set(side * 0.39, 0.01, 0.82);
    head.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.285, 40), glass);
    lens.position.set(side * 0.39, 0.01, 0.806);
    head.add(lens);
    sphere(THREE, head, gold, [side * 0.69, 0.15, 0.82], [0.04, 0.04, 0.025], 12);
  });
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 12), brown);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.01, 0.82);
  head.add(bridge);
  sphere(THREE, head, bright, [-0.16, -0.34, 0.67], [0.27, 0.21, 0.2]);
  sphere(THREE, head, bright, [0.16, -0.34, 0.67], [0.27, 0.21, 0.2]);
  sphere(THREE, head, softBlack, [0, -0.26, 0.86], [0.13, 0.09, 0.08], 22);
  tube(THREE, head, softBlack, [[0, -0.34, 0.86], [0, -0.44, 0.86], [-0.1, -0.48, 0.83]], 0.014);
  tube(THREE, head, softBlack, [[0, -0.44, 0.86], [0.1, -0.48, 0.83]], 0.014);
  const aura = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0x1fc8a9, transparent: true, opacity: 0.17 }));
  aura.position.set(0, 0.1, -1.15);
  aura.rotation.x = Math.PI / 2;
  root.add(aura);
  return { root, head, leftArm, rightArm, leftLeg, rightLeg, tail };
}

export function wireBao3D(scope: ParentNode, opts: { reducedMotion?: boolean; onTap?: () => void } = {}): () => void {
  const host = scope.querySelector<HTMLElement>('[data-bao-3d]');
  const canvas = scope.querySelector<HTMLCanvasElement>('[data-bao-3d-canvas]');
  const fallback = scope.querySelector<HTMLElement>('[data-bao-3d-fallback]');
  const line = scope.querySelector<HTMLElement>('[data-bao-3d-line]');
  if (!host || !canvas) return () => undefined;
  let disposed = false;
  let renderer: any = null;
  let resizeObserver: ResizeObserver | null = null;
  let frame = 0;
  let cleanScene: (() => void) | null = null;
  let danceUntil = 0;
  const say = (text: string): void => { if (line) line.textContent = text; opts.onTap?.(); };
  const onAction = (event: Event): void => {
    const action = (event.currentTarget as HTMLElement).dataset.bao3dAction;
    if (action === 'dance') { danceUntil = performance.now() + 1600; say('Mộc Mộc đang nhún nhảy theo nhịp ♬'); }
    else say('Mộc Mộc thích được bạn vuốt ve ♡');
  };
  const buttons = Array.from(scope.querySelectorAll<HTMLElement>('[data-bao-3d-action]'));
  buttons.forEach((button) => button.addEventListener('click', onAction));
  void loadThree().then((THREE) => {
    if (disposed) return;
    try {
      const stage = canvas.parentElement;
      if (!stage) return;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = true;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 50);
      camera.position.set(0, 0.08, 8.2);
      camera.lookAt(0, 0.1, 0);
      scene.add(new THREE.HemisphereLight(0xfff8ed, 0x7b8a81, 2.3));
      const key = new THREE.DirectionalLight(0xfff0d9, 3.2);
      key.position.set(-3.5, 5.5, 5);
      key.castShadow = true;
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xb8e2d8, 1.7);
      fill.position.set(4, 2, 3);
      scene.add(fill);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(1.45, 48), new THREE.MeshBasicMaterial({ color: 0x71614f, transparent: true, opacity: 0.16 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -1.93;
      ground.scale.set(1.45, 0.56, 1);
      scene.add(ground);
      const model = makePanda(THREE);
      scene.add(model.root);
      let targetY = 0;
      let targetX = 0;
      let dragging = false;
      let moved = false;
      let lastX = 0;
      let lastY = 0;
      let tapUntil = 0;
      const start = performance.now();
      const clock = new THREE.Clock();
      const resize = (): void => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(stage);
      resize();
      fallback?.classList.add('is-hidden');
      const down = (event: PointerEvent): void => { dragging = true; moved = false; lastX = event.clientX; lastY = event.clientY; canvas.classList.add('is-dragging'); canvas.setPointerCapture(event.pointerId); };
      const move = (event: PointerEvent): void => {
        if (!dragging) return;
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        targetY += dx * 0.009;
        targetX = Math.max(-0.24, Math.min(0.24, targetX + dy * 0.003));
        lastX = event.clientX;
        lastY = event.clientY;
      };
      const up = (): void => { if (dragging && !moved) { tapUntil = performance.now() + 850; say('Mộc Mộc thích được bạn vuốt ve ♡'); } dragging = false; canvas.classList.remove('is-dragging'); };
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      const animate = (): void => {
        if (disposed) return;
        frame = window.requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        const time = (performance.now() - start) / 1000;
        const dancing = performance.now() < danceUntil;
        const tapping = performance.now() < tapUntil;
        model.root.rotation.y += (targetY - model.root.rotation.y) * Math.min(1, dt * 5);
        model.root.rotation.x += (targetX - model.root.rotation.x) * Math.min(1, dt * 5);
        model.root.position.y = 0.04 + Math.sin(time * 1.8) * 0.045 + (dancing ? Math.abs(Math.sin(time * 9)) * 0.1 : 0) + (tapping ? Math.sin(time * 18) * 0.055 : 0);
        model.root.rotation.z = dancing ? Math.sin(time * 9) * 0.07 : tapping ? Math.sin(time * 17) * 0.045 : 0;
        model.head.rotation.z = dancing ? Math.sin(time * 9 + 0.8) * 0.065 : tapping ? Math.sin(time * 15) * 0.08 : 0;
        model.leftArm.rotation.z = dancing ? -0.35 + Math.sin(time * 9) * 0.38 : tapping ? -0.15 : 0;
        model.rightArm.rotation.z = dancing ? 0.35 - Math.sin(time * 9) * 0.38 : tapping ? 0.22 : 0;
        model.leftLeg.rotation.z = dancing ? Math.sin(time * 9) * 0.12 : 0;
        model.rightLeg.rotation.z = dancing ? -Math.sin(time * 9) * 0.12 : 0;
        model.tail.rotation.x = Math.sin(time * 2.2) * 0.14;
        renderer.render(scene, camera);
      };
      animate();
      cleanScene = () => {
        canvas.removeEventListener('pointerdown', down);
        canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up);
        canvas.removeEventListener('pointercancel', up);
        resizeObserver?.disconnect();
        renderer?.dispose();
      };
    } catch {
      fallback?.classList.remove('is-hidden');
      if (line) line.textContent = 'Bao vẫn luôn ở đây — chạm vào mình nhé ♡';
    }
  }).catch(() => {
    fallback?.classList.remove('is-hidden');
    if (line) line.textContent = 'Bao vẫn luôn ở đây — chạm vào mình nhé ♡';
  });
  return () => { disposed = true; window.cancelAnimationFrame(frame); cleanScene?.(); buttons.forEach((button) => button.removeEventListener('click', onAction)); };
}
