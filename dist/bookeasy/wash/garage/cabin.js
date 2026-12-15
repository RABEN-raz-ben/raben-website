// Passenger-side cutaway. All distances are in metres, in the same +Z-forward
// frame as the body. The Model 3 seat axis and headrest follow private.bin;
// the Q7 and RAM shells don't contain an interior, so use the same seat and
// dashboard shapes in both their window silhouettes and detailing views.
function interiorView(c, seat) {
  const sedan = c.id === "private",
    truck = c.id === "pickup";
  const x = sedan ? 0.369 : c.track * (truck ? 0.477 : 0.452);
  const z = sedan ? -0.016 : truck ? -0.077 : -0.045;
  if (seat) return { x, y: c.seat + 0.041, z, reach: 0.121 };
  return {
    x: x + (sedan ? 0.022 : 0.012),
    y: c.base + 0.092,
    z: (z + 0.25 + c.dash - (truck ? 0.098 : 0.119)) / 2,
    reach: truck ? 0.18 : sedan ? 0.149 : 0.164,
  };
}

// Gentle dish and raised front edge. The extractor follows the same profile.
function cushion(x, z) {
  return 0.29 * x * x + 0.044 * z;
}

function cabin(c, exterior = false) {
  const b = new Assembly();
  const sedan = c.id === "private",
    truck = c.id === "pickup";
  const seat = interiorView(c, true),
    mat = interiorView(c, false);
  const y = c.seat,
    R = c.track,
    dash = c.dash;
  const hide = [c.leather, MAT.fabric],
    trim = ["797d81", MAT.metal];
  const piping = sedan ? "6c4637" : truck ? "52382b" : "876f5e";
  const consoleWidth = sedan ? 0.106 : truck ? 0.166 : 0.143;
  const stripe = [truck ? "efa078" : sedan ? "82c9ee" : "ebc79f", MAT.led];
  const head = y + (sedan ? 0.66 : truck ? 0.688 : 0.704);
  const sw = y + (sedan ? 0.315 : 0.362);
  const upper = c.belt - (sedan ? 0.077 : 0.081);
  b.box(carbon, [0, upper - 0.053, dash + 0.073], [R - 0.117, 0.073, 0.174], 0.45);
  // The steering wheel and instrument cluster are unbranded.
  b.line(
    black,
    range(0, tau, 40).map((a) => [
      -seat.x + 0.177 * cos(a),
      sw + max(-0.158, 0.176 * sin(a)),
      dash - 0.317 + 0.044 * sin(a),
    ]),
    0.019,
    8,
  );
  b.box(black, [-seat.x, sw, dash - 0.213], [0.089, 0.074, 0.129], 0.46);
  b.line(
    trim,
    [
      [-seat.x - 0.169, sw, dash - 0.319],
      [-seat.x, sw - 0.019, dash - 0.331],
      [-seat.x + 0.169, sw, dash - 0.319],
    ],
    0.016,
  );
  b.line(
    black,
    [
      [-seat.x, sw, dash - 0.325],
      [-seat.x, sw - 0.154, dash - 0.355],
    ],
    0.022,
  );
  if (!sedan) {
    b.box(black, [-seat.x, sw + 0.04, dash - 0.11], [0.182, 0.093, 0.049], truck ? 0.22 : 0.59);
    b.box(glass, [-seat.x, sw + 0.04, dash - 0.148], [0.161, 0.072, 0.017], 0.21);
  }
  const width = sedan ? 0.18 : truck ? 0.197 : 0.112;
  const screenY = sedan ? sw - 0.006 : truck ? sw + 0.04 : upper + 0.046;
  b.box(black, [0, screenY, dash - 0.171], [width, width * 0.63, 0.016], 0.135, 12, 0.18);
  b.box(glass, [0, screenY, dash - 0.181], [width - 0.009, width * 0.63 - 0.009, 0.009], 0.12, 12, 0.18);

  for (const side of [-1, 1]) {
    const x = side * seat.x,
      z = seat.z;
    b.box(exterior ? hide : black, [x, y + 0.23, z - 0.302], [0.234, 0.332, 0.078], 0.54, 14, -0.21);
    b.box(hide, [x, head, z - 0.347], [sedan ? 0.102 : 0.145, 0.104, 0.074], truck ? 0.3 : 0.58, 14);
    for (const sign of [-1, 1]) {
      b.line(
        trim,
        [
          [x + sign * 0.062, y + 0.5, z - 0.35],
          [x + sign * 0.062, head, z - 0.35],
        ],
        0.009,
      );
    }
    if (exterior) {
      const rear = truck ? -0.903 : -1.238;
      b.box(hide, [x, head - 0.07, rear], [0.139, 0.118, 0.095], 0.43, 10);
      b.box(hide, [x, y + 0.228, rear], [0.328, 0.32, 0.108], 0.46, 10, -0.18);
      const edge = side * (truck ? 0.833 : 0.762);
      const mid = truck ? 0.018 : -0.427;
      const depth = truck ? 1.136 : 1.435;
      b.box(black, [edge, c.belt - 0.326, mid], [0.061, 0.311, depth], 0.18, 10);
      b.box(carbon, [edge * 0.934, c.belt - 0.109, mid], [0.038, 0.059, depth], 0.33, 10);
      if (truck) {
        // Inner trim follows the sloping A-pillar and the rear quarter glass.
        b.grid(carbon, 1, 2, (u, v) => [
          side * mix(0.831, 0.649, v),
          mix(1.238, 1.812, v),
          mix(1.165, 0.563, v) + 0.141 * u,
        ]);
        b.grid(black, 2, 3, (u, v) => [
          side * mix(0.821, 0.657, v) - side * 0.091 * u,
          mix(1.255, 1.804, v),
          mix(-0.618, -0.803, min(1, v * 2.4)) - u * mix(0.446, 0.216, v),
        ]);
      }
      continue;
    }

    b.box(black, [x, (y + mat.y) / 2 - 0.056, z], [0.235, (y - mat.y) / 2 - 0.023, 0.221], 0.26);
    b.box(hide, [x, y - 0.043, z], [0.244, 0.067, 0.255], 0.39, 20);
    b.box(hide, [x, y + 0.246, z - 0.282], [0.222, 0.314, 0.078], 0.58, 20, -0.209);
    // Recessed panels on the open face of the seat back.
    for (const height of [0.166, 0.31, 0.414]) {
      b.line(
        piping,
        range(-0.142, 0.142, 14).map((dx) => {
          const h = height + (sedan ? 0.04 : 0.008) * (1 - abs(dx) / 0.142);
          const f = pow(abs(dx / 0.222), 3.45) + pow(abs((h - 0.23) / 0.314), 3.45);
          return [x + dx, y + h, z - 0.282 - (h - 0.246) * 0.212 + 0.08 * pow(1 - f, 0.29)];
        }),
        0.0019,
      );
    }

    // Shape the insert with rolled edges instead of a flat stained decal.
    const panel = (dx, dz) => [x + dx, seat.y + cushion(dx, dz) - 0.042 * pow(abs(dz / 0.229), 12), z + dz];
    b.grid(hide, 16, 24, (u, v) => panel((u - 0.5) * 0.327, (v - 0.5) * 0.458));
    for (const s of [-1, 1]) {
      const dx = x + s * 0.2;
      b.oval(hide, [dx, y + 0.013, z], [0.062, 0.067, 0.238], truck ? 0.48 : 0.64, 20, -0.042);
      b.oval(hide, [dx, y + 0.232, z - 0.236], [0.064, 0.272, 0.086], 0.72, 18, -0.23);
      for (const d of [0.142, 0.149])
        b.line(
          d < 0.148 ? "dac2a1" : piping,
          range(-0.195, 0.208, 22).map((dz) => panel(s * d, dz)),
          0.00145,
          4,
        );
      const shoulder = range(0.064, 0.433, 12).map((h) => [
        x + s * (0.155 - 0.095 * h),
        y + h,
        z - 0.149 - h * 0.211,
      ]);
      b.line(piping, shoulder, 0.002);
    }
    // Buckle, power seat switches and the exposed seat rail.
    b.box(black, [x - side * 0.252, y + 0.016, z - 0.149], [0.019, 0.051, 0.032], 0.3);
    b.box("ab2e24", [x - side * 0.252, y + 0.064, z - 0.149], [0.016, 0.006, 0.023]);
    b.box(carbon, [x + side * 0.228, y - 0.133, z + 0.02], [0.026, 0.049, 0.186], 0.43);
    for (const dz of [-0.073, 0.044])
      b.box(trim, [x + side * 0.255, y - 0.131, z + dz], [0.007, 0.012, 0.039], 0.35, 10, dz < 0 ? 1.1 : 0);
    b.box("343641", [x + side * 0.176, mat.y + 0.021, z], [0.019, 0.027, 0.263]);

    const fx = side * mat.x,
      fz = mat.z,
      fw = mat.reach + 0.056;
    const depth = dash - fz - 0.088;
    b.box(["474853", MAT.carpet], [fx, mat.y - 0.013, fz], [fw, 0.013, depth], 0.146, 16);
    for (const inset of [0.006, 0.017]) {
      const bend = (n) => Math.sign(n) * pow(abs(n), 0.27);
      b.line(
        inset < 0.01 ? black : "696a6c",
        range(0, tau, 44).map((a) => [
          fx + (fw - inset) * bend(sin(a)),
          mat.y,
          fz + (depth - inset) * bend(cos(a)),
        ]),
        inset < 0.01 ? 0.006 : 0.0019,
      );
    }
    for (const d of [-1, 1])
      b.oval(seal, [fx + d * (fw - 0.044), mat.y, fz - depth + 0.049], [0.016, 0.003, 0.016], 1, 10);
  }
  if (exterior) {
    // Opaque trim under the dashboard and rear glass prevents seeing
    // the inside of the wheel arches or the truck bed through the seats.
    const cowl = truck ? 1.273 : 0.944;
    b.box(black, [0, upper - 0.295, cowl], [R - 0.112, 0.31, truck ? 0.334 : 0.201], 0.12, 10);
    b.box(hide, [0, y + 0.228, truck ? -0.903 : -1.238], [0.181, 0.32, 0.108], 0.46, 10, -0.18);
    b.box("21252d", [0, y - 0.111, 0], [R - 0.128, 0.111, 1.08], 0.24, 10);
    if (truck) b.box(black, [0, 0.902, -1.184], [0.884, 0.392, 0.053], 0.087, 12);
    else b.box(black, [0, y + 0.381, -1.698], [0.779, 0.093, 0.401], 0.156, 12);
    return b;
  }

  // Door opening, console and footwell. Only the Q7 has a shift lever.
  const floor = mat.y - 0.027;
  b.box("202128", [0, floor - 0.047, 0.027], [R, 0.048, dash + 0.173]);
  b.box(black, [0, (upper + floor) / 2, dash + 0.14], [R - 0.064, (upper - floor) / 2, 0.162]);
  b.box(black, [-R + 0.069, (upper + floor) / 2, 0], [0.073, (upper - floor) / 2, dash]);
  b.box(hide, [-R + 0.141, y + 0.114, 0.096], [0.047, 0.092, dash - 0.162], 0.35);
  b.box([c.paint, MAT.paint], [R - 0.065, floor, 0.043], [0.083, 0.061, dash + 0.093], 0.27);
  b.box(black, [R - 0.067, floor + 0.043, 0.046], [0.066, 0.029, dash + 0.075]);
  b.box(trim, [R - 0.059, floor + 0.073, 0.111], [0.036, 0.006, 0.331]);
  b.box(black, [0, (floor + y) / 2, 0.067], [consoleWidth, (y - floor) / 2 + 0.012, dash - 0.11]);
  b.box(trim, [0, y + 0.011, 0.227], [consoleWidth, 0.012, 0.322]);
  b.box(truck ? "604939" : "232731", [0, y + 0.022, 0.227], [consoleWidth - 0.008, 0.01, 0.321]);
  b.box(hide, [0, y + 0.061, -0.213], [consoleWidth, 0.053, 0.23], 0.43);
  for (const z of [0.106, 0.24]) {
    b.oval(trim, [0, y + 0.034, z], [0.064, 0.008, 0.064], 0.82);
    b.oval(seal, [0, y + 0.038, z], [0.057, 0.009, 0.057], 0.91);
  }
  if (!truck && !sedan) {
    b.box(seal, [0, y + 0.089, 0.418], [0.041, 0.062, 0.046], 0.45);
    b.box(trim, [0, y + 0.141, 0.412], [0.05, 0.023, 0.052], 0.38);
    b.oval(metal, [0.083, y + 0.047, 0.324], [0.03, 0.017, 0.03], 0.6);
  } else {
    b.box(black, [0, y + 0.057, 0.435], [consoleWidth - 0.017, 0.019, 0.116], 0.22, 12, -0.244);
  }
  b.box(
    truck ? "876950" : sedan ? "827d75" : "544a43",
    [0, upper - 0.108, dash - 0.087],
    [R - 0.117, 0.054, 0.039],
    0.26,
  );
  b.line(
    stripe,
    [
      [-R + 0.134, upper - 0.071, dash - 0.131],
      [R - 0.134, upper - 0.071, dash - 0.131],
    ],
    0.003,
  );
  b.box("272930", [0.484, upper - 0.249, dash - 0.058], [0.295, 0.094, 0.069], 0.32);
  b.box(trim, [0.465, upper - 0.19, dash - 0.128], [0.069, 0.005, 0.004]);
  if (!sedan) {
    const vents = truck ? [0.283, 0.672] : [0.474];
    for (const x of vents) {
      const w = truck ? 0.059 : 0.213;
      b.box(black, [x, upper - 0.115, dash - 0.121], [w, 0.032, 0.012]);
      for (const v of [-0.014, 0, 0.014])
        b.line(
          trim,
          [
            [x - w + 0.009, upper - 0.114 + v, dash - 0.135],
            [x + w - 0.009, upper - 0.114 + v, dash - 0.135],
          ],
          0.002,
        );
    }
  }
  return b;
}

// The local origin is the centre of the suction slot, not the hose swivel.
function interiorTool(name) {
  const b = new Assembly(),
    wet = name === "upholstery";
  const lip = wet ? ["8cbdc9", MAT.metal] : carbon;
  b.box(black, [0, 0.004, 0], [0.015, 0.004, 0.079], 0.21);
  b.box(lip, [0, 0.017, 0], [0.019, 0.013, 0.081], 0.27);
  b.grid(wet ? ["79bbcd", MAT.glass] : "353a43", 24, 7, (u, v) => [
    0.083 * v + (0.016 + v * 0.011) * cos(tau * u),
    0.015 + 0.096 * v,
    mix(0.08, 0.026, v) * sin(tau * u),
  ]);
  for (const s of [-1, 1])
    b.line(
      lip,
      [
        [0, 0.018, s * 0.077],
        [0.079, 0.115, s * 0.023],
      ],
      0.004,
    );
  const hose = (u) => [0.072 + 0.787 * u, 0.1 + 0.433 * u - 0.253 * u * u, -0.157 * u];
  b.line("141820", range(0, 1, 16).map(hose), 0.027, 16);
  b.line(wet ? "268799" : "24689c", [hose(0), hose(0.116)], 0.034, 16);
  b.line(black, [hose(0.087), hose(0.226)], 0.032, 16);
  b.line(metal, [hose(0.204), hose(0.22)], 0.033, 16);
  for (const u of range(0.23, 0.668, 29)) b.line("2e323d", [hose(u), hose(u + 0.008)], 0.03, 10);
  // Keep the cleaning shader off the moving tool itself.
  for (let i = 3; i < b.c.length; i += 4) b.c[i] += 8;
  return b;
}

function interiorPass(c, seat, t, part, action, tool) {
  const center = interiorView(c, seat);
  const ease = (a, b) => 0.5 - 0.5 * cos(PI * clamp((t - a) / (b - a)));
  // Two overlapping, continuous passes. Lift the head only on entry and exit.
  const x = center.reach * (2 * (ease(0.263, 0.476) - ease(0.532, 0.752)) - 1);
  const z = 0.064 * (2 * ease(0.476, 0.532) - 1);
  const lift = 1 - ease(0.198, 0.263) + ease(0.752, 0.84);
  part.position.set(
    center.x + x + 0.83 * lift * lift,
    center.y + (seat ? cushion(x, z) : 0) + 0.186 * lift,
    center.z + z,
  );
  part.rotation.set(seat ? -0.044 : 0, 0, seat ? 0.58 * x : 0);
  part.visible = lift < 1;
  action.set(seat ? 5 : 4, t, center.x + x, center.z + z);
  tool.set(center.x, center.y, center.z, center.reach);
  const phase = t < 0.198 ? "before" : t >= 0.84 ? "result" : seat ? "extract" : "pickup";
  return seat ? { phase, extractor: part.visible } : { phase, nozzle: part.visible };
}

// Compute coverage from the two swept slots, not from frame history. This
// keeps replay, low frame rates and package transitions deterministic.
const interiorGLSL = `
  if(action.x==4. || action.x==5.){
    bool seat=action.x==5.;
    bool leather=t>4.5 && t<5.5;
    bool carpet=t>5.5 && t<6.5;
    vec2 q=p.xz-tool.xz;
    vec2 slot=p.xz-action.zw;
    float tm=action.y;
    if(leather){
      vec2 uv=vec2(p.x,p.z+p.y*.87);
      float grain=hash(floor(uv*485.));
      float ao=1.-smoothstep(.06,.122,abs(p.y-tool.y));
      if(seat) col*=1.-.34*ao*(1.-smoothstep(-.209,-.074,q.y));
      col*=.964+.076*grain;
      col+=vec3(.094,.071,.043)*pow(max(0.,1.-abs(dot(V,N))),2.);
      // Upholstery grain stays visible through both wet and stained areas.
      if(seat && abs(q.x)<.157 && abs(q.y)<.21 && abs(p.y-tool.y)<.027){
        vec2 cell=uv*133.;
        float details=1.-smoothstep(.38,1.1,length(fwidth(cell)));
        cell.x+=.5*mod(floor(cell.y),2.);
        float perforation=1.-smoothstep(.093,.24,length(fract(cell)-.5));
        float insert=(1.-smoothstep(.138,.151,abs(q.x)))*(1.-smoothstep(.182,.209,abs(q.y)))*
                     (1.-smoothstep(.012,.026,abs(p.y-tool.y)));
        col*=1.-.42*perforation*details*insert;
        col*=1.-.19*smoothstep(.093,.142,abs(q.x))*insert;
        float seam=model>1.5 ? abs(fract((q.y+.013)*9.)-.5)/9. :
          model<.5 ? abs(abs(q.x)-.098) : abs(abs(q.y)-.109-.03*abs(q.x)/.157);
        col*=1.-.26*(1.-smoothstep(.001,.004,seam))*insert;
        col+=.049*(1.-smoothstep(.001,.01,abs(seam-.009)))*insert;
      }
    }
    if(carpet){
      float pile=hash(floor(p.xz*343.));
      col*=.86+.23*pile+.043*sin(p.x*654.);
      if(!seat){
        // Soft occlusion under the seat lip and centre console.
        col*=.69+.31*smoothstep(-.229,-.079,q.y);
        col*=.68+.32*smoothstep(-.22,-.077,q.x);
      }
      if(model<.5) col*=.82+.18*smoothstep(.01,.1,abs(fract(p.z*44.)-.5));
    }
    if((seat && leather || !seat && carpet) && abs(p.y-tool.y)<.026 && abs(q.x)<tool.w+.026 && abs(q.y)<.158){
      float first=tm<.476 ? smoothstep(-.014,.008,-slot.x) : 1.;
      float second=tm<.532 ? 0. : smoothstep(-.014,.008,slot.x);
      first*=smoothstep(.24,.263,tm)*(1.-smoothstep(.072,.08,abs(q.y+.064)));
      second*=1.-smoothstep(.072,.08,abs(q.y-.064));
      float clean=max(first,second);
      float mask=(1.-smoothstep(tool.w-.024,tool.w-.001,abs(q.x)))*
                 (1.-smoothstep(.111,.137,abs(q.y)));
      float fleck=hash(floor(q*231.));
      float area=length(q/vec2(tool.w,.133))+.04*sin(84.*q.x+53.*q.y)+.04*cos(q.y*95.);
      mask*=1.-smoothstep(.74,1.19,area);
      if(seat){
        vec2 a=q*vec2(9.7,11.2);
        float pool=length(a)+.081*sin(a.x*11.+a.y*5.)+.078*cos(a.y*17.-a.x*4.)
                   +.102*fleck+.041*sin(27.*(a.x+a.y));
        float stain=(1.-smoothstep(.59,1.16,pool))*.71+.19*(1.-smoothstep(.015,.15,abs(pool-.89)));
        float splatter=length(fract(q*57.)-.5)+.13*fleck;
        stain+=.38*step(.89,hash(floor(q*57.)))*(1.-smoothstep(.22,.34,splatter));
        col*=1.-vec3(.58,.72,.81)*stain*(1.-clean)*mask;
        // The damp band follows the head and fades after suction.
        float wet=clean*mask*(.23+.77*(1.-smoothstep(.015,.13,abs(slot.x))))*
                  (1.-smoothstep(.752,.84,tm));
        col=col*(1.-.213*wet)+vec3(.011,.025,.036)*wet;
      }else{
        // Offset individual crumbs in the suction zone without sliding
        // the surrounding carpet. Each grain has a light edge and a shadow.
        vec2 v=q+.31*slot*exp(-665.*slot.x*slot.x)*(1.-smoothstep(.069,.09,abs(slot.y)))*
                 smoothstep(.24,.263,tm);
        vec2 cell=floor(v*46.);
        float seed=hash(cell+model*29.);
        vec2 grain=fract(v*46.)-.28-.44*vec2(hash(cell+6.),hash(cell+14.));
        vec2 skew=grain*vec2(1.35,.87);
        float size=.094+.17*hash(cell+21.)+.071*fleck;
        float crumbs=step(.61,seed)*(1.-smoothstep(size-.061,size,length(skew)));
        float shadow=step(.61,seed)*(1.-smoothstep(size-.06,size+.085,length(skew-.085)));
        float dirt=mask*(1.-clean);
        col=mix(col,vec3(.54,.435,.307),(.07+.37*fleck)*dirt);
        col*=1.-.61*shadow*dirt;
        col=mix(col,mix(vec3(.69,.451,.199),vec3(1.,.908,.689),seed*fleck),crumbs*dirt);
      }
    }
    float overlap=smoothstep(.24,.263,tm)*(1.-smoothstep(.752,.776,tm));
    vec2 gap=vec2(slot.x,max(0.,abs(slot.y)-.072));
    float contact=.59*exp(-1460.*dot(gap,gap));
    vec2 shade=slot-vec2(.071,-.026);
    contact+=.27*exp(-241.*dot(shade,shade));
    col*=1.-contact*overlap*exp(-140.*pow(abs(p.y-tool.y),2.));
  }
`;
