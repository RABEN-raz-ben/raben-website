// Soft-box studio lights in reflection space. No remote textures or HDR decoder.
function studioMaterial(c) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      model: { value: c.id === "private" ? 1 : c.id === "suv" ? 2 : 0 },
      wheels: { value: new THREE.Vector4(c.wheel, c.rim, ...c.axles) },
      action: { value: new THREE.Vector4() },
      tool: { value: new THREE.Vector4() },
    },
    vertexShader: `
      attribute vec4 finish;
      varying vec4 surface;
      varying vec3 p,n;
      void main(){
        surface=finish;
        p=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec4 surface;
      varying vec3 p,n;
      uniform vec4 action,tool,wheels;
      uniform float model;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float band(float z,float a,float b,float f){
        return smoothstep(a-f,a,z)*(1.-smoothstep(b,b+f,z));
      }
      float noise2(vec2 uv) {
        vec2 i=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      ${bonnetFunctions}
      void main(){
        vec3 V=normalize(cameraPosition-p);
        vec3 N=normalize(n);
        if(dot(N,V)<0.) N=-N;
        vec3 r=reflect(-V,N);
        float t=mod(surface.a,8.);
        vec3 c=surface.rgb;
        // The base finishes are stored in display space. Use a soft shoulder
        // for the highlights, reserving the brightest values for lamp optics.
        float eye=clamp(dot(N,V),0.,1.);
        float edge=pow(1.-eye,3.);
        float key=clamp(.48+.46*N.y+.23*N.x-.16*N.z,0.,1.);
        float ao=smoothstep(.035,.69,p.y);
        vec3 sky=vec3(.857,.929,1.);
        vec3 warm=vec3(1.,.968,.91);
        float u=r.x+.128*p.x, v=r.z+.094*p.z;
        float h=r.y+.092*p.y+.024*p.z;
        float wall=band(h,.084,.43,.163)*(.76+.24*cos(v*5.));
        float floorLight=band(h,-.56,-.23,.17);
        float studio=.032+.18*smoothstep(-.02,.83,h)+.32*wall+.135*floorLight;
        float bank=band(u,-.67,-.39,.052)*band(v,-1.15,.69,.096)*smoothstep(.1,.4,h);
        float mainBox=band(h,.53,.78,.048)*band(v,-1.02,.49,.15);
        float strip=band(h,.05,.078,.022)*band(v,-1.09,.76,.19);
        float top=band(v,-.84,-.67,.061)*band(u,-1.1,.27,.088)*smoothstep(.03,.34,h);
        float rim=band(v,.58,.64,.032)*smoothstep(-.26,.28,h);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.43,.73,-.54)))),68.);
        float spec=.52*bank+.43*mainBox+.47*strip+.19*top+.27*rim+.59*glint;
        vec3 refl=sky*(studio+spec)+warm*.085*band(u,.42,.79,.18)*max(h,0.);
        vec3 col;
        float opacity=1.;
        #ifdef GLAZING
            // Shallow angles reflect the light banks. At normal incidence
            // the dash, headrests and far windows remain visible.
            float rear=1.-smoothstep(-.54,-.08,p.z);
            opacity=clamp(.64+.13*rear+.38*edge+.16*spec+.1*smoothstep(.72,1.,N.y),.56,.96);
            col=vec3(.039,.074,.102)+sky*(.19*studio+.27*spec+.12*edge);
            if(model==2.){
              float privacy=smoothstep(.58,.91,abs(N.x))+.44*rear;
              opacity=min(.97,opacity+.09+.09*privacy);
              col*=.91-.16*privacy;
            }
            col+=warm*.04*band(h,.38,.72,.1);
        #else
        if(t>.5 && t<1.5){
          float body=.43+.46*key+.125*ao;
          vec3 base=c*body*(.78+.24*studio);
          float broad=pow(max(0.,dot(r,normalize(vec3(-.46,.66,-.59)))),8.);
          float flake=hash(floor((p.xz+p.y*vec2(.53,.37))*1410.))-.5;
          float grazing=.19+.48*edge;
          col=base*(1.-edge*.5)+sky*(.245*studio+.117*broad)+refl*grazing;
          col+=warm*spec*(.12+.14*key)+(.012+.033*broad)*flake;
          col*=.57+.43*ao;
          col*=1.-.17*band(p.y,.28,.52,.18)*abs(N.x);
          col+=sky*.104*band(h,.396,.426,.058)*smoothstep(.58,.99,abs(N.x));
          if(model==2.){
            // Pearl white keeps a cool grazing reflection and a warm diffuse
            // layer. Spread the clear coat highlights over the curved panels.
            vec3 pearl=c*(.46+.42*key+.1*ao)*(.89+.13*studio);
            pearl+=sky*(.066*studio+.078*broad+.056*edge)+warm*.096*spec;
            pearl+=(sky*.016+warm*.012)*flake;
            col=mix(col,pearl*(.65+.35*ao),.65);
          }
        }else if(t>1.5 && t<2.5){
          col=c*.26+refl*vec3(.25,.29,.32)*(.54+.46*key)+sky*.115*edge;
        }else if(t>2.5 && t<3.5){
          col=c*(.12+.44*key+.43*studio)+refl*.46;
          col*=.68+.32*smoothstep(.03,.41,p.y);
        }else if(t>3.5 && t<4.5){
          col=c*(.84+.11*key+.06*edge);
          if(c.r>c.g*2.) col*=.79+.22*band(fract(p.y*111.),.18,.61,.12)+.12*spec;
        }else if(t<.5){
          col=c*(.61+key*.73)+sky*(.038*studio+.028*spec+.034*edge);
          col*=.57+.43*ao;
        }else if(t>6.5){
          col=c*(.67+.51*key)+sky*(.14*studio+.22*spec+.21*edge);
          // The face and rounded lip catch light separately from the rubber.
          float radius=length(vec2(p.y-wheels.x,min(abs(p.z-wheels.z),abs(p.z-wheels.w))));
          col+=sky*(.065*band(radius,wheels.y-.012,wheels.y,.004)+.044*max(N.y,0.));
          col*=.64+.36*smoothstep(.012,.26,p.y);
        }else{
          col=c*(.39+.69*key)*(.66+.34*ao);
          col+=(hash(floor((p.xz+p.y)*540.))-.5)*.039;
        }
        if(t>1.5 && t<2.5 && model==1. && p.z>1.77 && p.y<.786){
          float x=abs(p.x);
          float level=.647+.245*(x-.51);
          vec2 lens=vec2(x-.68,p.y-level+.042)*vec2(25.,51.);
          float ring=band(length(lens),.52,.88,.14);
          float led=band(p.y-level,-.012,0.,.004);
          col+=sky*(.78*led+.12*band(p.y-level,-.016,0.,.024)+.31*ring+
                    .69*exp(-dot(lens,lens)*3.)+.15*band(p.y-level,-.062,-.052,.008));
        }
        if(t>1.5 && t<2.5 && model>1.5 && p.z>1.86 && p.y<1.01){
          float x=abs(p.x);
          float level=.899+.077*(x-.53);
          float bar=band(p.y-level,-.006,.006,.005);
          float optics=band(p.y-level,-.066,-.023,.003)*band(fract(x*22.),.05,.75,.055);
          float turn=band(x,.536,.548,.004)*band(p.y-level,-.055,.004,.004);
          col+=vec3(.79,.93,1.)*(bar+.54*optics+turn);
        }
        if(model>1.5 && t>1.5 && t<2.5 && p.z< -1.9 && p.y<1.2){
          col=vec3(.47,.016,.039)+vec3(.6,.034,.057)*band(fract(p.y*16.),.15,.5,.04);
        }
        #endif
        if(surface.a<8. && action.x>0.){
          float time=action.y;
          if(action.x==1.){
            // Use metres on the panels. Lower sections drain later, so the
            // foam hangs off sills after the roof has already rinsed clean.
            vec2 uv=vec2(p.z+.13*p.x, p.y+p.x*.71);
            float fleck=hash(floor(uv*287.));
            float patchy=noise2(uv*13.);
            float grime=noise2(uv*41.+patchy*3.);
            float low=1.-smoothstep(.16,1.25,p.y);
            float dust=clamp(.075+.27*low+.39*grime+.23*fleck-.43*patchy,0.,.88);
            float run=noise2(vec2(uv.x*41.,uv.y*3.+time*6.));
            float impact=band(time,.056,.6,.002)+band(time,.669,.94,.005);
            float spraySpot=impact*(1.-smoothstep(.06,.29,length((p-tool.xyz)*vec3(1.,1.,.81))));
            float lag=(.09+.43*low)*(.38+run)+.087*(grime-.5);
            float pass=p.z-action.z-lag;
            if(action.w==2.) pass-=.35*(1.-smoothstep(.665,.702,time));
            float wet=action.w>.5?1.:smoothstep(-.13,.11,pass)*smoothstep(.055,.094,time);
            wet=max(wet,smoothstep(.266,.294,time));
            float suds=action.w<.5?0.:action.w<1.5?
              max(smoothstep(-.14,.1,action.z-p.z-lag)*smoothstep(.294,.319,time),smoothstep(.568,.611,time)):
              1.-smoothstep(-.17,.19,pass);
            float rinse=action.w>1.5?max(smoothstep(-.05,.17,pass),smoothstep(.917,.972,time)):0.;
            suds*=1.-smoothstep(.916,.97,time);
            float film=wet*(1.-smoothstep(.907,.985,time));
            suds=action.w==1.?max(suds,spraySpot):suds*(1.-spraySpot);
            vec3 soil=mix(vec3(.345,.259,.185),vec3(.68,.557,.424),.71*patchy+.28*fleck);
            col=mix(col,soil*(.69+.34*key),dust*(1.-.51*wet)*(1.-rinse));
            col+=sky*(film*(.036+.059*spec+.044*smoothstep(.74,.89,run))+.13*spraySpot);
            float lather=.59+.23*key+.086*patchy+.096*grime+.047*fleck;
            vec3 foam=vec3(.927,.97,1.)*lather;
            float coverage=suds*(.73+.21*grime-.18*low+.064*run);
            col=mix(col,foam,coverage);
            opacity=mix(opacity,1.,suds);
          }
          ${bonnetGLSL}
          #ifndef GLAZING
            ${interiorGLSL}
          #endif
        }
        vec3 peak=max(vec3(0.),col-.79);
        col=min(col,vec3(.79))+peak/(1.+peak*4.85);
        gl_FragColor=vec4(col,opacity);
      }`,
  });
}

function makeStudio(canvas, context, c, existing) {
  const render = existing || new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const interiorBackground = new THREE.Color(0x141920);
  const world = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(24, 1, 0.025, 65);
  const geo = shape(c),
    shader = studioMaterial(c);

  const shell = loadMesh(c, geo, shader);
  world.add(shell);
  const care = careScene(world, shader, c, geo);
  const pivot = new THREE.Vector3(0, c.belt * 0.766, 0);
  // Bound the nearest tyre contact patch through a full turn. In a short,
  // wide viewport the foam camera needs more clearance than the body width implies.
  const tyreDepth = Math.hypot(c.track, max(-c.axles[0], c.axles[1])) + 0.08;
  const bottomSlope = Math.tan((camera.fov * PI) / 360) * 0.91;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { halfTrack: { value: c.track }, axles: { value: new THREE.Vector2(...c.axles) } },
      vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q;uniform vec2 axles;uniform float halfTrack;
    void main(){
      vec2 wheel=vec2(abs(q.x)-halfTrack+.086,min(abs(q.y+axles.x),abs(q.y+axles.y)));
      vec2 f=vec2(q.x/(halfTrack*1.25),q.y/(axles.y*1.63));
      float h=exp(-1.84*(pow(abs(f.x),4.)+pow(abs(f.y),6.)));
      float shade=.72*h+.31*exp(-dot(f,f)*1.51)+.89*exp(-dot(wheel,wheel)*29.);
      gl_FragColor=vec4(.009,.013,.026,min(.96,shade));
    }`,
    }),
  );

  ground.rotation.x = -PI / 2;
  ground.position.y = -0.003;
  world.add(ground);
  // Submit the programs together so the GPU driver can compile in parallel.
  render.compile?.(world, camera);
  function resize(w, h, dpr, quality) {
    const ratio = min(dpr, 2, sqrt(1750000 / (w * h))) * quality;
    render.setSize(max(1, Math.round(w * ratio)), max(1, Math.round(h * ratio)), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function view(yaw, elevation, target, dist) {
    camera.position
      .set(sin(yaw) * cos(elevation), sin(elevation), cos(yaw) * cos(elevation))
      .multiplyScalar(dist)
      .add(target);
    camera.lookAt(target);
  }
  function draw(yaw = 0.788, el = 0.215, service = "", progress = 0, clock = 0) {
    const span = geo.front - geo.back;
    const focus = pivot.clone();
    focus.y -= 0.164 * el + 0.048 + (geo.pickup ? 0.095 : 0);
    focus.addScaledVector(new THREE.Vector3(-cos(yaw), 0, sin(yaw)), sin(yaw * 2) * 0.21);
    const portrait = clamp((1.1 - camera.aspect) / 0.42);
    const size = span * (geo.pickup ? 1.218 : geo.suv ? 1.235 : 1.213) * (1 - portrait * 0.105);
    let dist = max(geo.pickup ? 3.346 : geo.suv ? 2.99 : 2.55, size / camera.aspect) * 2.36;
    const state = care(service, progress, canvas.height);
    const inside = service === "upholstery" || service === "vacuum",
      fabric = service === "upholstery";
    const hood = service === "polish" || service === "nano";
    const zoom = clamp(progress / 0.156) * clamp((1 - progress) / 0.096);
    const k = zoom * zoom * (3 - 2 * zoom);
    shell.visible = ground.visible = !inside;
    world.background = inside ? interiorBackground : null;
    shell.position.y = service ? 0 : 0.012 + 0.011 * sin(clock * 0.00145);
    if (inside) {
      const { x, y, z } = interiorView(c, fabric);
      // Establish the passenger area from the open doorway, with the sill and
      // dashboard still in frame. Keep the tool's working area fixed in view.
      focus
        .set(0.22, c.seat + 0.05, fabric ? 0.035 : 0.25)
        .lerp(vec([x, y + (fabric ? 0.052 : 0.072), z]), k);
      dist = mix(
        max(1.98, min(2.69, 4.09 / camera.aspect)),
        min(2.36, max(fabric ? 1.37 : 1.58, (fabric ? 2.25 : 2.55) / camera.aspect)),
        k,
      );
      yaw = mix(fabric ? 1.24 : 2.085, fabric ? 0.815 : 1.93, k);
      el = mix(0.67, fabric ? 0.98 : 1.09, k);
    } else if (hood) {
      const nano = service === "nano";
      focus.lerp(vec(geo.contact(0, 0.5)), k);
      dist = mix(dist, nano ? max(0.89, 1.56 / camera.aspect) : max(1.57, 2.93 / camera.aspect), k);
      yaw = mix(yaw, 0.25, k);
      el = mix(el, 0.69, k);
    } else if (service) {
      focus.lerp(vec([0, c.belt * 0.96, 0]), k);
      dist *= 1 + 0.045 * k;
      yaw = mix(yaw, 1.056, k);
      el = mix(el, 0.295, k);
    }
    if (!inside && !hood) {
      const drop = focus.y * cos(el) + tyreDepth * sin(el);
      const near = tyreDepth * cos(el) - focus.y * sin(el);
      dist = max(dist, near + drop / bottomSlope);
    }
    view(yaw, el, focus, dist);
    render.render(world, camera);
    return { phase: "wide", ...state, vehicle: c.id, triangles: render.info.render.triangles };
  }
  function dispose() {
    const materials = new Set(),
      geometries = new Set();
    world.traverse((item) => {
      if (item.geometry) geometries.add(item.geometry);
      if (item.material) materials.add(item.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }
  return { draw, resize, dispose, render, triangles: shell.geometry.index.count / 3 };
}
