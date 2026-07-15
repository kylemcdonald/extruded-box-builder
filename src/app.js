import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

// Blind Self Portrait pedestal study
// All geometry is authored in millimetres: 1 Three.js unit = 1 mm.

const NOMINAL = Object.freeze({ width: 420, depth: 360, height: 516 });
const ALUMINUM_DENSITY = 2700; // kg/m³

// Four vertical 30-series T-slot posts carry the top and accept panel screws
// in roll-in T-nuts. Both center-bore ends use MISUMI's M8, 24 mm-deep end
// taps for the countersunk top screws and M8 threaded feet.
const CONNECTION = Object.freeze({
  slotWidth: 8,
  slotDepth: 5,
  topHoleRadius: 4.5, // Ø9 mm normal clearance for M8
  topScrewLength: 20,
  topThreadDepth: 24,
  panelHoleRadius: 2.75, // M5 clearance
});

const params = {
  width: 420,
  depth: 360,
  height: 516,
  topThickness: 6,
  panelThickness: 3,
  // Transcribed from the blue spline in the supplied v2 "modified-again"
  // top-plate DXF. The long axis runs along Z (pedestal depth), not X.
  slotWidth: 40,
  slotLength: 150,
  slotRadius: 20,
  slotX: 42,
  slotZ: 0,
  profileSize: 30,
  profileLinearMass: 0.9, // kg/m; replace with the selected 3030 vendor value
  footHeight: 10,
  cncWidth: 420,
  cncDepth: 360,
  cncHeight: 180,
  acmArealMass: 3.8,
};

const state = {
  mode: 'assembled',
  packing: 'stacked',
  projection: 'perspective',
  explosion: 0.65,
  dimensions: true,
  transparent: false,
  wireframe: false,
  engineering: true,
  raw: false,
  showCnc: true,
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
let cncRoot = new THREE.Group();
let materials = {};
let explodedItems = [];
let materialMeshes = [];
let packedEnvelope = { width: 0, height: 0, thickness: 0 };
let bomRows = [];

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
    cnc: new THREE.MeshPhysicalMaterial({ color: 0x438dc9, transparent: true, opacity: 0.2, roughness: 0.48, metalness: 0.05, depthWrite: false }),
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

function roundedRectPath(cx, cy, width, height, radius) {
  const x0 = cx - width / 2;
  const x1 = cx + width / 2;
  const y0 = cy - height / 2;
  const y1 = cy + height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const path = new THREE.Path();
  // Counter-clockwise path: opposite winding to the outer plate shape.
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
  path.closePath();
  return path;
}

function slotPlanDimensions() {
  const widthX = Math.max(0.1, params.slotWidth);
  const depthZ = Math.max(0.1, params.slotLength);
  return {
    widthX,
    depthZ,
    radius: Math.max(0, Math.min(params.slotRadius, widthX / 2, depthZ / 2)),
  };
}

function topHolePositions() {
  // One M8 hole over the center of each 3030 post. At the nominal dimensions
  // the centers are 18 mm from both adjacent exterior edges: 3 mm panel skin
  // plus half of the 30 mm profile.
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

  const slot = slotPlanDimensions();
  shape.holes.push(roundedRectPath(params.slotX, -params.slotZ, slot.widthX, slot.depthZ, slot.radius));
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
  // low-profile button head; their 3 mm Dibond holes are not countersunk.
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
  setAxisPosition(head, outwardSign * headDepth * 0.45);
  setAxisPosition(shaft, -outwardSign * shaftLength * 0.45);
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

function createTSlotProfileGeometry(length) {
  const size = Math.max(10, params.profileSize);
  const half = size / 2;
  const slotHalf = Math.min(CONNECTION.slotWidth / 2, half * 0.42);
  const slotDepth = Math.min(CONNECTION.slotDepth, half * 0.42);
  const inner = half - slotDepth;
  const points = [
    [-half, -half], [-slotHalf, -half], [-slotHalf, -inner], [slotHalf, -inner], [slotHalf, -half],
    [half, -half], [half, -slotHalf], [inner, -slotHalf], [inner, slotHalf], [half, slotHalf],
    [half, half], [slotHalf, half], [slotHalf, inner], [-slotHalf, inner], [-slotHalf, half],
    [-half, half], [-half, slotHalf], [-inner, slotHalf], [-inner, -slotHalf], [-half, -slotHalf],
  ];
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => shape.lineTo(x, y));
  shape.closePath();
  const centerBore = new THREE.Path();
  // Nominal Ø6.8 mm tap-drill bore for the M8 end threads. Confirm the selected
  // extrusion's end-tap option before ordering.
  centerBore.absellipse(0, 0, Math.min(3.4, size * 0.12), Math.min(3.4, size * 0.12), 0, Math.PI * 2, false);
  shape.holes.push(centerBore);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, length),
    bevelEnabled: false,
    curveSegments: 12,
  });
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
  addScrew(new THREE.Vector3(center.x, params.height, center.z), 'y', 1, new THREE.Vector3(0, 205, 0), true);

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
  const yMin = Math.min(48, panelHeight * 0.12);
  const yMax = panelHeight - Math.min(46, panelHeight * 0.12);
  return Array.from({ length: 4 }, (_, i) => yMin + (yMax - yMin) * i / 3);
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

function addCncPlaceholder() {
  cncRoot = new THREE.Group();
  cncRoot.name = 'cnc-placeholder';

  // Deliberately abstract: only the requested blue machine envelope is shown.
  const enclosure = tagMaterial(new THREE.Mesh(
    new THREE.BoxGeometry(
      Math.max(1, params.cncWidth),
      Math.max(1, params.cncHeight),
      Math.max(1, params.cncDepth),
    ),
    materials.cnc,
  ), 'cnc');
  enclosure.position.y = params.height + params.cncHeight / 2;
  enclosure.castShadow = false;
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(enclosure.geometry),
    new THREE.LineBasicMaterial({ color: 0x2779b7, transparent: true, opacity: 0.9 }),
  );
  outline.position.copy(enclosure.position);
  cncRoot.add(enclosure, outline);
  registerExploded(cncRoot, new THREE.Vector3(0, 160, 0));
  assembledRoot.add(cncRoot);
}

function addSlotHighlight() {
  const slot = slotPlanDimensions();
  const points2d = roundedRectPath(params.slotX, -params.slotZ, slot.widthX, slot.depthZ, slot.radius).getPoints(48);
  const points = points2d.map((p) => new THREE.Vector3(p.x, params.height + 0.7, -p.y));
  points.push(points[0].clone());
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xef6f3b, linewidth: 2, depthTest: false }));
  line.renderOrder = 20;
  engineeringRoot.add(line);
  registerExploded(line, new THREE.Vector3(0, 160, 0));

  const label = makeCssLabel(`${format(params.slotWidth, 4)} × ${format(params.slotLength, 4)} slot · R${format(slot.radius, 4)}`, 'dimension-label accent');
  label.position.set(params.slotX, params.height + 12, params.slotZ);
  engineeringRoot.add(label);
  label.userData.slotLabel = true;
  registerExploded(label, new THREE.Vector3(0, 160, 0));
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
  const h = params.height;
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
  makePackedPanel('packed-front', fullPanelGeometry.clone(), layerTop + params.panelThickness / 2, 'FRONT · 420 × body height');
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
    // face keeps the 420 × panel-height footprint but adds a full 30 mm layer.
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

  // Without end brackets, the hardware pouch contains only the panel T-nuts,
  // panel/top screws, and small service tools. It fits below the 30 mm profile
  // layer in arrangement A and therefore does not control packed thickness.
  const pouchWidth = 100;
  const pouchDepth = 80;
  const pouchHeight = 18;
  const pouchX = -145;
  const pouchZ = 150;
  const pouch = tagMaterial(new THREE.Mesh(new THREE.BoxGeometry(pouchWidth, pouchHeight, pouchDepth), materials.pouch), 'pouch');
  pouch.position.set(pouchX, layerTop + pouchHeight / 2, pouchZ);
  packedRoot.add(pouch);
  const pouchLabel = makeCssLabel(
    `T-NUTS + SCREWS · ${pouchWidth} × ${pouchDepth} × ${format(pouchHeight)}`,
    'part-label',
  );
  pouchLabel.position.set(pouchX, layerTop + pouchHeight + 4, pouchZ);
  packedRoot.add(pouchLabel);
  for (let i = 0; i < 4; i++) {
    const foot = tagMaterial(new THREE.Mesh(new THREE.CylinderGeometry(11, 10, params.footHeight, 20), materials.rubber), 'rubber');
    foot.position.set(70 + (i % 2) * 28, layerTop + params.footHeight / 2, 126 + Math.floor(i / 2) * 28);
    packedRoot.add(foot);
  }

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
  packedEnvelope = { width: size.x, height: size.z, thickness: size.y };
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

  const topBottom = params.height - params.topThickness;
  const bodyBottom = params.footHeight;
  const bodyHeight = Math.max(0.1, topBottom - bodyBottom);
  const profileBottom = bodyBottom;
  const profileLength = bodyHeight;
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
  addSlotHighlight();
  addCncPlaceholder();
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
  cncRoot.visible = state.showCnc && !isPacked;
  document.querySelector('#height-stack').classList.toggle('hidden', isPacked);
  document.querySelector('#packed-readout').classList.toggle('hidden', !isPacked);

  for (const mesh of materialMeshes) {
    const type = mesh.userData.materialType;
    if (type === 'panel') {
      mesh.material = materials.panel;
      mesh.material.color.set(state.raw ? 0xc7ccca : 0xf4f3ef);
      mesh.material.metalness = state.raw ? 0.34 : 0.04;
      mesh.material.transparent = state.transparent && !isPacked;
      mesh.material.opacity = state.transparent && !isPacked ? 0.28 : 1;
      mesh.material.depthWrite = !(state.transparent && !isPacked);
    } else if (type === 'top') {
      mesh.material = state.raw ? materials.aluminum : materials.top;
    }
  }
  Object.values(materials).forEach((material) => {
    if ('wireframe' in material) material.wireframe = state.wireframe;
  });
  updateExplosion();
}

function slotArea() {
  const slot = slotPlanDimensions();
  return Math.max(0, slot.widthX * slot.depthZ - (4 - Math.PI) * slot.radius * slot.radius);
}

function mm3ToM3(volume) { return volume / 1e9; }
function kgFromAluminum(volume) { return mm3ToM3(volume) * ALUMINUM_DENSITY; }

function calculateBom(bodyHeight, sideWidth, profileLength) {
  const holeArea = 4 * Math.PI * CONNECTION.topHoleRadius ** 2;
  const topVolume = Math.max(0, params.width * params.depth - slotArea() - holeArea) * params.topThickness;
  const frontArea = Math.max(0, params.width * bodyHeight);
  const sideArea = Math.max(0, sideWidth * bodyHeight);
  const frontVolume = frontArea * params.panelThickness;
  const sideVolume = Math.max(0, sideArea) * params.panelThickness;
  const profileMass = Math.max(0, params.profileLinearMass * profileLength / 1000 * 4);
  const profileVolume = profileMass / ALUMINUM_DENSITY * 1e9;
  const footVolume = Math.PI * 11 ** 2 * params.footHeight;
  const frontMassEach = frontArea / 1e6 * params.acmArealMass;
  const sideMassEach = Math.max(0, sideArea) / 1e6 * params.acmArealMass;

  bomRows = [
    { name: 'Load-bearing top plate', qty: 1, material: '6061 aluminum', dimensions: `${format(params.width)} × ${format(params.depth)} × ${format(params.topThickness)} mm`, volumeMm3: topVolume, massKg: kgFromAluminum(topVolume) },
    { name: 'Front / rear panels', qty: 2, material: `3 mm ACM · ${format(params.acmArealMass, 1)} kg/m²`, dimensions: `${format(params.width)} × ${format(bodyHeight)} × ${format(params.panelThickness)} mm`, volumeMm3: frontVolume * 2, massKg: frontMassEach * 2 },
    { name: 'Left / right panels', qty: 2, material: '3 mm ACM · full height', dimensions: `${format(sideWidth)} × ${format(bodyHeight)} × ${format(params.panelThickness)} mm`, volumeMm3: sideVolume * 2, massKg: sideMassEach * 2 },
    { name: '3030 vertical T-slot posts', qty: 4, material: `Aluminum extrusion · ${format(params.profileLinearMass, 2)} kg/m · M8 tapped both ends`, dimensions: `${format(params.profileSize)} × ${format(params.profileSize)} × ${format(profileLength)} mm · M8 depth 24 both ends`, volumeMm3: profileVolume, massKg: profileMass },
    { name: 'Roll-in T-nuts', qty: 32, material: 'Zinc-plated steel · M5', dimensions: 'Panel fasteners only', volumeMm3: 32 * 570, massKg: 32 * 0.0045 },
    { name: 'Panel M5 screws', qty: 32, material: 'Steel', dimensions: 'M5 × 10 low-profile button head hex socket · four per panel edge', volumeMm3: 32 * 760, massKg: 32 * 0.004 },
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

function getSlotEdges() {
  const slot = slotPlanDimensions();
  return {
    left: params.width / 2 + params.slotX - slot.widthX / 2,
    right: params.width / 2 - params.slotX - slot.widthX / 2,
    front: params.depth / 2 - params.slotZ - slot.depthZ / 2,
    rear: params.depth / 2 + params.slotZ - slot.depthZ / 2,
  };
}

function slotConflictsTopHole() {
  const slot = slotPlanDimensions();
  const radius = slot.radius;
  const halfCoreX = slot.widthX / 2 - radius;
  const halfCoreZ = slot.depthZ / 2 - radius;
  const requiredClearance = CONNECTION.topHoleRadius + 2;
  return topHolePositions().some(([x, z]) => {
    const qx = Math.abs(x - params.slotX) - halfCoreX;
    const qz = Math.abs(z - params.slotZ) - halfCoreZ;
    const signedDistance = Math.hypot(Math.max(qx, 0), Math.max(qz, 0))
      + Math.min(Math.max(qx, qz), 0) - radius;
    return signedDistance < requiredClearance;
  });
}

function engineeringChecks(bodyHeight, sideWidth, profileLength) {
  const edges = getSlotEdges();
  const checks = [];
  const add = (severity, text) => checks.push({ severity, text });
  const exactNominal = Math.abs(params.width - NOMINAL.width) < 0.01
    && Math.abs(params.depth - NOMINAL.depth) < 0.01
    && Math.abs(params.height - NOMINAL.height) < 0.01;
  add(
    exactNominal ? 'pass' : 'error',
    exactNominal
      ? 'Assembled exterior is exactly 420 × 360 × 516 mm.'
      : `Assembled exterior is ${format(params.width)} × ${format(params.depth)} × ${format(params.height)} mm; the current target is 420 × 360 × 516 mm.`,
  );

  const panelFaces = [
    { name: 'front/rear', a: params.width, b: bodyHeight },
    { name: 'left/right', a: sideWidth, b: bodyHeight },
    { name: 'top', a: params.width, b: params.depth },
  ];
  const oversized = panelFaces.filter((part) => Math.min(part.a, part.b) > 430 || Math.max(part.a, part.b) > 500);
  add(
    oversized.length ? 'error' : 'pass',
    oversized.length
      ? `${oversized.map((part) => part.name).join(', ')} face exceeds the 430 × 500 mm packed-footprint target.`
      : 'Every individual flat face fits within a 430 × 500 mm rectangle.',
  );

  const footprintOk = packedEnvelope.width <= 430.01 && packedEnvelope.height <= 500.01;
  add(
    footprintOk ? 'pass' : 'error',
    `Packed footprint is ${format(packedEnvelope.width)} × ${format(packedEnvelope.height)} mm ${footprintOk ? '(within target)' : '(over target)'}.`,
  );
  add(
    packedEnvelope.thickness <= 25.01 ? 'pass' : 'warn',
    packedEnvelope.thickness <= 25.01
      ? `Packed thickness is ${format(packedEnvelope.thickness)} mm.`
      : `Packed thickness is ${format(packedEnvelope.thickness)} mm, above the 25 mm aspiration. The non-nesting 3030 posts are included.`,
  );

  const slotInside = Object.values(edges).every((distance) => distance >= 0);
  const holeConflict = slotConflictsTopHole();
  add(
    !slotInside || holeConflict ? 'error' : 'pass',
    !slotInside
      ? 'The top slot crosses a plate edge; adjust its size or X/Z position.'
      : holeConflict
        ? 'The top slot intersects a 3030-post M8 attachment/countersink zone.'
        : 'Top slot clears all plate edges and the four 3030-post attachment holes.',
  );

  const cableClear = params.footHeight >= 8;
  add(
    cableClear ? 'pass' : 'warn',
    cableClear
      ? `${format(params.footHeight)} mm feet provide continuous cable clearance below the full-height panels.`
      : `Only ${format(params.footHeight)} mm remains below the full-height panels; verify that the cable and connector can pass.`,
  );

  const validStack = params.footHeight >= 0 && params.topThickness > 0 && bodyHeight > 0 && profileLength > 0;
  add(
    validStack ? 'pass' : 'error',
    validStack
      ? `Height stack resolves: ${format(params.footHeight)} feet + ${format(bodyHeight)} panels/posts + ${format(params.topThickness)} top = ${format(params.height)} mm.`
      : 'Height stack is invalid: feet and top leave no positive body height.',
  );

  const equalBodyParts = Math.abs(bodyHeight - 500) < 0.01 && Math.abs(profileLength - 500) < 0.01;
  add(
    equalBodyParts ? 'pass' : 'warn',
    equalBodyParts
      ? 'All four ACM panels and all four 3030 posts are exactly 500 mm tall.'
      : `The current panel/post cut length is ${format(bodyHeight)} mm; the preferred cut length is 500 mm.`,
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
    'warn',
    `Four M5 × 10 low-profile button head hex socket fasteners per vertical panel edge give approximately ${format(maxPanelSpacing)} mm row spacing; verify ACM bearing and shell racking with a corner coupon.`,
  );

  const cncFits = params.cncWidth <= params.width && params.cncDepth <= params.depth;
  add(
    cncFits ? 'pass' : 'warn',
    cncFits
      ? 'CNC placeholder footprint stays within the top plate.'
      : 'CNC placeholder overhangs the load-bearing top plate.',
  );

  add('warn', 'Confirm each post has the specified M8 × 24 mm tap at both ends and leaves all four post ends square and coplanar.');
  add('warn', 'Confirm the selected M8 foot-stud length cannot bottom in the 24 mm lower tap before the rubber foot seats.');
  add('warn', 'The 6 mm top plate bears directly on four 30 × 30 mm post ends; plate deflection and local bearing under the moving CNC load remain unverified.');
  return checks;
}

function updateInterface(bodyHeight, sideWidth, profileLength) {
  document.querySelector('#assembled-size').textContent = `${format(params.width)} × ${format(params.depth)} × ${format(params.height)}`;
  document.querySelector('#side-width').textContent = `${format(sideWidth)} mm`;
  document.querySelector('#profile-length').textContent = `${format(profileLength)} mm`;
  document.querySelector('#stack-top').textContent = `${format(params.topThickness)} mm`;
  document.querySelector('#stack-body').textContent = `${format(bodyHeight)} mm`;
  document.querySelector('#stack-foot').textContent = `${format(params.footHeight)} mm`;
  document.querySelector('#stack-total').textContent = `${format(params.height)} mm`;
  const stackParts = [params.footHeight, bodyHeight, params.topThickness];
  document.querySelectorAll('.stack-bar i').forEach((element, index) => {
    element.style.width = `${Math.max(1.5, stackParts[index] / Math.max(1, params.height) * 100)}%`;
  });

  const edges = getSlotEdges();
  for (const [name, distance] of Object.entries(edges)) {
    const field = document.querySelector(`#edge-${name}`);
    field.textContent = `${format(distance, 4)} mm`;
    field.classList.toggle('bad', distance < 0);
  }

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
    ['height', 'Overall height', 'mm', 250, 900, 1],
    ['topThickness', 'Top thickness', 'mm', 2, 20, 0.5],
    ['panelThickness', 'Panel thickness', 'mm', 1, 10, 0.5],
  ],
  slot: [
    ['slotLength', 'Slot length · along depth', 'mm', 20, 300, 0.0001],
    ['slotWidth', 'Slot width · along X', 'mm', 10, 120, 0.0001],
    ['slotRadius', 'Slot corner radius', 'mm', 0, 60, 0.0001],
    ['slotX', 'Slot X position', 'mm', -250, 250, 0.0001],
    ['slotZ', 'Slot Z position', 'mm', -250, 250, 0.0001],
  ],
  structure: [
    ['profileSize', 'T-slot profile size', 'mm', 20, 40, 1],
    ['profileLinearMass', 'Profile linear mass', 'kg/m', 0.3, 2.5, 0.05],
    ['footHeight', 'Foot height', 'mm', 0, 20, 1],
  ],
  cnc: [
    ['cncWidth', 'CNC width', 'mm', 80, 600, 5],
    ['cncDepth', 'CNC depth', 'mm', 80, 600, 5],
    ['cncHeight', 'CNC height', 'mm', 40, 500, 5],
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
populateControls('#slot-controls', controlDefinitions.slot);
populateControls('#structure-controls', controlDefinitions.structure);
populateControls('#cnc-controls', controlDefinitions.cnc);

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
    params[input.dataset.param] = value;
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
  ['#transparent-toggle', 'transparent'],
  ['#wireframe-toggle', 'wireframe'],
  ['#engineering-toggle', 'engineering'],
  ['#raw-toggle', 'raw'],
  ['#cnc-toggle', 'showCnc'],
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

function updateOrthoFrustum() {
  const aspect = Math.max(0.2, viewport.clientWidth / Math.max(1, viewport.clientHeight));
  const vertical = state.mode === 'packed' ? 650 : 780;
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
  const target = packed
    ? new THREE.Vector3(0, 14, 0)
    : exploded
      ? new THREE.Vector3(0, 330, 0)
      : new THREE.Vector3(0, 285, 0);
  const distance = packed ? 1040 : 1240;
  const positions = {
    iso: packed
      ? new THREE.Vector3(650, 620, 720)
      : exploded
        ? new THREE.Vector3(980, 830, 1070)
        : new THREE.Vector3(950, 790, 1040),
    front: new THREE.Vector3(0, packed ? 120 : 260, distance),
    side: new THREE.Vector3(distance, packed ? 120 : 260, 0),
    top: new THREE.Vector3(0, packed ? 920 : 1180, 0.01),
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
  const topBottom = params.height - params.topThickness;
  const bodyHeight = topBottom - params.footHeight;
  const profileBottomY = params.footHeight;
  const profileTopY = topBottom;
  const profileLength = bodyHeight;
  const sideWidth = params.depth - 2 * params.panelThickness;
  return {
    project: 'Blind Self Portrait — flat-pack pedestal',
    revision: '1.5-v2-eps-export',
    units: 'mm',
    coordinateSystem: { x: 'width', y: 'vertical', z: 'depth', origin: 'center of pedestal floor' },
    target: { assembled: NOMINAL, packedFootprint: { width: 430, height: 500 }, aspirationalThickness: 25 },
    parameters: { ...params },
    configuration: {
      cableAccess: `${format(params.footHeight)} mm continuous clearance below full-height panels`,
      slotReference: 'box/v2/dxf/blind-self-portrait_top-plate-modified-again.dxf — blue spline',
      cornerStructure: 'four vertical 3030 T-slot posts',
      extrusionFastening: 'M5 roll-in T-nuts with M5 × 10 low-profile button head hex socket screws for panels; post center bores tapped M8 × 24 mm at both ends',
      panelAttachment: '32 M5 × 10 low-profile button head hex socket screws through non-countersunk 3 mm ACM panels into roll-in T-nuts',
      profilePackingArrangement: state.packing,
      topAttachment: 'four M8 × 20 countersunk screws; 14 mm nominal engagement in M8 × 24 mm upper post taps',
      footAttachment: 'four M8 foot studs directly into M8 × 24 mm lower post taps',
    },
    derived: {
      topUpperY: params.height,
      topLowerY: topBottom,
      bodyBottomY: params.footHeight,
      bodyHeight,
      cornerPosts: { quantity: 4, profile: `${format(params.profileSize)} × ${format(params.profileSize)}`, bottomY: profileBottomY, topY: profileTopY, length: profileLength, linearMassKgM: params.profileLinearMass, centerBoreThread: 'M8 depth 24 mm both ends' },
      frontRearPanel: { width: params.width, height: bodyHeight, thickness: params.panelThickness },
      leftRightPanel: { width: sideWidth, height: bodyHeight, thickness: params.panelThickness },
      topPlate: { width: params.width, depth: params.depth, thickness: params.topThickness, m8CountersunkHoles: 4, m8ClearanceDiameter: 9, screw: 'M8 × 20 countersunk', nominalThreadEngagement: 14 },
      slotEdgeDistances: getSlotEdges(),
      heightStack: { feet: params.footHeight, body: bodyHeight, top: params.topThickness, total: params.height },
      packedEnvelope: { ...packedEnvelope },
      dxfExports: ['top-plate', 'short-side-panel', 'long-side-panel'],
      epsExports: ['top-plate', 'short-side-panel', 'long-side-panel'],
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

function pushDxfArc(lines, layer, centerX, centerY, radius, startAngle, endAngle) {
  pushDxfPair(lines, 0, 'ARC');
  pushDxfPair(lines, 8, layer);
  pushDxfPair(lines, 10, dxfValue(centerX));
  pushDxfPair(lines, 20, dxfValue(centerY));
  pushDxfPair(lines, 30, 0);
  pushDxfPair(lines, 40, dxfValue(radius));
  pushDxfPair(lines, 50, dxfValue(startAngle));
  pushDxfPair(lines, 51, dxfValue(endAngle));
}

function pushDxfRoundedRectangle(lines, layer, centerX, centerY, width, height, rawRadius) {
  const radius = Math.max(0, Math.min(rawRadius, width / 2, height / 2));
  const left = centerX - width / 2;
  const right = centerX + width / 2;
  const bottom = centerY - height / 2;
  const top = centerY + height / 2;

  if (radius < 1e-7) {
    pushDxfClosedOutline(lines, layer, rectanglePoints(width, height).map(([x, y]) => [left + x, bottom + y]));
    return;
  }

  pushDxfLine(lines, layer, left + radius, bottom, right - radius, bottom);
  pushDxfLine(lines, layer, right, bottom + radius, right, top - radius);
  pushDxfLine(lines, layer, right - radius, top, left + radius, top);
  pushDxfLine(lines, layer, left, top - radius, left, bottom + radius);
  pushDxfArc(lines, layer, right - radius, bottom + radius, radius, 270, 360);
  pushDxfArc(lines, layer, right - radius, top - radius, radius, 0, 90);
  pushDxfArc(lines, layer, left + radius, top - radius, radius, 90, 180);
  pushDxfArc(lines, layer, left + radius, bottom + radius, radius, 180, 270);
}

function pushDxfLayerTable(lines) {
  const layers = [
    ['0', 7],
    ['CUT_OUTER', 7],
    ['CUT_SLOT', 1],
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
  const topBottom = params.height - params.topThickness;
  const bodyHeight = Math.max(0.1, topBottom - params.footHeight);
  const sideWidth = Math.max(0.1, params.depth - 2 * params.panelThickness);

  const topEntities = [
    { type: 'closedOutline', layer: 'CUT_OUTER', points: rectanglePoints(params.width, params.depth) },
    {
      type: 'roundedRectangle',
      layer: 'CUT_SLOT',
      centerX: params.width / 2 + params.slotX,
      centerY: params.depth / 2 + params.slotZ,
      width: slotPlanDimensions().widthX,
      height: slotPlanDimensions().depthZ,
      radius: slotPlanDimensions().radius,
    },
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
    { stem: 'blind-self-portrait_top-plate', width: params.width, height: params.depth, entities: topEntities },
    { stem: 'blind-self-portrait_short-side', width: sideWidth, height: bodyHeight, entities: shortEntities },
    { stem: 'blind-self-portrait_long-side', width: params.width, height: bodyHeight, entities: longEntities },
  ];
}

function pushDxfEntity(lines, entity) {
  if (entity.type === 'closedOutline') {
    pushDxfClosedOutline(lines, entity.layer, entity.points);
  } else if (entity.type === 'roundedRectangle') {
    pushDxfRoundedRectangle(
      lines,
      entity.layer,
      entity.centerX,
      entity.centerY,
      entity.width,
      entity.height,
      entity.radius,
    );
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

function pushEpsClosedOutline(lines, points) {
  if (!points.length) return;
  lines.push('newpath');
  lines.push(`${epsValue(points[0][0])} ${epsValue(points[0][1])} moveto`);
  for (let i = 1; i < points.length; i += 1) {
    lines.push(`${epsValue(points[i][0])} ${epsValue(points[i][1])} lineto`);
  }
  lines.push('closepath stroke');
}

function pushEpsCircle(lines, x, y, radius) {
  lines.push('newpath');
  lines.push(`${epsValue(x)} ${epsValue(y)} ${epsValue(radius)} 0 360 arc`);
  lines.push('closepath stroke');
}

function pushEpsRoundedRectangle(lines, centerX, centerY, width, height, rawRadius) {
  const radius = Math.max(0, Math.min(rawRadius, width / 2, height / 2));
  const left = centerX - width / 2;
  const right = centerX + width / 2;
  const bottom = centerY - height / 2;
  const top = centerY + height / 2;

  if (radius < 1e-7) {
    pushEpsClosedOutline(lines, rectanglePoints(width, height).map(([x, y]) => [left + x, bottom + y]));
    return;
  }

  lines.push('newpath');
  lines.push(`${epsValue(left + radius)} ${epsValue(bottom)} moveto`);
  lines.push(`${epsValue(right - radius)} ${epsValue(bottom)} lineto`);
  lines.push(`${epsValue(right - radius)} ${epsValue(bottom + radius)} ${epsValue(radius)} 270 360 arc`);
  lines.push(`${epsValue(right)} ${epsValue(top - radius)} lineto`);
  lines.push(`${epsValue(right - radius)} ${epsValue(top - radius)} ${epsValue(radius)} 0 90 arc`);
  lines.push(`${epsValue(left + radius)} ${epsValue(top)} lineto`);
  lines.push(`${epsValue(left + radius)} ${epsValue(top - radius)} ${epsValue(radius)} 90 180 arc`);
  lines.push(`${epsValue(left)} ${epsValue(bottom + radius)} lineto`);
  lines.push(`${epsValue(left + radius)} ${epsValue(bottom + radius)} ${epsValue(radius)} 180 270 arc`);
  lines.push('closepath stroke');
}

function epsLayerColor(layer) {
  const colors = {
    CUT_OUTER: '0 0 0',
    CUT_SLOT: '0.9 0.15 0.1',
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
  } else if (entity.type === 'roundedRectangle') {
    pushEpsRoundedRectangle(
      lines,
      entity.centerX,
      entity.centerY,
      entity.width,
      entity.height,
      entity.radius,
    );
  } else if (entity.type === 'circle') {
    pushEpsCircle(lines, entity.x, entity.y, entity.radius);
  }
}

function makeEps(drawing) {
  const pointsPerMm = 72 / 25.4;
  const widthPoints = drawing.width * pointsPerMm;
  const heightPoints = drawing.height * pointsPerMm;
  const lines = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%Title: ${drawing.stem}`,
    '%%Creator: Blind Self Portrait pedestal study',
    `%%BoundingBox: 0 0 ${Math.ceil(widthPoints)} ${Math.ceil(heightPoints)}`,
    `%%HiResBoundingBox: 0 0 ${epsValue(widthPoints)} ${epsValue(heightPoints)}`,
    '%%DocumentData: Clean7Bit',
    '%%Pages: 1',
    '%%EndComments',
    'gsave',
    `${epsValue(pointsPerMm)} ${epsValue(pointsPerMm)} scale`,
    '0.2 setlinewidth',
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
    'blind-self-portrait-pedestal-live.json',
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
  // EPS files use physical PostScript points in their bounding boxes and scale
  // the shared fabrication geometry so 1 model unit imports as exactly 1 mm.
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

// Small public read-only/testing surface; useful when embedding the study or
// validating exported values from an automated browser.
window.pedestalApp = {
  getModelData,
  getDxfFiles,
  setMode,
  get state() { return { ...state }; },
  get parameters() { return { ...params }; },
};

buildModel();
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
