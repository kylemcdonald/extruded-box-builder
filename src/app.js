import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

// General-purpose extruded box builder.
// All geometry is authored in millimetres: 1 Three.js unit = 1 mm.

const NOMINAL = Object.freeze({ width: 300, depth: 400, extrusionLength: 500 });
const ALUMINUM_DENSITY = 2700; // kg/m³

// Four vertical 30-series T-slot posts carry the top and accept panel screws
// in roll-in T-nuts. Both center-bore ends use MISUMI's M8, 24 mm-deep end
// taps for the countersunk top screws and M8 threaded feet.
const CONNECTION = Object.freeze({
  slotDepth: 5,
  topHoleRadius: 4.5, // Ø9 mm normal clearance for M8
  topScrewLength: 20,
  topThreadDepth: 24,
  panelHoleRadius: 2.75, // M5 clearance
});

const params = {
  width: 300,
  depth: 400,
  extrusionLength: 500,
  topThickness: 6,
  panelThickness: 3,
  profileSize: 30,
  profileLinearMass: 0.9, // kg/m; replace with the selected 3030 vendor value
  footHeight: 10,
  panelBoltsPerEdge: 4,
  acmArealMass: 3.8,
};

function totalHeight() {
  return params.footHeight + params.extrusionLength + params.topThickness;
}

const state = {
  mode: 'assembled',
  packing: 'stacked',
  projection: 'perspective',
  explosion: 0.65,
  dimensions: true,
  wireframe: false,
  engineering: true,
  raw: false,
};

const viewport = document.querySelector('#viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe3e1);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewport.prepend(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(viewport.clientWidth, viewport.clientHeight);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.inset = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
viewport.append(labelRenderer.domElement);

const perspectiveCamera = new THREE.PerspectiveCamera(34, viewport.clientWidth / viewport.clientHeight, 1, 6000);
const orthoCamera = new THREE.OrthographicCamera(-500, 500, 500, -500, 1, 6000);
let camera = perspectiveCamera;
camera.position.set(760, 620, 820);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 245, 0);
controls.minDistance = 360;
controls.maxDistance = 2300;

scene.add(new THREE.HemisphereLight(0xffffff, 0x7a8582, 2.15));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
keyLight.position.set(500, 900, 550);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -800;
keyLight.shadow.camera.right = 800;
keyLight.shadow.camera.top = 900;
keyLight.shadow.camera.bottom = -500;
keyLight.shadow.camera.near = 100;
keyLight.shadow.camera.far = 2200;
keyLight.shadow.bias = -0.00025;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xcce1e3, 1.25);
fillLight.position.set(-650, 350, -500);
scene.add(fillLight);

const groundMaterial = new THREE.MeshStandardMaterial({ color: 0xd6dbd8, roughness: 0.96, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800), groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.8;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(1800, 36, 0xaeb8b5, 0xc8cfcc);
grid.position.y = -0.4;
grid.material.transparent = true;
grid.material.opacity = 0.23;
scene.add(grid);

let modelRoot = new THREE.Group();
let assembledRoot = new THREE.Group();
let packedRoot = new THREE.Group();
let dimensionRoot = new THREE.Group();
let engineeringRoot = new THREE.Group();
let materials = {};
let explodedItems = [];
let materialMeshes = [];
let packedEnvelope = { width: 0, height: 0, thickness: 0 };
let bomRows = [];
let extrusionProfileShapes = null;

scene.add(modelRoot);

function createMaterials() {
  materials = {
    panel: new THREE.MeshPhysicalMaterial({ color: 0xf4f3ef, roughness: 0.72, metalness: 0.04, clearcoat: 0.08 }),
    panelEdge: new THREE.MeshStandardMaterial({ color: 0x343c3d, roughness: 0.68, metalness: 0.12 }),
    top: new THREE.MeshStandardMaterial({ color: 0xf3f2ed, roughness: 0.5, metalness: 0.18 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0xa8b0b2, roughness: 0.34, metalness: 0.82 }),
    extrusion: new THREE.MeshStandardMaterial({ color: 0x8e999c, roughness: 0.34, metalness: 0.8 }),
    hardware: new THREE.MeshStandardMaterial({ color: 0x27363a, roughness: 0.3, metalness: 0.82 }),
    insert: new THREE.MeshStandardMaterial({ color: 0xb58a4c, roughness: 0.35, metalness: 0.7 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x202629, roughness: 0.92, metalness: 0 }),
    warning: new THREE.MeshStandardMaterial({ color: 0xef6f3b, emissive: 0x5a1704, emissiveIntensity: 0.28, roughness: 0.5 }),
    pouch: new THREE.MeshPhysicalMaterial({ color: 0x7f9398, transparent: true, opacity: 0.58, roughness: 0.7, depthWrite: false }),
  };
}

function tagMaterial(mesh, type) {
  mesh.userData.materialType = type;
  materialMeshes.push(mesh);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function topHolePositions() {
  // One M8 hole over the center of each 3030 post. At the nominal dimensions
  // the centers are 18 mm from both adjacent exterior edges: the configured
  // panel thickness plus half of the configured profile size.
  const inset = params.panelThickness + params.profileSize / 2;
  const holes = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      holes.push([sx * (params.width / 2 - inset), sz * (params.depth / 2 - inset), sx, sz]);
    }
  }
  return holes;
}

function createTopGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-params.width / 2, -params.depth / 2);
  shape.lineTo(-params.width / 2, params.depth / 2);
  shape.lineTo(params.width / 2, params.depth / 2);
  shape.lineTo(params.width / 2, -params.depth / 2);
  shape.closePath();

  for (const [x, z] of topHolePositions()) {
    const hole = new THREE.Path();
    hole.absellipse(x, -z, CONNECTION.topHoleRadius, CONNECTION.topHoleRadius, 0, Math.PI * 2, false);
    shape.holes.push(hole);
  }

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, params.topThickness),
    bevelEnabled: false,
    curveSegments: 24,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function createPanelGeometry(width, height, thickness) {
  const w = Math.max(0.1, width);
  const h = Math.max(0.1, height);
  const t = Math.max(0.1, thickness);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -h / 2);
  shape.lineTo(-w / 2, h / 2);
  shape.lineTo(w / 2, h / 2);
  shape.lineTo(w / 2, -h / 2);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -t / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function registerExploded(object, vector) {
  object.userData.basePosition = object.position.clone();
  object.userData.explodeVector = vector.clone();
  explodedItems.push(object);
}

function makeCssLabel(text, className = 'part-label') {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = text;
  return new CSS2DObject(element);
}

function addPanel(name, geometry, position, rotation, explodeVector) {
  const group = new THREE.Group();
  group.name = name;
  const mesh = tagMaterial(new THREE.Mesh(geometry, materials.panel), 'panel');
  mesh.rotation.set(rotation.x, rotation.y, rotation.z);
  group.add(mesh);
  group.position.copy(position);
  registerExploded(group, explodeVector);
  assembledRoot.add(group);
  return group;
}

function setCylinderAxis(mesh, axis) {
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
}

function addScrew(position, axis, outwardSign, explodeVector, topAttachment = false) {
  const group = new THREE.Group();
  group.position.copy(position);
  group.name = topAttachment ? 'm8x20-countersunk-top-screw' : 'm5x10-low-profile-button-head-panel-screw';
  group.userData.fastener = true;
  const headRadius = topAttachment ? 8 : 4.5;
  const headDepth = topAttachment ? 1.25 : 2.4;
  const shaftRadius = topAttachment ? 4.05 : 2.55;
  // The top uses a tapered countersunk head. Panel fasteners use a broad,
  // low-profile button head; the flat panel holes are not countersunk.
  const headGeometry = topAttachment
    ? new THREE.CylinderGeometry(headRadius, shaftRadius, headDepth, 20)
    : new THREE.CylinderGeometry(headRadius, headRadius, headDepth, 20);
  const head = tagMaterial(new THREE.Mesh(headGeometry, materials.hardware), 'hardware');
  setCylinderAxis(head, axis);
  const shaftLength = topAttachment ? CONNECTION.topScrewLength : params.panelThickness + CONNECTION.slotDepth + 2;
  const shaft = tagMaterial(new THREE.Mesh(new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLength, 14), materials.hardware), 'hardware');
  setCylinderAxis(shaft, axis);
  let insert;
  if (topAttachment) {
    // Simplified representation of the M8-tapped upper center bore.
    insert = tagMaterial(new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 14, 16), materials.insert), 'insert');
    setCylinderAxis(insert, axis);
  } else {
    const size = axis === 'x' ? [3, 10, 10] : [10, 10, 3];
    insert = tagMaterial(new THREE.Mesh(new THREE.BoxGeometry(...size), materials.insert), 'insert');
  }

  const setAxisPosition = (mesh, amount) => { mesh.position[axis] = amount; };
  setAxisPosition(head, topAttachment ? -outwardSign * headDepth / 2 : outwardSign * headDepth * 0.45);
  setAxisPosition(shaft, -outwardSign * shaftLength / 2);
  setAxisPosition(
    insert,
    -outwardSign * (topAttachment
      ? params.topThickness + 4
      : params.panelThickness + CONNECTION.slotDepth / 2),
  );
  group.add(head, shaft, insert);
  registerExploded(group, explodeVector);
  engineeringRoot.add(group);
  return group;
}

function cornerPostCenter(sx, sz) {
  const inset = params.panelThickness + params.profileSize / 2;
  return new THREE.Vector3(
    sx * (params.width / 2 - inset),
    0,
    sz * (params.depth / 2 - inset),
  );
}

async function loadExtrusionProfile() {
  const svg = await new SVGLoader().loadAsync('./data/3030.svg');
  const filledPath = svg.paths.find((path) => {
    const tagName = path.userData?.node?.tagName?.toLowerCase();
    const fill = path.userData?.style?.fill?.toLowerCase();
    return tagName === 'path' && fill !== '#fff' && fill !== '#ffffff' && fill !== 'white';
  }) || svg.paths[0];
  extrusionProfileShapes = filledPath ? SVGLoader.createShapes(filledPath) : null;
  if (!extrusionProfileShapes?.length) throw new Error('data/3030.svg does not contain a usable filled profile path.');
}

function createTSlotProfileGeometry(length) {
  if (!extrusionProfileShapes?.length) {
    throw new Error('The 3030 SVG profile has not loaded.');
  }
  const geometry = new THREE.ExtrudeGeometry(extrusionProfileShapes, {
    depth: Math.max(0.1, length),
    bevelEnabled: false,
    curveSegments: 18,
  });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const sourceWidth = Math.max(0.001, bounds.max.x - bounds.min.x);
  const sourceHeight = Math.max(0.001, bounds.max.y - bounds.min.y);
  const centerX = (bounds.min.x + bounds.max.x) / 2;
  const centerY = (bounds.min.y + bounds.max.y) / 2;
  geometry.translate(-centerX, -centerY, 0);
  geometry.scale(params.profileSize / sourceWidth, params.profileSize / sourceHeight, 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function addCornerPost(sx, sz, profileLength, profileBottom) {
  const group = new THREE.Group();
  group.name = `corner-3030-post-${sx}-${sz}`;
  const center = cornerPostCenter(sx, sz);
  const profile = tagMaterial(
    new THREE.Mesh(createTSlotProfileGeometry(profileLength), materials.extrusion),
    'extrusion',
  );
  profile.position.set(center.x, profileBottom, center.z);
  group.add(profile);
  registerExploded(group, new THREE.Vector3(-sx * 16, 0, -sz * 16));
  assembledRoot.add(group);
  return group;
}

function addDirectPostConnections(sx, sz, topBottom) {
  const center = cornerPostCenter(sx, sz);
  const postVector = new THREE.Vector3(-sx * 16, 0, -sz * 16);

  // The top plate bears directly on the square-cut extrusion end. An M8 × 20
  // countersunk screw engages approximately 14 mm of the 24 mm-deep end tap.
  addScrew(new THREE.Vector3(center.x, totalHeight(), center.z), 'y', 1, new THREE.Vector3(0, 205, 0), true);

  // The foot's M8 stud threads directly into the tapped lower center bore.
  const footGroup = new THREE.Group();
  footGroup.name = `threaded-rubber-foot-${sx}-${sz}`;
  const footHeight = Math.max(0.1, params.footHeight);
  const foot = tagMaterial(new THREE.Mesh(new THREE.CylinderGeometry(11, 10.2, footHeight, 24), materials.rubber), 'rubber');
  foot.position.set(center.x, footHeight / 2, center.z);
  const stud = tagMaterial(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 12, 16), materials.hardware), 'hardware');
  stud.position.set(center.x, params.footHeight + 6, center.z);
  footGroup.add(foot, stud);
  assembledRoot.add(footGroup);
  registerExploded(footGroup, new THREE.Vector3(sx * 12, -16, sz * 12));

  if (sx === 1 && sz === 1) {
    const topLabel = makeCssLabel('M8 × 20 TOP SCREW · M8 × 24 TAPPED BORE', 'part-label');
    topLabel.position.set(center.x, topBottom - 24, center.z);
    engineeringRoot.add(topLabel);
    registerExploded(topLabel, postVector);
    const bottomLabel = makeCssLabel('M8 FOOT STUD · M8 × 24 TAPPED BORE', 'part-label');
    bottomLabel.position.set(center.x, params.footHeight + 32, center.z);
    engineeringRoot.add(bottomLabel);
    registerExploded(bottomLabel, postVector);
  }
}

function panelHoleLevels(panelHeight) {
  const count = Math.max(1, Math.round(params.panelBoltsPerEdge));
  if (count === 1) return [panelHeight / 2];
  const yMin = Math.min(48, panelHeight * 0.12);
  const yMax = panelHeight - Math.min(46, panelHeight * 0.12);
  return Array.from({ length: count }, (_, i) => yMin + (yMax - yMin) * i / (count - 1));
}

function addPanelFasteners(bodyBottom, bodyHeight) {
  const longYLevels = panelHoleLevels(bodyHeight).map((y) => bodyBottom + y);
  const sideYLevels = panelHoleLevels(bodyHeight).map((y) => bodyBottom + y);
  const center = cornerPostCenter(1, 1);
  const xAtPost = Math.abs(center.x);
  const zAtPost = Math.abs(center.z);

  // Every panel screw enters a roll-in T-nut in the post slot. The short and
  // long panel schedules are independent and reused by both fabrication exporters.
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      for (const y of longYLevels) {
        addScrew(
          new THREE.Vector3(sx * xAtPost, y, sz * params.depth / 2),
          'z', sz,
          new THREE.Vector3(0, 0, sz * 178),
        );
      }
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      sideYLevels.forEach((y) => {
        addScrew(
          new THREE.Vector3(sx * params.width / 2, y, sz * zAtPost),
          'x', sx,
          new THREE.Vector3(sx * 198, 0, 0),
        );
      });
    }
  }
}

function lineBetween(a, b, material) {
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), material);
}

function dimensionLine(a, b, text, labelPosition, extensionA = null, extensionB = null) {
  const material = new THREE.LineBasicMaterial({ color: 0x526367, transparent: true, opacity: 0.72, depthTest: false });
  const group = new THREE.Group();
  group.add(lineBetween(a, b, material));
  if (extensionA) group.add(lineBetween(a, extensionA, material));
  if (extensionB) group.add(lineBetween(b, extensionB, material));
  const tick = 7;
  const axis = a.x !== b.x ? 'x' : a.y !== b.y ? 'y' : 'z';
  if (axis === 'x') {
    group.add(lineBetween(a.clone().add(new THREE.Vector3(0, -tick, 0)), a.clone().add(new THREE.Vector3(0, tick, 0)), material));
    group.add(lineBetween(b.clone().add(new THREE.Vector3(0, -tick, 0)), b.clone().add(new THREE.Vector3(0, tick, 0)), material));
  } else if (axis === 'y') {
    group.add(lineBetween(a.clone().add(new THREE.Vector3(-tick, 0, 0)), a.clone().add(new THREE.Vector3(tick, 0, 0)), material));
    group.add(lineBetween(b.clone().add(new THREE.Vector3(-tick, 0, 0)), b.clone().add(new THREE.Vector3(tick, 0, 0)), material));
  } else {
    group.add(lineBetween(a.clone().add(new THREE.Vector3(-tick, 0, 0)), a.clone().add(new THREE.Vector3(tick, 0, 0)), material));
    group.add(lineBetween(b.clone().add(new THREE.Vector3(-tick, 0, 0)), b.clone().add(new THREE.Vector3(tick, 0, 0)), material));
  }
  const label = makeCssLabel(text, 'dimension-label');
  label.position.copy(labelPosition);
  group.add(label);
  group.renderOrder = 10;
  dimensionRoot.add(group);
}

function buildDimensions() {
  const w = params.width;
  const d = params.depth;
  const h = totalHeight();
  dimensionLine(
    new THREE.Vector3(-w / 2, 25, d / 2 + 52),
    new THREE.Vector3(w / 2, 25, d / 2 + 52),
    `${format(w)} mm`,
    new THREE.Vector3(0, 25, d / 2 + 52),
    new THREE.Vector3(-w / 2, 25, d / 2),
    new THREE.Vector3(w / 2, 25, d / 2),
  );
  dimensionLine(
    new THREE.Vector3(w / 2 + 58, 25, -d / 2),
    new THREE.Vector3(w / 2 + 58, 25, d / 2),
    `${format(d)} mm`,
    new THREE.Vector3(w / 2 + 58, 25, 0),
    new THREE.Vector3(w / 2, 25, -d / 2),
    new THREE.Vector3(w / 2, 25, d / 2),
  );
  dimensionLine(
    new THREE.Vector3(-w / 2 - 54, 0, -d / 2),
    new THREE.Vector3(-w / 2 - 54, h, -d / 2),
    `${format(h)} mm`,
    new THREE.Vector3(-w / 2 - 54, h / 2, -d / 2),
    new THREE.Vector3(-w / 2, 0, -d / 2),
    new THREE.Vector3(-w / 2, h, -d / 2),
  );
}

function makePackedPanel(name, geometry, y, labelText) {
  const mesh = tagMaterial(new THREE.Mesh(geometry, materials.panel), 'panel');
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.name = name;
  packedRoot.add(mesh);
  const label = makeCssLabel(labelText, 'part-label');
  label.position.set(0, y + params.panelThickness / 2 + 2, 0);
  packedRoot.add(label);
}

function addPackedProfile(baseX, baseY, zLength) {
  const profile = tagMaterial(
    new THREE.Mesh(createTSlotProfileGeometry(zLength), materials.extrusion),
    'extrusion',
  );
  profile.rotation.x = Math.PI / 2;
  profile.position.set(baseX, baseY + params.profileSize / 2, -zLength / 2);
  packedRoot.add(profile);
}

function buildPackedView(bodyHeight, sideWidth, profileLength) {
  const topGeometry = createTopGeometry();
  const top = tagMaterial(new THREE.Mesh(topGeometry, materials.top), 'top');
  top.position.y = 0;
  top.name = 'packed-top-plate';
  packedRoot.add(top);

  let layerTop = params.topThickness;
  const fullPanelGeometry = createPanelGeometry(params.width, bodyHeight, params.panelThickness, false);
  makePackedPanel('packed-front', fullPanelGeometry.clone(), layerTop + params.panelThickness / 2, `FRONT · ${format(params.width)} × extrusion length`);
  layerTop += params.panelThickness;
  makePackedPanel('packed-rear', fullPanelGeometry.clone(), layerTop + params.panelThickness / 2, 'REAR');
  layerTop += params.panelThickness;

  const sideGeometry = createPanelGeometry(
    sideWidth,
    bodyHeight,
    params.panelThickness,
  );
  makePackedPanel('packed-left', sideGeometry.clone(), layerTop + params.panelThickness / 2, 'LEFT / RIGHT');
  layerTop += params.panelThickness;
  makePackedPanel('packed-right', sideGeometry.clone(), layerTop + params.panelThickness / 2, 'SIDE PANEL PAIR');
  layerTop += params.panelThickness;

  if (state.packing === 'stacked') {
    // Four square profiles cannot nest. Laying them side-by-side on the panel
    // face keeps the largest panel footprint but adds a full profile layer.
    for (let i = 0; i < 4; i++) {
      addPackedProfile((i - 1.5) * params.profileSize, layerTop, profileLength);
    }
  } else {
    // Beside-stack study: minimum footprint growth is one profile width. The
    // other three profiles stack vertically because square 3030 cannot nest.
    for (let i = 0; i < 4; i++) {
      addPackedProfile(params.width / 2 + params.profileSize / 2, i * params.profileSize, profileLength);
    }
  }

  // Feet, T-nuts, screws, and small service tools are represented by one extra
  // parts box. Individual feet are intentionally omitted from the packed view.
  const pouchWidth = 100;
  const pouchDepth = 80;
  const pouchHeight = 18;
  const pouchX = -params.width / 2 + pouchWidth / 2 + 10;
  const pouchZ = params.depth / 2 - pouchDepth / 2 - 10;
  const pouch = tagMaterial(new THREE.Mesh(new THREE.BoxGeometry(pouchWidth, pouchHeight, pouchDepth), materials.pouch), 'pouch');
  pouch.position.set(pouchX, layerTop + pouchHeight / 2, pouchZ);
  packedRoot.add(pouch);
  const pouchLabel = makeCssLabel(
    `EXTRA PARTS + FEET · ${pouchWidth} × ${pouchDepth} × ${format(pouchHeight)}`,
    'part-label',
  );
  pouchLabel.position.set(pouchX, layerTop + pouchHeight + 4, pouchZ);
  packedRoot.add(pouchLabel);
  const profileLabel = makeCssLabel(
    state.packing === 'stacked'
      ? 'A · four 3030 posts on panel stack'
      : 'B · four 3030 posts beside stack',
    'part-label provisional',
  );
  profileLabel.position.set(
    state.packing === 'stacked' ? 0 : params.width / 2 + params.profileSize / 2,
    Math.max(layerTop + 38, 54),
    -profileLength / 2 + 28,
  );
  packedRoot.add(profileLabel);

  packedRoot.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(packedRoot);
  const size = bounds.getSize(new THREE.Vector3());
  packedEnvelope = {
    width: Number(size.x.toFixed(3)),
    height: Number(size.z.toFixed(3)),
    thickness: Number(size.y.toFixed(3)),
  };
}

function disposeObject(root) {
  root.traverse((object) => {
    if (object.isCSS2DObject) object.element.remove();
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => material.dispose());
    }
  });
}

function buildModel() {
  disposeObject(modelRoot);
  scene.remove(modelRoot);
  modelRoot = new THREE.Group();
  assembledRoot = new THREE.Group();
  packedRoot = new THREE.Group();
  dimensionRoot = new THREE.Group();
  engineeringRoot = new THREE.Group();
  explodedItems = [];
  materialMeshes = [];
  scene.add(modelRoot);
  modelRoot.add(assembledRoot, packedRoot, dimensionRoot);
  assembledRoot.add(engineeringRoot);
  createMaterials();

  const topBottom = params.footHeight + params.extrusionLength;
  const bodyBottom = params.footHeight;
  const bodyHeight = Math.max(0.1, params.extrusionLength);
  const profileBottom = bodyBottom;
  const profileLength = params.extrusionLength;
  const sideWidth = params.depth - 2 * params.panelThickness;

  const topGroup = new THREE.Group();
  topGroup.name = 'top-plate-6061';
  const top = tagMaterial(new THREE.Mesh(createTopGeometry(), materials.top), 'top');
  topGroup.add(top);
  topGroup.position.y = topBottom;
  registerExploded(topGroup, new THREE.Vector3(0, 160, 0));
  assembledRoot.add(topGroup);

  addPanel(
    'front-panel',
    createPanelGeometry(params.width, bodyHeight, params.panelThickness),
    new THREE.Vector3(0, bodyBottom + bodyHeight / 2, params.depth / 2 - params.panelThickness / 2),
    new THREE.Euler(0, 0, 0),
    new THREE.Vector3(0, 0, 142),
  );
  addPanel(
    'rear-panel',
    createPanelGeometry(params.width, bodyHeight, params.panelThickness),
    new THREE.Vector3(0, bodyBottom + bodyHeight / 2, -params.depth / 2 + params.panelThickness / 2),
    new THREE.Euler(0, 0, 0),
    new THREE.Vector3(0, 0, -142),
  );

  for (const sx of [-1, 1]) {
    addPanel(
      sx < 0 ? 'left-panel' : 'right-panel',
      createPanelGeometry(sideWidth, bodyHeight, params.panelThickness),
      new THREE.Vector3(sx * (params.width / 2 - params.panelThickness / 2), bodyBottom + bodyHeight / 2, 0),
      new THREE.Euler(0, Math.PI / 2, 0),
      new THREE.Vector3(sx * 162, 0, 0),
    );
  }

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCornerPost(sx, sz, profileLength, profileBottom);
      addDirectPostConnections(sx, sz, topBottom);
    }
  }

  addPanelFasteners(bodyBottom, bodyHeight);
  buildDimensions();
  buildPackedView(bodyHeight, sideWidth, profileLength);

  updatePresentation();
  calculateBom(bodyHeight, sideWidth, profileLength);
  updateInterface(bodyHeight, sideWidth, profileLength);
}

function updateExplosion() {
  const amount = state.mode === 'exploded' ? state.explosion : 0;
  for (const object of explodedItems) {
    object.position.copy(object.userData.basePosition).addScaledVector(object.userData.explodeVector, amount);
  }
}

function updatePresentation() {
  const isPacked = state.mode === 'packed';
  assembledRoot.visible = !isPacked;
  packedRoot.visible = isPacked;
  dimensionRoot.visible = state.dimensions && !isPacked;
  engineeringRoot.visible = state.engineering && !isPacked;
  document.querySelector('#height-stack').classList.toggle('hidden', isPacked);
  document.querySelector('#packed-readout').classList.toggle('hidden', !isPacked);

  for (const mesh of materialMeshes) {
    const type = mesh.userData.materialType;
    if (type === 'panel') {
      mesh.material = materials.panel;
      mesh.material.color.set(state.raw ? 0xc7ccca : 0xf4f3ef);
      mesh.material.metalness = state.raw ? 0.34 : 0.04;
      mesh.material.transparent = false;
      mesh.material.opacity = 1;
      mesh.material.depthWrite = true;
    } else if (type === 'top') {
      mesh.material = state.raw ? materials.aluminum : materials.top;
    }
  }
  Object.values(materials).forEach((material) => {
    if ('wireframe' in material) material.wireframe = state.wireframe;
  });
  updateExplosion();
}

function mm3ToM3(volume) { return volume / 1e9; }
function kgFromAluminum(volume) { return mm3ToM3(volume) * ALUMINUM_DENSITY; }

function calculateBom(bodyHeight, sideWidth, profileLength) {
  const holeArea = 4 * Math.PI * CONNECTION.topHoleRadius ** 2;
  const topVolume = Math.max(0, params.width * params.depth - holeArea) * params.topThickness;
  const frontArea = Math.max(0, params.width * bodyHeight);
  const sideArea = Math.max(0, sideWidth * bodyHeight);
  const frontVolume = frontArea * params.panelThickness;
  const sideVolume = Math.max(0, sideArea) * params.panelThickness;
  const profileMass = Math.max(0, params.profileLinearMass * profileLength / 1000 * 4);
  const profileVolume = profileMass / ALUMINUM_DENSITY * 1e9;
  const footVolume = Math.PI * 11 ** 2 * params.footHeight;
  const frontMassEach = frontArea / 1e6 * params.acmArealMass;
  const sideMassEach = Math.max(0, sideArea) / 1e6 * params.acmArealMass;
  const panelFastenerCount = Math.max(1, Math.round(params.panelBoltsPerEdge)) * 8;

  bomRows = [
    { name: 'Load-bearing top plate', qty: 1, material: '6061 aluminum', dimensions: `${format(params.width)} × ${format(params.depth)} × ${format(params.topThickness)} mm`, volumeMm3: topVolume, massKg: kgFromAluminum(topVolume) },
    { name: 'Front / rear panels', qty: 2, material: `${format(params.panelThickness)} mm ACM · ${format(params.acmArealMass, 1)} kg/m²`, dimensions: `${format(params.width)} × ${format(bodyHeight)} × ${format(params.panelThickness)} mm`, volumeMm3: frontVolume * 2, massKg: frontMassEach * 2 },
    { name: 'Left / right panels', qty: 2, material: `${format(params.panelThickness)} mm ACM · full height`, dimensions: `${format(sideWidth)} × ${format(bodyHeight)} × ${format(params.panelThickness)} mm`, volumeMm3: sideVolume * 2, massKg: sideMassEach * 2 },
    { name: '3030 vertical T-slot posts', qty: 4, material: `Aluminum extrusion · ${format(params.profileLinearMass, 2)} kg/m · M8 tapped both ends`, dimensions: `${format(params.profileSize)} × ${format(params.profileSize)} × ${format(profileLength)} mm · M8 depth 24 both ends`, volumeMm3: profileVolume, massKg: profileMass },
    { name: 'Roll-in T-nuts', qty: panelFastenerCount, material: 'Zinc-plated steel · M5', dimensions: 'Panel fasteners only', volumeMm3: panelFastenerCount * 570, massKg: panelFastenerCount * 0.0045 },
    { name: 'Panel M5 screws', qty: panelFastenerCount, material: 'Steel', dimensions: `M5 × 10 low-profile button head hex socket · ${format(params.panelBoltsPerEdge, 0)} per panel edge`, volumeMm3: panelFastenerCount * 760, massKg: panelFastenerCount * 0.004 },
    { name: 'Top M8 screws', qty: 4, material: 'Steel', dimensions: 'M8 × 20 countersunk · 14 mm nominal engagement', volumeMm3: 4 * 1800, massKg: 4 * 0.014 },
    { name: 'Threaded rubber feet', qty: 4, material: 'Rubber + steel M8 stud', dimensions: `Ø22 × ${format(params.footHeight)} mm · direct into lower post tap`, volumeMm3: footVolume * 4, massKg: 0.06 },
  ];
  const total = bomRows.reduce((sum, row) => sum + row.massKg, 0);
  document.querySelector('#total-weight').textContent = `${format(total, 2)} kg`;
  document.querySelector('#bom-total').textContent = `${format(total, 2)} kg`;
  const body = document.querySelector('#bom tbody');
  body.innerHTML = bomRows.map((row) => `
    <tr>
      <td>${row.name}<small>${row.material}<br>${format(row.volumeMm3 / 1e6, 3)} L volume</small></td>
      <td>${row.qty}</td>
      <td>${row.dimensions}</td>
      <td>${format(row.massKg, 2)} kg</td>
    </tr>`).join('');
}

function format(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(digits));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: digits });
}

function engineeringChecks(bodyHeight, sideWidth, profileLength) {
  const checks = [];
  const add = (severity, text) => checks.push({ severity, text });

  add(
    params.width > 0 && params.depth > 0 ? 'pass' : 'error',
    `Assembled exterior is ${format(params.width)} × ${format(params.depth)} × ${format(totalHeight())} mm.`,
  );

  const validStack = params.footHeight >= 0 && params.topThickness > 0 && bodyHeight > 0 && profileLength > 0;
  add(
    validStack ? 'pass' : 'error',
    validStack
      ? `Height stack resolves: ${format(params.footHeight)} feet + ${format(params.extrusionLength)} extrusion + ${format(params.topThickness)} top = ${format(totalHeight())} mm.`
      : 'Height stack is invalid; extrusion length and top thickness must be positive.',
  );

  add(
    'pass',
    `Packed envelope is ${format(packedEnvelope.width)} × ${format(packedEnvelope.height)} × ${format(packedEnvelope.thickness)} mm, including the extra-parts box.`,
  );

  const profileFits = params.profileSize > 0
    && params.profileSize + 2 * params.panelThickness < Math.min(params.width, params.depth);
  add(
    profileFits ? (Math.abs(params.profileSize - 30) < 0.01 ? 'pass' : 'warn') : 'error',
    !profileFits
      ? 'The selected T-slot profile does not fit inside the panel shell.'
      : Math.abs(params.profileSize - 30) < 0.01
        ? 'Four 30 × 30 mm posts align the panel screws and top holes with roll-in T-nuts.'
        : `Profile size is ${format(params.profileSize)} mm; this is no longer a standard 3030 configuration.`,
  );

  add(
    'pass',
    'No side drilling is modeled: panel screws enter roll-in T-nuts; the top screws and feet use the tapped center bores.',
  );

  const panelRows = panelHoleLevels(bodyHeight);
  const maxPanelSpacing = panelRows.length > 1 ? panelRows[1] - panelRows[0] : bodyHeight;
  add(
    params.panelBoltsPerEdge >= 2 ? 'warn' : 'error',
    `${format(params.panelBoltsPerEdge, 0)} M5 × 10 fasteners per vertical panel edge give approximately ${format(maxPanelSpacing)} mm row spacing; verify panel bearing and box racking for the intended load.`,
  );

  add('warn', 'Confirm each post has the specified M8 × 24 mm tap at both ends and leaves all four post ends square and coplanar.');
  add('warn', 'Confirm the selected M8 foot-stud length cannot bottom in the 24 mm lower tap before the rubber foot seats.');
  add('warn', 'The top plate bears directly on four post ends; validate plate deflection and local bearing for the intended load.');
  return checks;
}

function updateInterface(bodyHeight, sideWidth, profileLength) {
  document.querySelector('#assembled-size').textContent = `${format(params.width)} × ${format(params.depth)} × ${format(totalHeight())}`;
  document.querySelector('#computed-height').textContent = `${format(totalHeight())} mm`;
  document.querySelector('#side-width').textContent = `${format(sideWidth)} mm`;
  document.querySelector('#profile-length').textContent = `${format(profileLength)} mm`;
  document.querySelector('#stack-top').textContent = `${format(params.topThickness)} mm`;
  document.querySelector('#stack-body').textContent = `${format(bodyHeight)} mm`;
  document.querySelector('#stack-foot').textContent = `${format(params.footHeight)} mm`;
  document.querySelector('#stack-total').textContent = `${format(totalHeight())} mm`;
  const stackParts = [params.footHeight, bodyHeight, params.topThickness];
  document.querySelectorAll('.stack-bar i').forEach((element, index) => {
    element.style.width = `${Math.max(1.5, stackParts[index] / Math.max(1, totalHeight()) * 100)}%`;
  });

  const packName = state.packing === 'stacked' ? 'A · ON STACK' : 'B · BESIDE';
  document.querySelector('#pack-name').textContent = packName;
  document.querySelector('#pack-dimensions').textContent = `${format(packedEnvelope.width)} × ${format(packedEnvelope.height)} × ${format(packedEnvelope.thickness)} mm`;

  const checks = engineeringChecks(bodyHeight, sideWidth, profileLength);
  const issues = checks.filter((check) => check.severity !== 'pass').length;
  const count = document.querySelector('#check-count');
  count.textContent = issues;
  count.classList.toggle('warning', issues > 0);
  document.querySelector('#checks').innerHTML = checks.map((check) => (
    `<div class="check ${check.severity === 'pass' ? '' : check.severity}">${check.text}</div>`
  )).join('');
}

const controlDefinitions = {
  primary: [
    ['width', 'Overall width', 'mm', 200, 800, 1],
    ['depth', 'Overall depth', 'mm', 200, 800, 1],
    ['extrusionLength', 'Extrusion length', 'mm', 100, 1200, 1],
    ['topThickness', 'Top thickness', 'mm', 2, 20, 0.5],
    ['panelThickness', 'Panel thickness', 'mm', 1, 10, 0.5],
  ],
  structure: [
    ['profileSize', 'T-slot profile size', 'mm', 20, 40, 1],
    ['profileLinearMass', 'Profile linear mass', 'kg/m', 0.3, 2.5, 0.05],
    ['footHeight', 'Foot height', 'mm', 0, 20, 1],
    ['panelBoltsPerEdge', 'Side bolts per panel edge', 'qty', 1, 20, 1],
  ],
};

function populateControls(containerSelector, definitions) {
  const container = document.querySelector(containerSelector);
  for (const [key, label, unit, min, max, step] of definitions) {
    const wrapper = document.createElement('label');
    wrapper.className = 'field';
    wrapper.innerHTML = `<span>${label}</span><span class="unit-input"><input type="number" data-param="${key}" value="${params[key]}" min="${min}" max="${max}" step="${step}" /><i>${unit}</i></span>`;
    container.append(wrapper);
  }
}

populateControls('#primary-controls', controlDefinitions.primary);
populateControls('#structure-controls', controlDefinitions.structure);

let buildQueued = false;
function queueBuild() {
  if (buildQueued) return;
  buildQueued = true;
  requestAnimationFrame(() => {
    buildQueued = false;
    buildModel();
  });
}

document.querySelectorAll('[data-param]').forEach((input) => {
  input.addEventListener('change', () => {
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;
    const normalized = input.dataset.param === 'panelBoltsPerEdge' ? Math.max(1, Math.round(value)) : value;
    params[input.dataset.param] = normalized;
    input.value = String(normalized);
    queueBuild();
  });
});

document.querySelector('#acm-density').addEventListener('change', (event) => {
  const value = Number(event.target.value);
  if (Number.isFinite(value)) {
    params.acmArealMass = value;
    queueBuild();
  }
});

const toggleBindings = [
  ['#dimensions-toggle', 'dimensions'],
  ['#wireframe-toggle', 'wireframe'],
  ['#engineering-toggle', 'engineering'],
  ['#raw-toggle', 'raw'],
];
for (const [selector, key] of toggleBindings) {
  document.querySelector(selector).addEventListener('change', (event) => {
    state[key] = event.target.checked;
    updatePresentation();
  });
}

document.querySelector('#packing-arrangement').addEventListener('change', (event) => {
  state.packing = event.target.value;
  queueBuild();
});
document.querySelector('#explosion').addEventListener('input', (event) => {
  state.explosion = Number(event.target.value);
  document.querySelector('#explosion-output').textContent = `${Math.round(state.explosion * 100)}%`;
  updateExplosion();
});

function setMode(mode, moveCamera = true) {
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === mode);
  });
  updatePresentation();
  if (moveCamera) setCameraPreset('iso');
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});

function modelExtent() {
  if (state.mode === 'packed') {
    return Math.max(packedEnvelope.width, packedEnvelope.height, 200);
  }
  const explodedAllowance = state.mode === 'exploded' ? 360 : 80;
  return Math.max(params.width, params.depth, totalHeight()) + explodedAllowance;
}

function updateOrthoFrustum() {
  const aspect = Math.max(0.2, viewport.clientWidth / Math.max(1, viewport.clientHeight));
  const vertical = modelExtent() * 1.35;
  orthoCamera.left = -vertical * aspect / 2;
  orthoCamera.right = vertical * aspect / 2;
  orthoCamera.top = vertical / 2;
  orthoCamera.bottom = -vertical / 2;
  orthoCamera.updateProjectionMatrix();
}

function setProjection(type) {
  const oldCamera = camera;
  state.projection = type;
  camera = type === 'orthographic' ? orthoCamera : perspectiveCamera;
  camera.position.copy(oldCamera.position);
  camera.quaternion.copy(oldCamera.quaternion);
  updateOrthoFrustum();
  controls.object = camera;
  controls.update();
  document.querySelector('#projection-toggle').textContent = type === 'orthographic' ? 'Orthographic' : 'Perspective';
}

function setCameraPreset(name) {
  const packed = state.mode === 'packed';
  const exploded = state.mode === 'exploded';
  const h = totalHeight();
  const extent = modelExtent();
  const target = packed
    ? new THREE.Vector3(0, Math.max(14, packedEnvelope.thickness / 2), 0)
    : exploded
      ? new THREE.Vector3(0, h * 0.57, 0)
      : new THREE.Vector3(0, h * 0.52, 0);
  const distance = extent * 1.9;
  const positions = {
    iso: packed
      ? new THREE.Vector3(extent * 1.05, extent, extent * 1.1)
      : exploded
        ? new THREE.Vector3(extent * 1.2, h * 1.25, extent * 1.3)
        : new THREE.Vector3(extent * 1.1, h * 1.05, extent * 1.2),
    front: new THREE.Vector3(0, packed ? extent * 0.2 : h * 0.52, distance),
    side: new THREE.Vector3(distance, packed ? extent * 0.2 : h * 0.52, 0),
    top: new THREE.Vector3(0, distance, 0.01),
  };
  camera.position.copy(positions[name] || positions.iso);
  controls.target.copy(target);
  camera.lookAt(target);
  controls.update();
  document.querySelectorAll('[data-camera]').forEach((button) => {
    button.classList.toggle('active', button.dataset.camera === name);
  });
}

document.querySelectorAll('[data-camera]').forEach((button) => {
  button.addEventListener('click', () => setCameraPreset(button.dataset.camera));
});
document.querySelector('#projection-toggle').addEventListener('click', () => {
  setProjection(state.projection === 'perspective' ? 'orthographic' : 'perspective');
});
document.querySelector('#reset-view').addEventListener('click', () => setCameraPreset('iso'));

function getModelData() {
  const topBottom = params.footHeight + params.extrusionLength;
  const bodyHeight = params.extrusionLength;
  const profileBottomY = params.footHeight;
  const profileTopY = topBottom;
  const profileLength = params.extrusionLength;
  const sideWidth = params.depth - 2 * params.panelThickness;
  const panelFastenerCount = Math.max(1, Math.round(params.panelBoltsPerEdge)) * 8;
  return {
    project: 'Extruded Box Builder',
    revision: '1.0.0',
    units: 'mm',
    coordinateSystem: { x: 'width', y: 'vertical', z: 'depth', origin: 'center of box floor' },
    defaults: { ...NOMINAL },
    parameters: { ...params },
    configuration: {
      cornerStructure: 'four vertical 3030 T-slot posts',
      extrusionProfileSource: 'data/3030.svg filled path; circle elements omitted from visualization',
      extrusionFastening: 'M5 roll-in T-nuts with M5 × 10 low-profile button head hex socket screws for panels; post center bores tapped M8 × 24 mm at both ends',
      panelAttachment: `${panelFastenerCount} M5 × 10 low-profile button head hex socket screws through non-countersunk panels into roll-in T-nuts`,
      profilePackingArrangement: state.packing,
      packedExtraParts: 'feet, T-nuts, screws, and small service tools inside one extra-parts box',
      topAttachment: 'four M8 × 20 countersunk screws; 14 mm nominal engagement in M8 × 24 mm upper post taps',
      footAttachment: 'four M8 foot studs directly into M8 × 24 mm lower post taps',
    },
    derived: {
      totalHeight: totalHeight(),
      topUpperY: totalHeight(),
      topLowerY: topBottom,
      bodyBottomY: params.footHeight,
      bodyHeight,
      cornerPosts: { quantity: 4, profile: `${format(params.profileSize)} × ${format(params.profileSize)}`, bottomY: profileBottomY, topY: profileTopY, length: profileLength, linearMassKgM: params.profileLinearMass, centerBoreThread: 'M8 depth 24 mm both ends' },
      frontRearPanel: { width: params.width, height: bodyHeight, thickness: params.panelThickness },
      leftRightPanel: { width: sideWidth, height: bodyHeight, thickness: params.panelThickness },
      topPlate: { width: params.width, depth: params.depth, thickness: params.topThickness, m8CountersunkHoles: 4, m8ClearanceDiameter: 9, screw: 'M8 × 20 countersunk', nominalThreadEngagement: 14 },
      heightStack: { feet: params.footHeight, extrusion: params.extrusionLength, top: params.topThickness, total: totalHeight() },
      packedEnvelope: { ...packedEnvelope },
      dxfExports: ['top-plate', 'left-right-panel', 'front-rear-panel'],
      epsExports: ['top-plate', 'left-right-panel', 'front-rear-panel'],
    },
    densities: { aluminumKgM3: ALUMINUM_DENSITY, acmKgM2AtConfiguredThickness: params.acmArealMass },
    bom: bomRows.map((row) => ({
      partName: row.name,
      quantity: row.qty,
      material: row.material,
      dimensions: row.dimensions,
      estimatedVolumeMm3: Number(row.volumeMm3.toFixed(1)),
      estimatedWeightKg: Number(row.massKg.toFixed(4)),
    })),
    totalEstimatedWeightKg: Number(bomRows.reduce((sum, row) => sum + row.massKg, 0).toFixed(4)),
    checks: engineeringChecks(bodyHeight, sideWidth, profileLength).map((check) => ({ status: check.severity, message: check.text })),
    disclaimer: 'Design visualization only; not certified structural analysis.',
  };
}

function dxfValue(value) {
  return Number(value.toFixed(4));
}

function pushDxfPair(lines, code, value) {
  lines.push(String(code), String(value));
}

function pushDxfLine(lines, layer, x1, y1, x2, y2) {
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-7) return;
  pushDxfPair(lines, 0, 'LINE');
  pushDxfPair(lines, 8, layer);
  pushDxfPair(lines, 10, dxfValue(x1));
  pushDxfPair(lines, 20, dxfValue(y1));
  pushDxfPair(lines, 30, 0);
  pushDxfPair(lines, 11, dxfValue(x2));
  pushDxfPair(lines, 21, dxfValue(y2));
  pushDxfPair(lines, 31, 0);
}

function pushDxfClosedOutline(lines, layer, points) {
  for (let i = 0; i < points.length; i += 1) {
    const start = points[i];
    const end = points[(i + 1) % points.length];
    pushDxfLine(lines, layer, start[0], start[1], end[0], end[1]);
  }
}

function pushDxfCircle(lines, layer, x, y, radius) {
  pushDxfPair(lines, 0, 'CIRCLE');
  pushDxfPair(lines, 8, layer);
  pushDxfPair(lines, 10, dxfValue(x));
  pushDxfPair(lines, 20, dxfValue(y));
  pushDxfPair(lines, 30, 0);
  pushDxfPair(lines, 40, dxfValue(radius));
}

function pushDxfLayerTable(lines) {
  const layers = [
    ['0', 7],
    ['CUT_OUTER', 7],
    ['DRILL_M8_CLEARANCE', 3],
    ['DRILL_M5_CLEARANCE', 5],
  ];

  pushDxfPair(lines, 0, 'TABLE');
  pushDxfPair(lines, 2, 'LTYPE');
  pushDxfPair(lines, 70, 1);
  pushDxfPair(lines, 0, 'LTYPE');
  pushDxfPair(lines, 2, 'CONTINUOUS');
  pushDxfPair(lines, 70, 64);
  pushDxfPair(lines, 3, 'Solid line');
  pushDxfPair(lines, 72, 65);
  pushDxfPair(lines, 73, 0);
  pushDxfPair(lines, 40, 0);
  pushDxfPair(lines, 0, 'ENDTAB');

  pushDxfPair(lines, 0, 'TABLE');
  pushDxfPair(lines, 2, 'LAYER');
  pushDxfPair(lines, 70, layers.length);
  for (const [name, color] of layers) {
    pushDxfPair(lines, 0, 'LAYER');
    pushDxfPair(lines, 2, name);
    pushDxfPair(lines, 70, 0);
    pushDxfPair(lines, 62, color);
    pushDxfPair(lines, 6, 'CONTINUOUS');
  }
  pushDxfPair(lines, 0, 'ENDTAB');
}

function makeDxf(width, height, addEntities) {
  const lines = [];
  pushDxfPair(lines, 0, 'SECTION');
  pushDxfPair(lines, 2, 'HEADER');
  pushDxfPair(lines, 9, '$ACADVER');
  pushDxfPair(lines, 1, 'AC1009'); // AutoCAD R12 ASCII: broad CAM and Illustrator compatibility.
  pushDxfPair(lines, 9, '$DWGCODEPAGE');
  pushDxfPair(lines, 3, 'ANSI_1252');
  pushDxfPair(lines, 9, '$MEASUREMENT');
  pushDxfPair(lines, 70, 1); // Metric drawing. R12 predates $INSUNITS.
  pushDxfPair(lines, 9, '$INSUNITS');
  pushDxfPair(lines, 70, 4); // Millimetres for modern importers; legacy R12 readers safely ignore it.
  pushDxfPair(lines, 9, '$EXTMIN');
  pushDxfPair(lines, 10, 0);
  pushDxfPair(lines, 20, 0);
  pushDxfPair(lines, 30, 0);
  pushDxfPair(lines, 9, '$EXTMAX');
  pushDxfPair(lines, 10, dxfValue(width));
  pushDxfPair(lines, 20, dxfValue(height));
  pushDxfPair(lines, 30, 0);
  pushDxfPair(lines, 9, '$LIMMIN');
  pushDxfPair(lines, 10, 0);
  pushDxfPair(lines, 20, 0);
  pushDxfPair(lines, 9, '$LIMMAX');
  pushDxfPair(lines, 10, dxfValue(width));
  pushDxfPair(lines, 20, dxfValue(height));
  pushDxfPair(lines, 0, 'ENDSEC');

  pushDxfPair(lines, 0, 'SECTION');
  pushDxfPair(lines, 2, 'TABLES');
  pushDxfLayerTable(lines);
  pushDxfPair(lines, 0, 'ENDSEC');

  pushDxfPair(lines, 0, 'SECTION');
  pushDxfPair(lines, 2, 'BLOCKS');
  pushDxfPair(lines, 0, 'ENDSEC');

  pushDxfPair(lines, 0, 'SECTION');
  pushDxfPair(lines, 2, 'ENTITIES');
  addEntities(lines);
  pushDxfPair(lines, 0, 'ENDSEC');
  pushDxfPair(lines, 0, 'EOF');
  return `${lines.join('\r\n')}\r\n`;
}

function rectanglePoints(width, height) {
  return [[0, 0], [0, height], [width, height], [width, 0]];
}

function getFabricationDrawings() {
  const bodyHeight = Math.max(0.1, params.extrusionLength);
  const sideWidth = Math.max(0.1, params.depth - 2 * params.panelThickness);

  const topEntities = [
    { type: 'closedOutline', layer: 'CUT_OUTER', points: rectanglePoints(params.width, params.depth) },
  ];
  for (const [x, z] of topHolePositions()) {
    topEntities.push({
      type: 'circle',
      layer: 'DRILL_M8_CLEARANCE',
      x: params.width / 2 + x,
      y: params.depth / 2 + z,
      radius: CONNECTION.topHoleRadius,
    });
  }

  const longEntities = [
    { type: 'closedOutline', layer: 'CUT_OUTER', points: rectanglePoints(params.width, bodyHeight) },
  ];
  const longXInset = params.panelThickness + params.profileSize / 2;
  for (const x of [longXInset, params.width - longXInset]) {
    for (const y of panelHoleLevels(bodyHeight)) {
      longEntities.push({ type: 'circle', layer: 'DRILL_M5_CLEARANCE', x, y, radius: CONNECTION.panelHoleRadius });
    }
  }

  const shortEntities = [
    { type: 'closedOutline', layer: 'CUT_OUTER', points: rectanglePoints(sideWidth, bodyHeight) },
  ];
  const shortXInset = params.profileSize / 2;
  for (const x of [shortXInset, sideWidth - shortXInset]) {
    for (const y of panelHoleLevels(bodyHeight)) {
      shortEntities.push({ type: 'circle', layer: 'DRILL_M5_CLEARANCE', x, y, radius: CONNECTION.panelHoleRadius });
    }
  }

  return [
    { stem: 'extruded-box-top-plate', width: params.width, height: params.depth, entities: topEntities },
    { stem: 'extruded-box-left-right-panel', width: sideWidth, height: bodyHeight, entities: shortEntities },
    { stem: 'extruded-box-front-rear-panel', width: params.width, height: bodyHeight, entities: longEntities },
  ];
}

function pushDxfEntity(lines, entity) {
  if (entity.type === 'closedOutline') {
    pushDxfClosedOutline(lines, entity.layer, entity.points);
  } else if (entity.type === 'circle') {
    pushDxfCircle(lines, entity.layer, entity.x, entity.y, entity.radius);
  }
}

function getDxfFiles() {
  return getFabricationDrawings().map((drawing) => ({
    filename: `${drawing.stem}.dxf`,
    content: makeDxf(drawing.width, drawing.height, (lines) => {
      drawing.entities.forEach((entity) => pushDxfEntity(lines, entity));
    }),
  }));
}

function epsValue(value) {
  return Number(value.toFixed(5));
}

const EPS_POINTS_PER_MM = 72 / 25.4;

function epsPoint(mm) {
  return epsValue(mm * EPS_POINTS_PER_MM);
}

function pushEpsClosedOutline(lines, points) {
  if (!points.length) return;
  lines.push('newpath');
  lines.push(`${epsPoint(points[0][0])} ${epsPoint(points[0][1])} moveto`);
  for (let i = 1; i < points.length; i += 1) {
    lines.push(`${epsPoint(points[i][0])} ${epsPoint(points[i][1])} lineto`);
  }
  lines.push('closepath stroke');
}

function pushEpsCircle(lines, x, y, radius) {
  lines.push('newpath');
  lines.push(`${epsPoint(x)} ${epsPoint(y)} ${epsPoint(radius)} 0 360 arc`);
  lines.push('closepath stroke');
}

function epsLayerColor(layer) {
  const colors = {
    CUT_OUTER: '0 0 0',
    DRILL_M8_CLEARANCE: '0.1 0.55 0.2',
    DRILL_M5_CLEARANCE: '0.15 0.3 0.9',
  };
  return colors[layer] || '0 0 0';
}

function pushEpsEntity(lines, entity) {
  lines.push(`% Layer: ${entity.layer}`);
  lines.push(`${epsLayerColor(entity.layer)} setrgbcolor`);
  if (entity.type === 'closedOutline') {
    pushEpsClosedOutline(lines, entity.points);
  } else if (entity.type === 'circle') {
    pushEpsCircle(lines, entity.x, entity.y, entity.radius);
  }
}

function makeEps(drawing) {
  const widthPoints = drawing.width * EPS_POINTS_PER_MM;
  const heightPoints = drawing.height * EPS_POINTS_PER_MM;
  const lines = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%Title: ${drawing.stem}`,
    '%%Creator: Extruded Box Builder',
    `%%BoundingBox: 0 0 ${Math.ceil(widthPoints)} ${Math.ceil(heightPoints)}`,
    `%%HiResBoundingBox: 0 0 ${epsValue(widthPoints)} ${epsValue(heightPoints)}`,
    '%%DocumentData: Clean7Bit',
    '%%Pages: 1',
    '%%EndComments',
    'gsave',
    `${epsPoint(0.2)} setlinewidth`,
    '1 setlinejoin',
    '1 setlinecap',
  ];
  drawing.entities.forEach((entity) => pushEpsEntity(lines, entity));
  lines.push('grestore', '%%EOF', '');
  return lines.join('\n');
}

function getEpsFiles() {
  return getFabricationDrawings().map((drawing) => ({
    filename: `${drawing.stem}.eps`,
    content: makeEps(drawing),
  }));
}

function downloadTextFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 500);
}

document.querySelector('#download-json').addEventListener('click', () => {
  downloadTextFile(
    'extruded-box-builder-live.json',
    JSON.stringify(getModelData(), null, 2),
    'application/json',
  );
});

document.querySelector('#download-dxf').addEventListener('click', () => {
  // A single user gesture intentionally starts three file downloads. Browsers
  // may ask once for permission to allow multiple downloads from localhost.
  for (const file of getDxfFiles()) downloadTextFile(file.filename, file.content, 'application/dxf');
});

document.querySelector('#download-eps').addEventListener('click', () => {
  // EPS files use direct high-precision PostScript point coordinates so importers
  // cannot round a shared millimetre scale transform and distort hole spacing.
  for (const file of getEpsFiles()) downloadTextFile(file.filename, file.content, 'application/postscript');
});

const panel = document.querySelector('#controls');
const openPanel = document.querySelector('#open-panel');
document.querySelector('#collapse-panel').addEventListener('click', () => {
  panel.classList.add('hidden');
  openPanel.classList.remove('hidden');
  viewport.style.right = '0';
  requestAnimationFrame(onResize);
});
openPanel.addEventListener('click', () => {
  panel.classList.remove('hidden');
  panel.classList.add('open');
  openPanel.classList.add('hidden');
  viewport.style.right = '';
  requestAnimationFrame(onResize);
});

function onResize() {
  const width = Math.max(1, viewport.clientWidth);
  const height = Math.max(1, viewport.clientHeight);
  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
  perspectiveCamera.aspect = width / height;
  perspectiveCamera.updateProjectionMatrix();
  updateOrthoFrustum();
}
window.addEventListener('resize', onResize);

let lastTime = performance.now();
let frameCount = 0;
function animate(now) {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  frameCount++;
  if (now - lastTime > 1200) {
    document.querySelector('#fps').textContent = `${Math.round(frameCount * 1000 / (now - lastTime))} FPS · WEBGL`;
    lastTime = now;
    frameCount = 0;
  }
}

// Small public read-only/testing surface; useful when embedding the builder or
// validating exported values from an automated browser.
window.boxBuilderApp = {
  getModelData,
  getDxfFiles,
  getEpsFiles,
  setMode,
  get state() { return { ...state }; },
  get parameters() { return { ...params }; },
};

try {
  await loadExtrusionProfile();
  buildModel();
} catch (error) {
  const loading = document.querySelector('#loading');
  loading.textContent = `Unable to load the 3030 profile: ${error.message}`;
  loading.classList.add('error');
  throw error;
}
const query = new URLSearchParams(window.location.search);
if (['assembled', 'exploded', 'packed'].includes(query.get('view'))) setMode(query.get('view'), false);
if (query.get('projection') === 'orthographic') setProjection('orthographic');
setCameraPreset('iso');
requestAnimationFrame(() => {
  const loading = document.querySelector('#loading');
  loading.style.opacity = '0';
  setTimeout(() => loading.remove(), 400);
});
animate(performance.now());
