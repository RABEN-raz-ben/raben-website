// Water and clear-coat effects share the painted surface and its world-space normal.
// No screen overlay and no geometry above the bonnet for the water test.
const bonnetFunctions = `
  #ifndef GLAZING
  uniform sampler2D waterField;
  uniform vec4 panel; // centre x,z and span in metres
  uniform vec2 passes[6];
  uniform float pad;

  // Fine, broken arcs with pixel-width filtering at oblique angles.
  float swirls(vec2 q, float seed) {
    float rings=length(q)*(83.+seed*.37);
    float id=floor(rings)+seed;
    float phase=hash(vec2(id,37.));
    float d=abs(fract(rings)-(.24+.52*phase));
    float width=max(.043,.55*fwidth(rings));
    float arc=smoothstep(.28,.94,sin(dot(q,vec2(41.,-30.))+phase*66.));
    return arc*(1.-smoothstep(0.,width,d))*min(1.,.20/width);
  }
  float track(vec2 point,vec2 a,vec2 b) {
    vec2 ab=b-a;
    float s=clamp(dot(point-a,ab)/max(dot(ab,ab),.000001),0.,1.);
    return distance(point,a+s*ab);
  }
  #endif
`;

const bonnetGLSL = `
  #ifndef GLAZING
  if(t>.5 && t<1.5 && N.y>.45 && (action.x==2. || action.x==3.)){
    vec2 q=p.xz-panel.xy;
    vec2 st=q/panel.zw+.5;
    if(action.x==3. && all(greaterThan(st,vec2(0.))) && all(lessThan(st,vec2(1.)))){
      // The water contact angle increases as the film contracts into beads.
      float coated=smoothstep(.32,.58,time-.17*q.x);
      vec2 ripple=sin(q.yx*78.+sin(q*126.))+sin(q.xy*159.+q.yx*54.)*.42;
      st+=ripple*.004*(1.-coated);
      float h=texture2D(waterField,st).r;
      if(h>.015){
        vec3 stepUV=vec3(1./vec2(textureSize(waterField,0)),0.);
        vec2 slope=vec2(
          texture2D(waterField,st-stepUV.xz).r-texture2D(waterField,st+stepUV.xz).r,
          texture2D(waterField,st-stepUV.zy).r-texture2D(waterField,st+stepUV.zy).r);
        vec3 wet=normalize(N+vec3(slope.x,0.,slope.y)*mix(.88,3.8,coated));
        vec3 ray=reflect(-V,wet);
        float grazing=pow(1.-clamp(dot(wet,V),0.,1.),3.);
        float bar=band(ray.y,.36,.50,.11)*band(ray.z,-1.,.37,.14);
        float rim=band(ray.x,-.77,-.61,.075)*smoothstep(-.2,.3,ray.y);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.42,.76,-.19)))),44.);
        float focus=pow(max(0.,dot(wet,normalize(vec3(.13,.57,.82)))),21.);
        float sparkle=pow(max(0.,dot(wet,normalize(vec3(-.15,.96,.32)))),28.)*coated;
        vec3 transmitted=col*mix(.64+.21*h,.46+.35*h,coated)+vec3(.02,.04,.066);
        float caustic=max(0.,dot(slope,vec2(.22,.98)))*mix(.67,.23,coated);
        vec3 water=transmitted+vec3(.84,.94,1.)*
          (.07*max(0.,ray.y)+.38*bar+.48*rim+.69*glint+.14*grazing+.24*focus+.68*sparkle+caustic);
        col=mix(col,water,smoothstep(.015,.18,h));
      }
    }
    if(action.x==2.){
      // Distances to the segments actually traversed by the foam pad. A partial
      // pass can never clear marks in an adjacent lane.
      float swept=1.;
      for(int i=1;i<6;i++) swept=min(swept,track(p.xz,passes[i-1],passes[i]));
      float before=mix(1.,smoothstep(.078,.107,swept),smoothstep(.227,.243,time));
      float wear=before*(1.-smoothstep(.61,1.,length(q/vec2(.32,.215))));
      float marks=swirls(q+vec2(.026,.012),0.)+swirls(q-vec2(.054,.035),31.)
                 +swirls(q-vec2(.089,-.072),73.);
      vec3 inspection=normalize(vec3(-.15,.84,-.52));
      float facing=max(0.,dot(reflect(-V,N),inspection));
      float glow=exp(-dot(q,q)*24.)*(.28+.72*pow(facing,12.));
      vec3 bulb=vec3(.93,.96,1.);
      col+=bulb*glow*(.056+.41*exp(-dot(q,q)*950.));
      col=mix(col,mix(col*.66+vec3(.17),bulb,.15*glow)+bulb*marks*(.053+.242*glow),wear);
      float d=distance(p.xz,action.zw);
      col*=1.-pad*(.38*(1.-smoothstep(.103,.123,d))+.25*exp(-d*d*37.));
    }
  }
  #endif
`;

// A single, reusable 8-bit relief map. Advance in fixed increments so a replay
// or a dropped frame yields exactly the same runoff and coalescence.
function waterTest(geo, uniforms) {
  const { z: width, w: length } = uniforms.panel.value;
  const cols = 512,
    rows = Math.round((cols * length) / width);
  const data = new Uint8Array(cols * rows);
  const field = new THREE.DataTexture(data, cols, rows, THREE.RedFormat);
  field.minFilter = field.magFilter = THREE.LinearFilter;
  uniforms.waterField.value = field;
  const drops = [];
  let frame = 0;
  function reset() {
    let seed = 21347;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    drops.length = frame = 0;
    for (let i = 0; i < 320; i++) {
      const dx = (random() - 0.5) * width * 0.88;
      // Round the edges of the wetted area, including the portion visible
      // above and below the close-up on a tall, expanded phone display.
      const dz = (random() - 0.5) * length * 0.84 * sqrt(1 - (dx / (width * 0.48)) ** 2);
      const r = 0.0026 + 0.0068 * pow(random(), 2);
      drops.push({ x: dx, z: dz, r, vx: 0, vz: 0, delay: random() * 19 });
    }
  }
  reset();

  function advance() {
    for (let i = 0; i < drops.length; i++) {
      const a = drops[i];
      if (!a.r || frame < a.delay) continue;
      // Sample the local downhill vector, including the transverse crown.
      const mobility = clamp((a.r - 0.0044) / 0.0054);
      if (mobility > 0) {
        const h = (dx, dz) => geo.contact((2 * (a.x + dx)) / width, 0.5 + (a.z + dz) / length)[1];
        a.vx = a.vx * 0.905 + mobility * (h(-0.022, 0) - h(0.022, 0)) * 0.045;
        a.vz = a.vz * 0.905 + mobility * (h(0, -0.022) - h(0, 0.022)) * 0.061;
        a.x += a.vx;
        a.z += a.vz;
      }
      if (abs(a.x) > width * 0.5 || abs(a.z) > length * 0.5) {
        a.r = 0;
        continue;
      }
      for (let j = 0; j < i; j++) {
        const b = drops[j],
          reach = a.r + b.r;
        if (!b.r || abs(a.x - b.x) > reach) continue;
        if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > reach * reach) continue;
        // Conserve drop volume and carry the incoming momentum into the larger bead.
        const va = a.r ** 3,
          vb = b.r ** 3,
          weight = vb / (va + vb);
        for (const key of ["x", "z", "vx", "vz"]) a[key] = mix(a[key], b[key], weight);
        a.r = Math.cbrt(va + vb);
        b.r = 0;
      }
    }
    frame++;
  }

  let lastTime = -1;
  function update(time) {
    const next = Math.round(clamp((time - 0.56) / 0.395) * 96);
    if (next === frame && time >= 0.69 && lastTime >= 0.69) return;
    if (time >= 0.16 && time <= 0.21 && lastTime >= 0.16 && lastTime <= 0.21) return;
    lastTime = time;
    if (next < frame) reset();
    while (frame < next) advance();
    data.fill(0);
    for (const a of drops) {
      if (!a.r) continue;
      const coated = 0.5 - 0.5 * cos(PI * clamp((time - 0.32 - 0.17 * a.x) / 0.26));
      const size = a.r * mix(4.27, 1, coated) * clamp((time - 0.06) * 10);
      if (size < 0.0004) continue;
      const cx = (0.5 + a.x / width) * cols - 0.5,
        cz = (0.5 + a.z / length) * rows - 0.5;
      const radius = (size * cols) / width,
        inv = 1 / (radius * radius);
      const left = max(0, Math.ceil(cx - radius)),
        right = min(cols - 1, Math.floor(cx + radius));
      const top = max(0, Math.ceil(cz - radius)),
        bottom = min(rows - 1, Math.floor(cz + radius));
      for (let j = top; j <= bottom; j++) {
        const line = 1 - (j - cz) * (j - cz) * inv;
        for (let i = left; i <= right; i++) {
          const k = j * cols + i;
          const level = line - (i - cx) * (i - cx) * inv;
          if (level > 0) data[k] += (255 - data[k]) * level;
        }
      }
    }
    field.needsUpdate = true;
  }
  return update;
}

function bonnetCare(world, shader, c, geo) {
  const center = vec(geo.contact(0, 0.5));
  const length = geo.hoodMap.end - geo.hoodMap.start;
  const width = geo.hoodMap.width * 2;
  const uniforms = shader.uniforms;
  const passes = Array.from({ length: 6 }, () => new THREE.Vector2());
  uniforms.passes = { value: passes };
  uniforms.pad = { value: 0 };
  uniforms.panel = { value: new THREE.Vector4(center.x, center.z, width, length) };
  uniforms.waterField = { value: null };
  let water, pad, grip;
  shader.addEventListener("dispose", () => {
    uniforms.waterField.value?.dispose();
    uniforms.waterField.value = null;
  });
  const up = vec([0, 1, 0]);
  function add(name) {
    const mesh = buildTool(name).mesh(shader);
    mesh.scale.setScalar(0.68);
    world.add(mesh);
    return mesh;
  }
  const extent = width * 0.243,
    spacing = min(length * 0.22, 0.143);
  const z = center.z;
  const points = [
    [-extent, z - spacing],
    [extent, z - spacing],
    [extent, z],
    [-extent, z],
    [-extent, z + spacing],
    [extent, z + spacing],
  ].map(([x, z]) => new THREE.Vector2(x, z));
  const bounds = [0, 0.276, 0.362, 0.638, 0.724, 1];
  function polish(t) {
    const progress = clamp((t - 0.24) / 0.556);
    passes[0].copy(points[0]);
    for (let i = 1; i < passes.length; i++) {
      const s = clamp((progress - bounds[i - 1]) / (bounds[i] - bounds[i - 1]));
      passes[i].copy(passes[i - 1]).lerp(points[i], s);
    }
    const { x, y: atZ } = passes.at(-1);
    const contact = (u, v) => geo.contact((2 * u) / width, 0.5 + (v - z) / length)[1];
    const normal = vec([
      contact(x - 0.05, atZ) - contact(x + 0.05, atZ),
      0.1,
      contact(x, atZ - 0.05) - contact(x, atZ + 0.05),
    ]).normalize();
    const centerY = contact(x, atZ);
    const lift = clamp((0.239 - t) / 0.071) + clamp((t - 0.797) / 0.079);
    const shown = lift < 1;
    uniforms.action.value.set(2, t, x, atZ);
    uniforms.pad.value = 1 - clamp(lift * 3);
    if (shown) {
      pad ||= add("polish");
      grip ||= add("grip");
      pad.visible = grip.visible = true;
      pad.quaternion.setFromUnitVectors(up, normal);
      pad.position.set(x, centerY, atZ).addScaledVector(normal, 0.76 * lift * lift);
      grip.position.copy(pad.position);
      grip.quaternion.copy(pad.quaternion);
      pad.rotateY(t * 157);
      grip.rotateY(0.24);
      // Let the flexible lower ring follow the actual curvature under the disk.
      const rim = pad.geometry.attributes.position;
      const p = new THREE.Vector3();
      for (let i = 0; i <= 40; i++) {
        p.set(rim.getX(i), 0, rim.getZ(i)).multiply(pad.scale).applyQuaternion(pad.quaternion);
        const delta = contact(x + p.x, atZ + p.z) - centerY - p.y;
        rim.setY(i, (delta + 0.00065) / (normal.y * pad.scale.y));
      }
      rim.needsUpdate = true;
    }
    return { phase: t < 0.168 ? "swirls" : shown ? "buff" : "polished", orbital: shown };
  }
  return function (service, t) {
    if (pad) pad.visible = grip.visible = false;
    if (service === "polish") return polish(t);
    if (service === "nano") {
      water ||= waterTest(geo, uniforms);
      water(t);
      uniforms.action.value.set(3, t, 0, 0);
      return { phase: t < 0.32 ? "film" : t < 0.59 ? "beads" : "runoff", beads: true };
    }
    return {};
  };
}
