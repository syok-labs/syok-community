// The turning 3D view. Loaded only when "Look around" is pressed; three.js comes from this site, not from another one.
import * as THREE from "../vendor/three/three.module.js";
import { GLTFLoader } from "../vendor/three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "../vendor/three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "../vendor/three/addons/libs/meshopt_decoder.module.js";

export async function startView(stage, buf, name) {
  // the loader may only read what is inside the file
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => (/^(blob:|data:)/.test(u) ? u : "data:,"));
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
  const model = (await new Promise((res, rej) => loader.parse(buf.slice(0), "", res, rej))).scene;
  const free = () => model.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) { v.dispose(); v.image?.close?.(); } m.dispose(); }
  });
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { free(); throw e; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "3D view of " + name + ". Arrow keys turn it.");
  canvas.title = "Drag to turn, scroll or pinch to zoom. Arrow keys turn it too.";

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100), pivot = new THREE.Group();
  const box = new THREE.Box3().setFromObject(model), r = box.getSize(new THREE.Vector3()).length() / 2 || 1;
  model.position.sub(box.getCenter(new THREE.Vector3()));
  pivot.add(model); pivot.scale.setScalar(1 / r); scene.add(pivot);
  const far = (1 / Math.sin((35 * Math.PI) / 360)) * 1.05;
  camera.position.set(far * 0.5, far * 0.28, far * 0.82); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.4));
  const lamp = new THREE.DirectionalLight(0xffffff, 1.6);
  lamp.position.set(1, 2, 1); camera.add(lamp); scene.add(camera);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false; controls.minDistance = far * 0.4; controls.maxDistance = far * 2.5;

  const draw = () => renderer.render(scene, camera);
  const size = () => { const w = stage.clientWidth || 300, h = stage.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw(); };
  controls.addEventListener("change", draw);
  canvas.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [0, -0.2], ArrowRight: [0, 0.2], ArrowUp: [-0.15, 0], ArrowDown: [0.15, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    pivot.rotation.x = Math.max(-1.2, Math.min(1.2, pivot.rotation.x + d[0])); pivot.rotation.y += d[1]; draw();
  });
  const ro = new ResizeObserver(size);
  stage.append(canvas); size(); ro.observe(stage);
  return () => { ro.disconnect(); controls.dispose(); free(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); };
}
