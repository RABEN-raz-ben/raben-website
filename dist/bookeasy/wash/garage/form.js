// Coordinates in metres, +Z is the nose. Indexed parametric surfaces share
// a single buffer per independently moving assembly, including the wheels.
const { PI, sin, cos, sqrt, abs, pow, max, min } = Math,
  tau = PI * 2;
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (t) => min(1, max(0, t));
const range = (lo, hi, n) => Array.from({ length: n + 1 }, (_, i) => mix(lo, hi, i / n));
const vec = (p) => new THREE.Vector3(...p);
const black = "10141b",
  seal = "070b10",
  alloy = "bac0c8",
  carbon = "343945",
  white = "ecffff";
const MAT = { paint: 1, glass: 2, metal: 3, led: 4, fabric: 5, carpet: 6, satin: 7 };
const metal = [alloy, 3],
  rubber = [black, 0],
  glass = ["1e2c3c", 2],
  light = [white, 4],
  red = ["ff2036", 4];

function spline(knots, z, k) {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < z) i++;
  const a = knots[i - 1],
    b = knots[i],
    c = knots[max(0, i - 2)],
    d = knots[min(knots.length - 1, i + 1)];
  const span = b[0] - a[0],
    t = clamp((z - a[0]) / span);
  const slope = (p, q) => ((q[k] - p[k]) / (q[0] - p[0])) * span;
  return mix(a[k], b[k], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * slope(c, b) - t * slope(a, d));
}

class Assembly {
  constructor() {
    this.p = [];
    this.c = [];
    this.f = [];
  }
  grid(material, nu, nv, point) {
    const base = this.p.length / 3;
    const [hex, type = 0] = typeof material === "string" ? [material] : material;
    const color = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        this.p.push(...point(i / nu, j / nv, i, j));
        this.c.push(...color, type);
        if (i && j) {
          const a = base + j * (nu + 1) + i,
            b = a - nu - 1;
          this.f.push(b - 1, b, a, b - 1, a, a - 1);
        }
      }
  }
  // Extrude a rounded line along arbitrary seams or lamp guides.
  line(mat, points, r = 0.005, n = 5) {
    const path = points.map(vec);
    let up = new THREE.Vector3(0, 1, 0);
    const basis = path.map((p, i) => {
      const t = path[min(i + 1, path.length - 1)]
        .clone()
        .sub(path[max(i - 1, 0)])
        .normalize();
      if (abs(up.dot(t)) > 0.997) up = new THREE.Vector3(0, 0, 1);
      const cross = t.clone().cross(up).normalize();
      up = cross.clone().cross(t).normalize();
      return [cross.multiplyScalar(r), up.clone().multiplyScalar(r)];
    });
    this.grid(mat, n, points.length - 1, (u, v, i, j) =>
      path[j]
        .clone()
        .addScaledVector(basis[j][0], cos(tau * u))
        .addScaledVector(basis[j][1], sin(tau * u))
        .toArray(),
    );
  }
  oval(mat, [x, y, z], [w, h, d], e = 1, n = 16, tilt = 0) {
    const round = (a) => Math.sign(a) * pow(abs(a), e);
    this.grid(mat, n, n / 2, (u, v) => {
      let a = u * tau,
        b = (v - 0.5) * PI;
      const yy = h * round(sin(b)),
        zz = d * round(cos(b) * sin(a));
      return [
        x + w * round(cos(b) * cos(a)),
        y + yy * cos(tilt) - zz * sin(tilt),
        z + zz * cos(tilt) + yy * sin(tilt),
      ];
    });
  }
  box(mat, p, size, e = 0.2, n = 12, tilt = 0) {
    this.oval(mat, p, size, e, n, tilt);
  }
  mesh(shader) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute("finish", new THREE.Float32BufferAttribute(this.c, 4));
    geo.setIndex(this.f);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, shader);
  }
}

function shape(c) {
  const back = c.body[0][0],
    front = c.body.at(-1)[0],
    width = (z) => spline(c.body, z, 1),
    deck = (z) => spline(c.body, z, 2);
  const roof = (z) => spline(c.roof, z, 1);
  return { back, front, width, deck, roof, pickup: c.id === "pickup", suv: c.id === "suv" };
}

function wheel(c, b, s, z) {
  const R = c.wheel,
    r = c.rim,
    y = R,
    x = c.track,
    large = c.id === "pickup";
  function wheelPoint(a, h, d) {
    return [s * (x + d), y + cos(a) * h, z + sin(a) * h];
  }
  const ring = (mat, profile, n = 56) =>
    b.grid(mat, n, profile.length - 1, (u, v, i, j) => wheelPoint(tau * u, ...profile[j]));
  const face = ["17191d", MAT.satin];
  const inset = ["0e1014", MAT.satin];
  ring("202125", [
    [r, 0.028],
    [r + 0.01, 0.037],
    [R - 0.044, 0.033],
    [R - 0.014, 0.012],
    [R - 0.002, -0.016],
    [R, -0.05],
    [R, -0.18],
    [R - 0.02, -0.21],
    [r, -0.21],
  ]);
  for (const d of [-0.015, -0.046, -0.086, -0.124, -0.166])
    ring(seal, [
      [R + 0.001, d],
      [R + 0.001, d - 0.008],
    ]);
  ring(inset, [
    [0.0001, -0.1],
    [r, -0.1],
    [r, 0.03],
  ]);
  ring(face, [
    [r - 0.011, 0.021],
    [r - 0.009, 0.036],
    [r, 0.037],
    [r + 0.004, 0.027],
  ]);
  ring(
    ["56585c", 3],
    [
      [0.001, -0.057],
      [r * 0.76, -0.057],
      [r * 0.76, -0.077],
    ],
    40,
  );
  ring(
    "292e39",
    [
      [0.001, -0.02],
      [r * 0.384, -0.02],
      [r * 0.41, -0.054],
    ],
    32,
  );
  b.box(["b3371f", 3], [s * (x - 0.031), R, z - 0.62 * r], [0.019, 0.093, 0.043], 0.4);
  for (const a of range(0, tau, 24).slice(1)) {
    const [X, Y, Z] = wheelPoint(a, 0.68 * r, -0.054);
    b.grid(black, 6, 1, (u, v) => [X, Y + 0.006 * cos(u * tau) * v, Z + 0.006 * sin(u * tau) * v]);
  }
  if (large)
    for (const a of range(0, tau, 56).slice(1)) {
      b.line(
        "242832",
        [wheelPoint(a, R - 0.049, 0.028), wheelPoint(a + 0.018, R, 0.001), wheelPoint(a, R + 0.002, -0.049)],
        0.009,
        4,
      );
    }
  const count = large ? 6 : 5;
  for (const t of range(0, tau, count).slice(1)) {
    for (const hand of [-1, 1]) {
      const spoke = (mat, d, w) =>
        b.grid(mat, 3, 5, (u, v) => {
          const a = t + hand * mix(0.074, large ? 0.175 : 0.216, v) + 0.098 * v;
          return wheelPoint(
            a + ((u - 0.5) * w) / (0.45 + v),
            mix(0.036, r * 0.975, v),
            d + 0.016 * sin(PI * v),
          );
        });
      spoke(inset, 0.014, large ? 0.46 : 0.29);
      spoke(face, 0.023, large ? 0.182 : 0.18);
    }
  }
  ring(
    face,
    [
      [0.001, 0.028],
      [0.055, 0.028],
      [0.061, 0.017],
      [0.063, -0.002],
    ],
    24,
  );
  ring(
    black,
    [
      [0.001, 0.031],
      [0.034, 0.031],
    ],
    20,
  );
  for (const a of range(0, tau, large ? 6 : 5).slice(1))
    b.oval(["48494a", 3], wheelPoint(a, 0.045, 0.03), [0.006, 0.006, 0.006], 1, 8);
  // Sidewall moulding and the recessed bead at the edge of the rim.
  for (const h of [r + 0.012, R - 0.053])
    ring("17191b", [
      [h, 0.038],
      [h + 0.0035, 0.039],
    ]);
}
