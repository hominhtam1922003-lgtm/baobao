import { renderBaoSvg } from './BaoMascot';

const THREE_URL = 'https://esm.sh/three@0.180.0';
const GLTF_URL = 'https://esm.sh/three@0.180.0/examples/jsm/loaders/GLTFLoader.js?deps=three@0.180.0';
let threePromise: Promise<any> | null = null;
let styleReady = false;
const STYLE = [
  '.bao-3d-wrap{display:flex;flex-direction:column;align-items:center;gap:7px;width:232px;max-width:100%;}',
  '.bao-3d-stage{position:relative;width:232px;height:246px;overflow:hidden;border:2px solid var(--border-path);border-radius:24px;background:radial-gradient(circle at 50% 36%,rgba(255,255,255,.84),rgba(255,247,220,.7) 58%,rgba(216,247,238,.56));box-shadow:0 5px 0 rgba(61,54,84,.06),0 18px 28px -16px rgba(61,54,84,.3);touch-action:none;}',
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
const base = import.meta.env.BASE_URL;

function ensureStyles(): void {
  if (styleReady || typeof document === 'undefined') return;
  styleReady = true;
  const style = document.createElement('style');
  style.dataset.bao3dStyles = 'true';
  style.textContent = STYLE;
  document.head.appendChild(style);
}

function loadThree(): Promise<any> {
  if (!threePromise) threePromise = Promise.all([
    import(/* @vite-ignore */ THREE_URL),
    import(/* @vite-ignore */ GLTF_URL),
  ]).then(([THREE, loader]) => ({ THREE, GLTFLoader: loader.GLTFLoader }));
  return threePromise;
}

function decodeBase64(value: string): ArrayBuffer {
  const binary = atob(value.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function base64Image(value: string): string {
  return 'data:image/png;base64,' + value.trim();
}

async function readAsset(path: string): Promise<string> {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error('Không tải được asset Bao');
  return response.text();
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

async function loadPanda(THREE: any, GLTFLoader: any, modelText: string, textureText: string): Promise<any> {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url: string) => url.toLowerCase().includes('colormap') ? base64Image(textureText) : url);
  const loader = new GLTFLoader(manager);
  return new Promise((resolve, reject) => {
    loader.parse(decodeBase64(modelText), '', (gltf: any) => resolve(gltf.scene), reject);
  });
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
  let tapUntil = 0;
  const say = (text: string): void => { if (line) line.textContent = text; opts.onTap?.(); };
  const onAction = (event: Event): void => {
    const action = (event.currentTarget as HTMLElement).dataset.bao3dAction;
    if (action === 'dance') { danceUntil = performance.now() + 1700; say('Bao đang nhảy cùng bạn ♬'); }
    else { tapUntil = performance.now() + 900; say('Bao rất vui khi được bạn vuốt ve ♡'); }
  };
  const buttons = Array.from(scope.querySelectorAll<HTMLElement>('[data-bao-3d-action]'));
  buttons.forEach((button) => button.addEventListener('click', onAction));

  void Promise.all([loadThree(), readAsset('bao/animal-panda.glb.b64'), readAsset('bao/animal-panda-colormap.png.b64')]).then(async ([lib, modelText, textureText]) => {
    if (disposed) return;
    try {
      const THREE = lib.THREE;
      const scene = new THREE.Scene();
      const stage = canvas.parentElement;
      if (!stage) return;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      scene.add(new THREE.HemisphereLight(0xfff8ed, 0x72847b, 2.35));
      const key = new THREE.DirectionalLight(0xfff0d9, 3.1);
      key.position.set(-3, 5, 5);
      key.castShadow = true;
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xb8e2d8, 1.75);
      fill.position.set(4, 2, 3);
      scene.add(fill);
      const root = new THREE.Group();
      const panda = await loadPanda(THREE, lib.GLTFLoader, modelText, textureText);
      panda.traverse((node: any) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
      const box = new THREE.Box3().setFromObject(panda);
      const modelSize = box.getSize(new THREE.Vector3());
      const modelCenter = box.getCenter(new THREE.Vector3());
      const scale = 3.35 / Math.max(modelSize.x, modelSize.y, modelSize.z);
      panda.scale.setScalar(scale);
      panda.position.set(-modelCenter.x * scale, -modelCenter.y * scale - 0.18, -modelCenter.z * scale);
      root.add(panda);
      scene.add(root);
      const ground = new THREE.Mesh(new THREE.CircleGeometry(1.3, 48), new THREE.MeshBasicMaterial({ color: 0x71614f, transparent: true, opacity: 0.14 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -1.78;
      ground.scale.set(1.5, 0.55, 1);
      scene.add(ground);
      const aura = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0x1fc8a9, transparent: true, opacity: 0.18 }));
      aura.position.set(0, 0.05, -1.2);
      aura.rotation.x = Math.PI / 2;
      scene.add(aura);
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      camera.position.set(0, 0.05, 8.1);
      camera.lookAt(0, 0.05, 0);
      const resize = (): void => { const width = stage.clientWidth; const height = stage.clientHeight; if (!width || !height) return; renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(stage);
      resize();
      fallback?.classList.add('is-hidden');
      let targetY = 0;
      let targetX = 0;
      let dragging = false;
      let moved = false;
      let lastX = 0;
      let lastY = 0;
      const clock = new THREE.Clock();
      const start = performance.now();
      const down = (event: PointerEvent): void => { dragging = true; moved = false; lastX = event.clientX; lastY = event.clientY; canvas.classList.add('is-dragging'); canvas.setPointerCapture(event.pointerId); };
      const move = (event: PointerEvent): void => { if (!dragging) return; const dx = event.clientX - lastX; const dy = event.clientY - lastY; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; targetY += dx * 0.009; targetX = Math.max(-0.2, Math.min(0.2, targetX + dy * 0.0025)); lastX = event.clientX; lastY = event.clientY; };
      const up = (): void => { if (dragging && !moved) { tapUntil = performance.now() + 900; say('Bao rất vui khi được bạn vuốt ve ♡'); } dragging = false; canvas.classList.remove('is-dragging'); };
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
        const idle = opts.reducedMotion ? 0 : Math.sin(time * 1.8) * 0.035;
        root.rotation.y += (targetY - root.rotation.y) * Math.min(1, dt * 5);
        root.rotation.x += (targetX - root.rotation.x) * Math.min(1, dt * 5);
        root.position.y = idle + (dancing ? Math.abs(Math.sin(time * 9)) * 0.11 : 0) + (tapping ? Math.sin(time * 18) * 0.055 : 0);
        root.rotation.z = dancing ? Math.sin(time * 9) * 0.07 : tapping ? Math.sin(time * 17) * 0.04 : 0;
        aura.rotation.z += dt * 0.18;
        renderer.render(scene, camera);
      };
      animate();
      cleanScene = () => { canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); resizeObserver?.disconnect(); renderer?.dispose(); };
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
