// Tool meshes share the same materials and lighting as the vehicle.
// Only construct the larger assemblies when their treatment is requested.
function buildTool(name) {
  const b = new Assembly(),
    blue = ["2897db", 1],
    orange = ["f39326", 1];
  if (name === "wash") {
    b.line(
      metal,
      [
        [0, 0, 0],
        [0, 0.56, 0],
      ],
      0.024,
      10,
    );
    b.line(
      black,
      [
        [0, 0, 0],
        [0, 0.135, 0],
      ],
      0.047,
      12,
    );
    b.line(
      blue,
      [
        [0, 0.015, 0],
        [0, 0.065, 0],
      ],
      0.056,
      12,
    );
    b.box(black, [0, 0.645, 0], [0.054, 0.146, 0.064], 0.34);
    b.box(blue, [0.008, 0.681, 0], [0.062, 0.089, 0.069], 0.46);
    b.line(
      black,
      [
        [0, 0.714, 0],
        [0.085, 0.72, 0],
        [0.239, 0.67, 0],
      ],
      0.048,
      10,
    );
    b.line(
      carbon,
      [
        [0, 0.568, 0],
        [0.137, 0.566, 0],
        [0.165, 0.697, 0],
      ],
      0.014,
      6,
    );
    b.line(
      orange,
      [
        [0.038, 0.667, 0],
        [0.113, 0.626, 0],
      ],
      0.013,
      6,
    );
    for (const y of [0.08, 0.103, 0.126, 0.495])
      b.line(
        carbon,
        [
          [0, y, 0],
          [0, y + 0.009, 0],
        ],
        0.048,
        10,
      );
  } else if (name === "polish") {
    b.line(
      "fdf6dd",
      [
        [0, 0, 0],
        [0, 0.042, 0],
      ],
      0.16,
      40,
    );
    b.line(
      orange,
      [
        [0, 0.041, 0],
        [0, 0.067, 0],
      ],
      0.16,
      40,
    );
    b.line(
      black,
      [
        [0, 0.068, 0],
        [0, 0.092, 0],
      ],
      0.152,
      40,
    );
    b.oval(black, [0, 0.088, 0], [0.15, 0.024, 0.15], 0.6);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      b.line(
        orange,
        [
          [cos(a) * 0.11, 0.104, sin(a) * 0.11],
          [cos(a) * 0.139, 0.086, sin(a) * 0.139],
        ],
        0.01,
      );
    }
  } else if (name === "grip") {
    b.oval(carbon, [0, 0.157, 0], [0.087, 0.111, 0.09], 0.45);
    b.box(blue, [0.174, 0.213, 0], [0.213, 0.055, 0.071], 0.41);
    b.box(black, [0.4, 0.226, 0], [0.146, 0.049, 0.061], 0.46);
    b.line(
      black,
      [
        [0.48, 0.228, 0],
        [0.591, 0.26, 0],
        [0.76, 0.33, 0.13],
        [1.4, 0.14, 0.16],
      ],
      0.014,
    );
    b.line(
      black,
      [
        [0, 0.24, 0],
        [0, 0.343, 0],
        [0.13, 0.31, 0],
        [0.192, 0.25, 0],
      ],
      0.029,
      8,
    );
    for (let a = 0; a < 5; a++) b.box(seal, [0.088 + a * 0.019, 0.217, 0.071], [0.005, 0.022, 0.002]);
  }
  for (let i = 3; i < b.c.length; i += 4) b.c[i] += 8;
  return b;
}

// In the oblique plane x - slope*y = intercept, intersect the actual panels
// and keep the first hit from above for each longitudinal sample. One scan
// per model on demand, including its window panes and pickup bed.
function sprayContacts(c, geo, p, indices) {
  const slope = geo.pickup ? 0.63 : 0.71;
  // Move the fan out to the bed rail instead of dropping into the open box.
  const intercept = (z) =>
    c.track * 0.45 - slope * c.belt + (geo.pickup ? 0.46 * clamp((-z - 0.39) / 0.78) : 0);
  const count = 256,
    start = geo.back + (geo.suv ? 0.21 : 0.112),
    end = geo.front - 0.114;
  const heights = new Float32Array(count + 1);
  const cuts = new Float32Array(4);
  const side = new Float32Array(p.length / 3);
  for (let i = 0; i < side.length; i++) side[i] = p[i * 3] - slope * p[i * 3 + 1] - intercept(p[i * 3 + 2]);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      d = indices[i + 2];
    if (side[a] > 0 === side[b] > 0 && side[b] > 0 === side[d] > 0) continue;
    let k = 0;
    for (let j = 0; j < 3; j++) {
      const u = indices[i + j],
        v = indices[i + ((j + 1) % 3)];
      if (side[u] > 0 === side[v] > 0) continue;
      const t = side[u] / (side[u] - side[v]);
      cuts[k++] = mix(p[u * 3 + 1], p[v * 3 + 1], t);
      cuts[k++] = ((mix(p[u * 3 + 2], p[v * 3 + 2], t) - start) * count) / (end - start);
    }
    const [y0, z0, y1, z1] = cuts;
    if (abs(z1 - z0) < 0.00001) continue;
    for (let j = max(0, Math.ceil(min(z0, z1))); j <= min(count, max(z0, z1)); j++)
      heights[j] = max(heights[j], mix(y0, y1, (j - z0) / (z1 - z0)));
  }
  // Bridge narrow panel gaps.
  for (let i = 0; i <= count; i++) {
    const z = mix(start, end, i / count);
    if (heights[i] < c.belt * 0.51) heights[i] = heights[i - 1] || geo.deck(z);
  }
  return (u) => {
    const f = clamp(u) * count,
      i = min(Math.floor(f), count - 1),
      z = mix(start, end, clamp(u));
    const y = mix(heights[i], heights[i + 1], f - i);
    return vec([intercept(z) + slope * y, y, z]);
  };
}

// Water fans out from the nozzle to a line of actual surface contacts.
// Each particle stops at the shell. Rebound lasts only a few centimetres.
function spray(world, c, geo) {
  const hit = geo.sprayPath();
  const geometry = new THREE.BufferGeometry(),
    count = 620;
  const data = new Float32Array(count * 3);
  geometry.setAttribute("position", new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { radius: { value: 1 }, foam: { value: 0 } },
    vertexShader: `uniform float radius;
      void main(){
        vec4 a=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(radius/(-a.z),1.2,10.);
        gl_Position=projectionMatrix*a;
      }`,
    fragmentShader: `uniform float foam;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(mix(vec3(.61,.83,.96),vec3(.98,.99,1.),foam),
                          (.45+.22*foam)*(1.-smoothstep(.12,1.,dot(uv,uv))));
      }`,
  });
  const group = new THREE.Points(geometry, material);
  group.frustumCulled = false;
  group.renderOrder = 2;
  world.add(group);
  function update(wand, u, time, foam, height) {
    const target = hit(u);
    const fan = range(-0.043, 0.043, 28).map((d) => hit(u + d));
    // A steady hand above the contact patch, even where two panels meet.
    const start = wand.position.set(0, 0, 0);
    for (const point of fan) start.add(point);
    start.multiplyScalar(1 / fan.length).add(vec([0.67, 0.57, 0.04]));
    wand.quaternion.setFromUnitVectors(vec([0, 1, 0]), start.clone().sub(target).normalize());
    material.uniforms.radius.value = height * (foam ? 0.091 : 0.051);
    material.uniforms.foam.value = foam ? 1 : 0;
    for (let i = 0; i < count; i++) {
      const p = fan[i % fan.length],
        f = (i * 0.61803 + time * 32) % 1;
      const w = sin(i * 22.78),
        v = cos(i * 4.2),
        j = 3 * i;
      const splash = i >= 500;
      data[j] = splash ? p.x + f * (0.09 + 0.07 * w) : mix(start.x, p.x, f) + w * f * 0.031;
      data[j + 1] = splash
        ? p.y + 0.32 * f * (1 - f) + 0.028 * v * f
        : mix(start.y, p.y, f) + f * (1 - f) * (0.1 + 0.09 * v);
      data[j + 2] = splash ? p.z + 0.084 * f * v : mix(start.z, p.z, f) + 0.014 * f * v;
    }
    geometry.attributes.position.needsUpdate = true;
    return target;
  }
  return { group, update };
}

function careScene(world, shader, c, geo) {
  const parts = new Map(),
    bonnet = bonnetCare(world, shader, c, geo);
  let stream;
  function add(name, build) {
    if (!parts.has(name)) {
      const mesh = build().mesh(shader);
      parts.set(name, mesh);
      world.add(mesh);
    }
    const obj = parts.get(name);
    obj.visible = true;
    return obj;
  }
  return function paint(service, t, height) {
    const action = shader.uniforms.action.value,
      tool = shader.uniforms.tool.value;
    if (stream) stream.group.visible = false;
    parts.forEach((p) => (p.visible = false));
    action.set(0, 0, 0, 0);
    tool.set(0, 0, 0, 0);
    const hood = bonnet(service, t, height);
    if (!service || service === "nano" || service === "polish") return hood;
    if (service === "wash") {
      const phase =
        t < 0.055
          ? "dirt"
          : t < 0.294
            ? "spray"
            : t < 0.603
              ? "foam"
              : t < 0.665
                ? "soak"
                : t < 0.948
                  ? "rinse"
                  : "clean";
      const foam = phase === "foam" || phase === "soak";
      const pass = foam ? (t - 0.294) / 0.309 : t < 0.294 ? (t - 0.055) / 0.239 : (t - 0.665) / 0.283;
      const u = foam ? clamp(pass) : 1 - clamp(pass);
      const z = mix(geo.back + (geo.suv ? 0.21 : 0.112), geo.front - 0.114, u);
      const wand = add("wash", () => buildTool("wash"));
      stream ||= spray(world, c, geo);
      wand.visible = stream.group.visible = pass >= 0 && pass <= 1;
      if (wand.visible) {
        const contact = stream.update(wand, u, t, foam, height);
        tool.set(contact.x, contact.y, contact.z, c.belt);
      }
      action.set(1, t, z, foam ? 1 : t < 0.294 ? 0 : 2);
      return { phase, wand: wand.visible, foam };
    }
    add("cabin", () => cabin(c));
    return interiorPass(
      c,
      service === "upholstery",
      t,
      add(service, () => interiorTool(service)),
      action,
      tool,
    );
  };
}
