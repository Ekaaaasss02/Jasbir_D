const showcase = document.querySelector('#showcase');
const viewport = document.querySelector('#showcase-view');
const hero = document.querySelector('.hero');

const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });

if (gl) {
  import('./vendor/three/three.module.js')
    .then(THREE => mountShowcase(THREE))
    .catch(() => {
      // Keep the photographic hero if the graphics library cannot start.
    });
}

function mountShowcase(THREE) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3, 3, 2, -2, 0.1, 40);
  camera.position.set(2.6, 2.9, 7.8);
  camera.lookAt(0, 0.88, 0);

  const ambient = new THREE.HemisphereLight(0xffe9ca, 0x544338, 2.25);
  const key = new THREE.DirectionalLight(0xffebd3, 3.15);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0xffb85c, 2.85);
  rim.position.set(4, 5, -5);
  scene.add(ambient, key, rim);

  const brass = new THREE.MeshStandardMaterial({ color: 0xbb8847, metalness: .56, roughness: .31 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: 0x72502b, metalness: .49, roughness: .39 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6ead0, roughness: .55 });
  const pedestal = new THREE.Group();
  const counter = new THREE.Group();
  scene.add(pedestal, counter);

  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    parent.add(item);
    return item;
  }

  function lathe(parent, profile, material, x = 0, y = 0, z = 0) {
    const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
    return mesh(parent, new THREE.LatheGeometry(points, 72), material, x, y, z);
  }

  function texture(width, height, paint) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    paint(image.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(image);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  const shadow = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: texture(128, 128, (ctx, width, height) => {
      const center = width / 2;
      const blur = ctx.createRadialGradient(center, center, 0, center, center, center);
      blur.addColorStop(0, '#080704cc');
      blur.addColorStop(.45, '#0d080684');
      blur.addColorStop(1, '#0d080600');
      ctx.fillStyle = blur;
      ctx.fillRect(0, 0, width, height);
    })
  });

  function contactShadow(parent, width, depth, x, y, z) {
    mesh(parent, new THREE.PlaneGeometry(width, depth), shadow, x, y, z).rotation.x = -Math.PI / 2;
  }

  contactShadow(pedestal, 6.2, 5.1, 0, -.18, 0);
  lathe(pedestal, [[0, -.14], [1.88, -.14], [2.01, -.11], [2.05, -.03],
    [2.04, .09], [1.98, .13], [0, .13]], darkBrass);
  lathe(pedestal, [[2.02, -.035], [2.06, -.025], [2.06, .011], [2.02, .018]], brass);
  lathe(pedestal, [[0, .13], [1.94, .13], [1.98, .15], [1.94, .19], [0, .19]], brass);

  const dairy = new THREE.Group();
  const sweets = new THREE.Group();
  counter.add(dairy, sweets);

  // A revolved bottle, with a curved label so it remains attached as the bottle turns.
  const bottle = new THREE.Group();
  bottle.position.set(-.58, .2, -.18);
  bottle.rotation.y = .15;
  dairy.add(bottle);
  contactShadow(dairy, 1.8, 1.5, -.58, .2, -.18);
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: 0xfff5de, roughness: .27, clearcoat: .68, clearcoatRoughness: .23
  });
  lathe(bottle, [[0, 0], [.43, 0], [.51, .06], [.55, .15], [.55, 1.41],
    [.53, 1.56], [.48, 1.68], [.38, 1.79], [.29, 1.89], [.245, 2.02], [.245, 2.25], [0, 2.25]], porcelain);
  lathe(bottle, [[0, 2.15], [.26, 2.15], [.278, 2.18], [.278, 2.3],
    [.267, 2.33], [0, 2.33]], brass);

  const labelMap = texture(512, 512, (ctx, width, height) => {
    ctx.fillStyle = '#202017';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#d6af65';
    ctx.lineWidth = 7;
    ctx.strokeRect(15, 15, width - 30, height - 30);
    ctx.lineWidth = 2;
    ctx.strokeRect(29, 29, width - 58, height - 58);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#edc978';
    ctx.font = 'bold 160px Georgia, serif';
    ctx.fillText('JD', width / 2, 227);
    ctx.font = 'bold 39px Georgia, serif';
    ctx.fillText('JASBIR DAIRY', width / 2, 312);
    ctx.font = '25px Arial, sans-serif';
    ctx.fillText('JABALPUR · SINCE 1969', width / 2, 368);
  });
  const label = new THREE.MeshStandardMaterial({ map: labelMap, roughness: .86 });
  mesh(bottle, new THREE.CylinderGeometry(.552, .552, .92, 48, 1, true, -1.02, 2.04), label, 0, .88, 0);

  function dish(parent, x, z, scale) {
    const plate = lathe(parent, [[0, .01], [.72, .01], [.94, .055], [1.03, .12],
      [1.04, .16], [.98, .17], [.89, .12], [.74, .092], [0, .092]], brass, x, .2, z);
    plate.scale.setScalar(scale);
  }

  dish(dairy, .75, .43, .89);
  const paneerShape = new THREE.Shape();
  paneerShape.moveTo(-.26, -.22);
  paneerShape.lineTo(.26, -.22);
  paneerShape.lineTo(.26, .22);
  paneerShape.lineTo(-.26, .22);
  paneerShape.closePath();
  const paneer = new THREE.ExtrudeGeometry(paneerShape, {
    depth: .38, bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelSegments: 2, steps: 1
  });
  paneer.center();
  for (const [x, y, z, angle] of [
    [.36, .52, .27, -.18], [.88, .51, .22, .12], [.61, .51, .72, .4],
    [1.1, .51, .53, -.13], [.66, .93, .46, .24]
  ]) {
    const piece = mesh(dairy, paneer, cream, x, y, z);
    piece.rotation.set(-Math.PI / 2 + angle * .17, 0, angle);
  }

  dish(sweets, 0, 0, 1.69);
  const ladoo = new THREE.IcosahedronGeometry(.32, 4);
  const vertices = ladoo.attributes.position;
  for (let i = 0; i < vertices.count; i += 1) {
    const x = vertices.getX(i);
    const y = vertices.getY(i);
    const z = vertices.getZ(i);
    const noise = 1 + .041 * Math.sin(x * 214 + z * 87) * Math.cos(y * 158 + z * 119);
    vertices.setXYZ(i, x * noise, y * noise, z * noise);
  }
  ladoo.computeVertexNormals();
  const ladooMaterial = new THREE.MeshStandardMaterial({
    color: 0xe88c28, roughness: .69, flatShading: true
  });
  const nutMaterial = new THREE.MeshStandardMaterial({ color: 0xabb36a, roughness: .75 });
  const nutGeometry = new THREE.SphereGeometry(.069, 9, 6);
  for (const [x, y, z] of [
    [-.9, .67, .13], [-.48, .67, .79], [.23, .67, .95], [.8, .67, .45], [.82, .67, -.3],
    [.32, .67, -.79], [-.39, .67, -.62], [-.18, .72, .14], [.36, 1.13, .34], [-.09, 1.2, -.24],
    [.04, 1.64, .09]
  ]) {
    mesh(sweets, ladoo, ladooMaterial, x, y, z);
    const nut = mesh(sweets, nutGeometry, nutMaterial, x + .035, y + .31, z + .025);
    nut.scale.set(.72, .3, 1.35);
    nut.rotation.y = x * 5;
  }

  let targetYaw = 0;
  let targetPitch = 0;
  let frame = 0;
  let pointer = null;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  sweets.visible = false;

  function draw() {
    frame = 0;
    const easing = motion.matches ? 1 : .24;
    counter.rotation.y += (targetYaw - counter.rotation.y) * easing;
    counter.rotation.x += (targetPitch - counter.rotation.x) * easing;
    renderer.render(scene, camera);
    if (Math.abs(targetYaw - counter.rotation.y) > .001 || Math.abs(targetPitch - counter.rotation.x) > .001) {
      requestDraw();
    }
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    const ratio = width / height;
    const halfHeight = Math.max(1.81, 2.24 / ratio);
    camera.left = -halfHeight * ratio;
    camera.right = halfHeight * ratio;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    requestDraw();
  }

  const resizeObserver = new ResizeObserver(resize);
  viewport.append(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    resizeObserver.disconnect();
    cancelAnimationFrame(frame);
    showcase.hidden = true;
    hero.classList.remove('has-showcase');
  }, { once: true });

  const scenes = [...showcase.querySelectorAll('[data-scene]')];
  for (const button of scenes) {
    button.addEventListener('click', () => {
      dairy.visible = button.dataset.scene === 'dairy';
      sweets.visible = !dairy.visible;
      for (const option of scenes) option.setAttribute('aria-pressed', option === button);
      requestDraw();
    });
  }
  for (const button of showcase.querySelectorAll('[data-turn]')) {
    button.addEventListener('click', () => {
      targetYaw += Number(button.dataset.turn) * Math.PI / 6;
      requestDraw();
    });
  }
  showcase.querySelector('[data-reset-view]').addEventListener('click', () => {
    targetYaw = 0;
    targetPitch = 0;
    counter.rotation.y %= 2 * Math.PI;
    if (counter.rotation.y > Math.PI) counter.rotation.y -= 2 * Math.PI;
    if (counter.rotation.y < -Math.PI) counter.rotation.y += 2 * Math.PI;
    requestDraw();
  });
  viewport.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    targetYaw += (event.clientX - pointer.x) * .012;
    if (event.pointerType !== 'touch') {
      targetPitch = THREE.MathUtils.clamp(targetPitch + (event.clientY - pointer.y) * .006, -.21, .21);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    requestDraw();
  });
  viewport.addEventListener('lostpointercapture', () => { pointer = null; });

  showcase.hidden = false;
  hero.classList.add('has-showcase');
  resizeObserver.observe(viewport);
  resize();
}
