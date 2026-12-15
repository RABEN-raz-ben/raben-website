// Read the adapted sedan and SUV and original pickup. See tools/prepare_fleet.py.
// Quantised positions and normals expand once, on the rendering thread.
function loadMesh(c, geo, shader) {
  const buffer = c.mesh;
  const length = new DataView(buffer).getUint32(0, true);
  const { parts, hood } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  geo.hoodMap = hood;
  const materials = {
    24: [c.paint, 1],
    14: ["888f98", 3],
    10: ["181a20", 0],
    8: ["adb3bc", 3],
    1: glass,
    2: ["252932", 0],
    6: rubber,
    9: ["52596a", 3],
    11: ["af3321", 3],
    15: light,
    17: ["19232d", 2],
    26: ["ed1426", 4],
    27: ["181a1e", MAT.satin],
    28: ["c46019", MAT.metal],
  };
  const count = parts.reduce((sum, p) => sum + p[1], 0);
  const pos = new Float32Array(count * 3),
    normals = new Int8Array(count * 3);
  const finish = new Float32Array(count * 4);
  const indices = new Uint32Array(parts.reduce((sum, p) => sum + p[2], 0));
  const windows = [];
  let offset = 4 + length,
    vertex = 0,
    face = 0;
  for (const [id, n, m] of parts) {
    const xyz = new Int16Array(buffer, offset, n * 3);
    offset += 6 * n;
    normals.set(new Int8Array(buffer, offset, 3 * n), vertex * 3);
    offset += 3 * n;
    offset += offset % 2;
    const index = new Uint16Array(buffer, offset, m);
    offset += m * 2;
    const [hex, type] = materials[id],
      color = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    for (let i = 0; i < n; i++) {
      const j = vertex + i;
      pos[j * 3] = xyz[i * 3] * 0.0001;
      pos[j * 3 + 1] = xyz[i * 3 + 1] * 0.0001;
      pos[j * 3 + 2] = xyz[i * 3 + 2] * 0.0001;
      finish.set(color, j * 4);
      finish[j * 4 + 3] = type;
      // The sedan's source combines seat inserts and LEDs in the same slot.
      if (id === 15 && c.id === "private" && abs(pos[j * 3 + 2]) < 1.45) {
        finish.set([0.16, 0.16, 0.17, MAT.fabric], j * 4);
      }
    }
    // Separate glazing by triangle, leaving the light housings and side mirrors opaque.
    // Reuse the vertex buffer. The second pass sees the seats through the tinted glass.
    const sill = geo.pickup ? 1.19 : geo.suv ? 1.045 : 0.81;
    for (let i = 0; i < m; i += 3) {
      const a = index[i] + vertex,
        b = index[i + 1] + vertex,
        d = index[i + 2] + vertex;
      if (
        id === 1 &&
        (pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * d + 1]) / 3 > sill &&
        abs(pos[3 * a] + pos[3 * b] + pos[3 * d]) < 3 * c.track
      ) {
        windows.push(a, b, d);
      } else {
        indices[face++] = a;
        indices[face++] = b;
        indices[face++] = d;
      }
    }
    vertex += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3, true));
  g.setAttribute("finish", new THREE.BufferAttribute(finish, 4));
  indices.set(windows, face);
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.setDrawRange(0, face);
  const shell = new THREE.Mesh(g, shader);
  const panes = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "finish"]) panes.setAttribute(name, g.attributes[name]);
  panes.setIndex(g.index);
  panes.setDrawRange(face, windows.length);
  const tint = shader.clone();
  tint.uniforms = shader.uniforms;
  tint.defines = { GLAZING: 1 };
  tint.transparent = tint.forceSinglePass = true;
  // Some panes have nested inner and outer glazing. Only blend the nearest
  // surface, independent of triangle order, even at the B-pillar.
  const depth = new THREE.ShaderMaterial({
    colorWrite: false,
    side: THREE.DoubleSide,
    vertexShader: shader.vertexShader,
    fragmentShader: "void main(){gl_FragColor=vec4(0.);}",
  });
  shell.add(new THREE.Mesh(panes, depth));
  const glazing = new THREE.Mesh(panes, tint);
  glazing.renderOrder = 1;
  shell.add(glazing);
  if (geo.suv || geo.pickup) shell.add(cabin(c, true).mesh(shader));
  const b = new Assembly();
  if (!geo.suv) {
    for (const s of [-1, 1]) for (const z of c.axles) wheel(c, b, s, z);
  }
  if (geo.suv) {
    b.box(black, [0, 0.847, -2.377], [0.265, 0.066, 0.021], 0.17);
    for (const z of c.axles)
      for (const sign of [-1, 1]) b.oval(black, [sign * 0.922, 0.384, z], [0.006, 0.036, 0.036], 1, 16);
  }
  if (b.p.length) shell.add(b.mesh(shader));
  // The wash traces oblique rays through the original mesh only on first use.
  geo.sprayPath = () => sprayContacts(c, geo, pos, indices);
  // Sample the scanned surface, so the polisher and water follow the specific bonnet.
  geo.contact = (u, v) => {
    const { start, end, width, size, y } = hood;
    const x = clamp(u * 0.5 + 0.5) * (size - 1),
      z = clamp(v) * (size - 1);
    const i = min(Math.floor(x), size - 2),
      j = min(Math.floor(z), size - 2);
    const row = (r) => mix(y[r * size + i], y[r * size + i + 1], x - i);
    return [u * width, mix(row(j), row(j + 1), z - j) * 0.001, mix(start, end, v)];
  };
  return shell;
}
