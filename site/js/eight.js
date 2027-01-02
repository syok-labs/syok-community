// The eight pictures Syok's three judges look at. They are taken here, in the reviewer's browser, from the real file.
// The lamps, the camera and the sizes are the same as in Syok 3D Studio, because the judges passed their exam on pictures made that way: do not change one without the other.
import * as THREE from "../vendor/three/three.module.js";
import { GLTFLoader } from "../vendor/three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "../vendor/three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "../vendor/three/addons/libs/meshopt_decoder.module.js";
import { inspect, MAX_TRIS } from "./filecheck.js";

const SIZE = 640, MAX_PICTURE = 300 * 1024, FOV = 30;
/** Degrees above the floor. Two look from BELOW: there no leg or wheel can hide behind another one. */
const HEIGHT = [15, -50, 15, 35, 15, -50, 15, 35];
/** Syok refuses pictures of another camera (src/c3d/judges.ts). Change it there, here and in 3D Studio's app/mesh3d-review.js together. */
export const CAMERA = 2;
/** Turning 45 degrees at a time, towards the model's own left. */
export const SIDES = ["front", "front-left", "left", "back-left", "back", "back-right", "right", "front-right"];

/** The lamps turn with the camera, and shiny parts reflect a plain room. */
function light(renderer, scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6), fill = new THREE.DirectionalLight(0xffffff, 0.5);
  scene.add(key, fill);
  const maker = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), env = maker.fromScene(room, 0.04);
  room.dispose(); maker.dispose();
  scene.environment = env.texture; scene.environmentIntensity = 0.3;
  const back = new THREE.Vector3();
  scene.onBeforeRender = (r, s, cam) => {
    const q = cam.quaternion;
    key.position.set(200, 300, 150).applyQuaternion(q); fill.position.set(-200, 100, -150).applyQuaternion(q);
    back.set(0, 0, 1).applyQuaternion(q); scene.environmentRotation.y = Math.atan2(back.x, back.z);
    key.updateMatrixWorld(); fill.updateMatrixWorld();
  };
  return () => env.dispose();
}

function free(obj) {
  const seen = new Set(), drop = (x) => { if (x && !seen.has(x)) { seen.add(x); x.dispose(); if (x.isTexture) x.image?.close?.(); } };
  obj.traverse((o) => { drop(o.geometry); for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) drop(v); drop(m); } o.skeleton?.dispose(); });
}

/** Opens the file with every picture in it, centred and made one unit big. */
async function load(buf) {
  const { json: j, bin } = inspect(buf);
  for (const im of j.images || []) { // three.js goes on without a picture that will not open; a reviewer must not
    try {
      let blob;
      if (im.uri) blob = await (await fetch(im.uri)).blob();
      else { const v = j.bufferViews[im.bufferView]; blob = new Blob([new Uint8Array(buf, bin + (v.byteOffset || 0), v.byteLength)], { type: im.mimeType }); }
      if (!/webp|avif|png|jpeg/.test(blob.type)) throw new Error("kind");
      (await createImageBitmap(blob)).close();
    } catch { throw new Error("A picture inside the file is broken or of an unknown kind."); }
  }
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => (/^(data|blob):/.test(u) ? u : "data:,"));
  let model;
  try { model = (await new Promise((res, rej) => new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).parse(buf.slice(0), "", res, rej))).scene; }
  catch { throw new Error("This 3D file could not be opened."); }
  const wrap = new THREE.Group(); wrap.add(model); wrap.updateMatrixWorld(true);
  try {
    let tris = 0;
    model.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); if (o.isSkinnedMesh) o.frustumCulled = false; });
    if (tris > MAX_TRIS) throw new Error("The model has more than 1,000,000 triangles.");
    const box = new THREE.Box3().setFromObject(wrap, true), size = box.getSize(new THREE.Vector3()), big = Math.max(size.x, size.y, size.z);
    if (!(tris > 0) || box.isEmpty() || !(big > 0) || !Number.isFinite(big)) throw new Error("No 3D shape was found in that file.");
    model.position.sub(box.getCenter(new THREE.Vector3())); wrap.scale.setScalar(1 / big); wrap.updateMatrixWorld(true);
    return { group: wrap, half: size.multiplyScalar(0.5 / big), dispose: () => free(wrap) };
  } catch (e) { free(wrap); throw e; }
}

const direction = (i) => { const a = (i * Math.PI) / 4, t = (HEIGHT[i] * Math.PI) / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)); };
/** One distance for all eight views, so the box round the model fits in every one of them. */
function distance(half) {
  const k = Math.tan((FOV * Math.PI) / 360) * 0.92;
  let d = 0;
  for (let i = 0; i < 8; i++) {
    const dir = direction(i), right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right);
    for (let c = 0; c < 8; c++) {
      const p = new THREE.Vector3(c & 1 ? half.x : -half.x, c & 2 ? half.y : -half.y, c & 4 ? half.z : -half.z);
      d = Math.max(d, p.dot(dir) + Math.max(Math.abs(p.dot(right)), Math.abs(p.dot(up))) / k);
    }
  }
  return d;
}
/** A JPEG under the server's limit: quality 0.85, lowered step by step until it fits. */
function jpeg(canvas) {
  for (let q = 0.85; q > 0.04; q -= 0.1) {
    const b64 = canvas.toDataURL("image/jpeg", q).split(",")[1];
    if ((b64.length * 3) / 4 - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0) < MAX_PICTURE) return b64;
  }
  throw new Error("A picture could not be made small enough.");
}

async function take(buf) {
  const model = await load(buf);
  let renderer = null, dark = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0xd9d9d9, 1);
    const scene = new THREE.Scene();
    dark = light(renderer, scene); scene.add(model.group);
    const far = distance(model.half), cam = new THREE.PerspectiveCamera(FOV, 1, far / 100, far * 4), out = [];
    for (let i = 0; i < 8; i++) {
      cam.position.copy(direction(i)).multiplyScalar(far); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      renderer.render(scene, cam);
      if (renderer.getContext().isContextLost()) throw new Error("The graphics card stopped while taking the pictures. Try again.");
      out.push(jpeg(renderer.domElement));
    }
    return out;
  } finally { model.dispose(); dark?.(); if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } }
}
let line = Promise.resolve();
/** Eight JPEGs as base64, in the order of SIDES. One file at a time: a browser gives a page only a few drawing contexts. */
export function eightPictures(buf) {
  const run = line.then(() => take(buf));
  line = run.catch(() => undefined);
  return run;
}
