import {
  Scene,
  OrthographicCamera,
  WebGLRenderer,
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Points,
  PointsMaterial,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Group,
  Vector3,
  Line,
  LineBasicMaterial,
  EllipseCurve,
  SRGBColorSpace,
} from "three";

export function planet(host) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return;
  const renderer = new WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  const camera = new OrthographicCamera(-300, 300, 300, -300, 1, 1800);
  camera.position.z = 800;
  const scene = new Scene(),
    globe = new Group();
  scene.add(globe);
  const mesh = new Mesh(
    new SphereGeometry(191, 64, 48),
    new MeshBasicMaterial({ color: 0x04263d }),
  );
  globe.add(mesh);
  const xyz = [],
    col = [];
  for (let a = -1.55; a < 1.56; a += 0.027) {
    const count = Math.ceil(225 * Math.cos(a));
    for (let j = 0; j < count; j++) {
      const b = (j / count) * 2 * Math.PI;
      const wave =
        Math.sin(b * 7 + a * 3) +
        Math.cos(11 * b - 6 * a) * 0.6 +
        Math.sin(30 * a + 3 * b) * 0.28;
      const v = 196 + wave * 1.5;
      xyz.push(
        v * Math.sin(b) * Math.cos(a),
        v * Math.sin(a),
        v * Math.cos(a) * Math.cos(b),
      );
      const tint = new Color(0x13769a).lerp(
        new Color(0x81ffe8),
        Math.max(0, (wave + 1.4) / 3.5),
      );
      col.push(tint.r, tint.g, tint.b);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  const points = new Points(
    geo,
    new PointsMaterial({
      vertexColors: true,
      size: 2.5,
      sizeAttenuation: false,
    }),
  );
  globe.add(points);
  for (const angle of [-0.17, 0.22, 0.35]) {
    const curve = new EllipseCurve(0, 0, 250, 250);
    const ring = new Line(
      new BufferGeometry().setFromPoints(curve.getPoints(170)),
      new LineBasicMaterial({
        color: 0x51dbc9,
        transparent: true,
        opacity: 0.32,
      }),
    );
    ring.rotation.order = "ZXY";
    ring.rotation.x = 1.26;
    ring.rotation.z = angle;
    scene.add(ring);
  }
  const pins = host.querySelector("#pins"),
    links = [...host.querySelectorAll("svg path")];
  const anchors = [
    [-138, 50],
    [103, 95],
    [10, -123],
  ].map(([x, y]) => new Vector3(x, y, Math.sqrt(196 ** 2 - x * x - y * y)));
  let angle = 0,
    frame = 0;
  function draw() {
    frame = 0;
    globe.rotation.y = angle;
    const coords = anchors.map((v, i) => {
      const p = v.clone().applyEuler(globe.rotation),
        x = p.x + 300,
        y = 300 - p.y;
      if (pins.children[i])
        Object.assign(pins.children[i].style, {
          left: x / 6 + "%",
          top: y / 6 + "%",
        });
      return [x, y];
    });
    links.forEach((el, i) => {
      const [x, y] = coords[i],
        [u, v] = coords[(i + 1) % 3];
      el.setAttribute(
        "d",
        "M" +
          x +
          " " +
          y +
          "Q" +
          ((x + u) / 2 + (v - y) * 0.52) +
          " " +
          ((y + v) / 2 - (u - x) * 0.52) +
          " " +
          u +
          " " +
          v,
      );
    });
    renderer.render(scene, camera);
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const size = Math.min(
      1440,
      Math.max(600, host.clientWidth * devicePixelRatio),
    );
    renderer.setSize(size, size, false);
    points.material.size = size / 255;
    request();
  }
  const fallback = host.querySelector("canvas");
  resize();
  draw();
  canvas.className = "planet";
  canvas.setAttribute("aria-hidden", "true");
  fallback.after(canvas);
  fallback.hidden = true;
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const update = new MutationObserver(request);
  update.observe(pins, { childList: true });
  let start;
  const rotate = (value) => {
    angle = Math.max(-0.53, Math.min(0.35, value));
    request();
  };
  canvas.onpointerdown = (e) => {
    start = [e.clientX, angle];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (start)
      rotate(start[1] + ((e.clientX - start[0]) / host.clientWidth) * 2);
  };
  canvas.onlostpointercapture = () => {
    start = null;
  };
  canvas.ondblclick = () => rotate(0);
  canvas.addEventListener("webglcontextlost", () => {
    observer.disconnect();
    update.disconnect();
    canvas.remove();
    fallback.hidden = false;
    Array.from(pins.children).forEach((p) => {
      p.style.left = "";
      p.style.top = "";
    });
    angle = 0;
    request();
  });
}
