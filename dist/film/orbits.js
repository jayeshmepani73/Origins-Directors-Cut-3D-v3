/* ORIGINS | Act IV. A single trajectory across the planetary nursery.
   All surfaces and orbital positions are evaluated in object space. The two
   projected observation maps are the SDO and LRO plates credited in the atlas. */
window.buildOrbits = function buildOrbits(T, root, api) {
  'use strict';
  const { PI, sin, cos, sqrt, pow, min, max } = Math, TAU = PI * 2;
  const s = (a,b,x) => { const u = min(1,max(0,(x-a)/(b-a))); return u*u*(3-2*u); };
  const span = (p,a,b,c,d) => s(a,b,p)*(1-s(c,d,p));
  let seed = 0x3bc38f;
  const rnd = () => (seed = (Math.imul(1664525,seed)+1013904223) >>> 0)/4294967296;
  function add(parent,thing) { parent.add(thing); return thing; }
  const V = T.Vector3;
  const group = parent => add(parent,new T.Group());
  const color = (size,tint,alpha,parent) => {
    const dot = add(parent,api.glow(size,tint,alpha));
    dot.material.depthWrite = false;
    dot.renderOrder = 6;
    return dot;
  };
  // Two neighboring 3D noise slices packed into RG. Hardware interpolation
  // supplies four XY corners per slice in one lookup. No seams at the poles.
  const lattice = new Uint8Array(256*256*2);
  for(let i=0;i<lattice.length;i+=2)lattice[i] = rnd()*256;
  for(let i=0;i<65536;i++){
    const next = ((i+37)&255) | ((i+17*256)&65280);
    lattice[i*2+1] = lattice[2*next];
  }
  const field = new T.DataTexture(lattice,256,256,T.RGFormat,T.UnsignedByteType);
  field.minFilter = field.magFilter = T.LinearFilter;
  field.wrapS = field.wrapT = T.RepeatWrapping; field.needsUpdate = true;
  const globals = {
    grain:{value:field}, now:{value:0}, beat:{value:0}, flash:{value:0},
    sunPos:{value:new V()}, detail:{value:1}, cooling:{value:0}
  };
  const noise = `
    uniform sampler2D grain;
    uniform float now,beat,flash,cooling,detail;
    uniform vec3 sunPos;
    float sat(float v){return clamp(v,0.0,1.0);}
    float n3(vec3 p) {
      vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      vec2 st=(i.xy+i.z*vec2(37.,17.)+f.xy+.5)/256.;
      vec2 z=texture2D(grain,st).rg;
      return mix(z.x,z.y,f.z);
    }
    float ridge(vec3 a){
      return .55*n3(a)+.27*n3(a*2.11+4.76)+.13*n3(a*4.42-7.)+.05*n3(a*9.25);
    }
    float haze(vec3 a){
      return .70*n3(a)+.30*n3(a*2.11-3.);
    }`;
  function shader(vertexShader,fragmentShader,values={},opts={}) {
    const uniforms = {...globals};
    for(const [k,value] of Object.entries(values))uniforms[k]={value};
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,...opts});
  }
  const additive = {transparent:true,blending:T.AdditiveBlending,depthWrite:false};
  const sphere = new T.SphereGeometry(1,112,64);
  const surface = `
    varying vec3 objectN,worldN,world;
    void main() {
      world = (modelMatrix*vec4(position,1.)).xyz;
      objectN = position;
      worldN = mat3(modelMatrix)*normal;
      gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
    }`;
  const vary = 'varying vec3 objectN,worldN,world;\n';
  const body = (parent,fs,params) => add(parent,new T.Mesh(sphere,shader(surface,noise+vary+fs,params)));
  // Back faces of a concentric sphere measure actual tangent distance to the
  // visible limb. The glow remains concentric in oblique orbital views.
  function atmosphere(parent,scale,tint,fringe) {
    const m = shader(`
      varying vec3 local,eye;
      uniform float shell;
      void main(){
        local=position*shell;
        vec3 view=(modelViewMatrix*vec4(position,1.)).xyz;
        float invRadius=shell/length(modelViewMatrix[0].xyz);
        eye=-vec3(dot(normalize(modelViewMatrix[0].xyz),view),
          dot(normalize(modelViewMatrix[1].xyz),view),
          dot(normalize(modelViewMatrix[2].xyz),view))*invRadius+local;
        gl_Position=projectionMatrix*vec4(view,1.);
      }`,noise+`
      varying vec3 local,eye;
      uniform vec3 tint;
      uniform float shell,weight,fringe;
      void main(){
        vec3 ray=normalize(local-eye);
        vec3 tangent=eye-dot(ray,eye)*ray;
        float q=max(length(tangent)-1.,0.);
        vec3 dir=normalize(tangent);
        float end=1.-smoothstep(.43,1.,q/(shell-1.));
        float f=1.;
        if(fringe>.0){
          vec3 uv=dir*18.+vec3(.09*now+beat,0.,0.);
          f=.50+.85*ridge(uv+2.*haze(uv*3.));
          if(detail>.5)f+=.47*n3(uv*8.3);
          f=f*f;
        }
        float col=(.95*exp(-q*174.)+.42*exp(-q*36.)+.115*exp(-q*7.))*f;
        gl_FragColor=vec4(tint+vec3(.32,.48,.54)*exp(-q*100.),weight*col*end);
      }`,{shell:scale,tint,weight:1,fringe},{...additive,side:T.BackSide});
    const obj = add(parent,new T.Mesh(sphere,m));
    obj.scale.setScalar(scale);
    return m.uniforms;
  }
  const sun = group(root);
  const star = body(sun,`
    uniform sampler2D sdo;
    uniform float growth;
    void main(){
      vec3 d=normalize(objectN);
      float mu=abs(dot(normalize(worldN),normalize(cameraPosition-world)));
      float fringe=pow(1.-mu,3.);
      vec3 plasma=d*19.+vec3(.14*now,.042*now,.06*now);
      float coarse=ridge(plasma);
      float fine=haze(plasma*9.+coarse);
      float cells=abs(fine-.48);
      vec2 uv=.5+d.xy*.393+.005*vec2(coarse-.5,fine-.5);
      vec3 w=pow(abs(d),vec3(4.));w/=w.x+w.y+w.z; vec3 raw=texture2D(sdo,uv).rgb*w.z+texture2D(sdo,.5+d.xz*.393).rgb*w.y+texture2D(sdo,.5+d.zy*.393).rgb*w.x;
      float activity=dot(sqrt(raw),vec3(.57,.36,.07));
      float heat=sat(activity*(1.18+cells*.42)+.082*(coarse-.5));
      vec3 coal=vec3(.36,.038,.005);
      vec3 amber=vec3(1.,.42,.092);
      vec3 milk=vec3(1.,.995,.89);
      vec3 fire=mix(coal,amber,smoothstep(.00,.65,heat));
      fire=mix(fire,milk,smoothstep(.52,1.08,heat));
      fire+=.24*vec3(1.,.64,.35)*(fine-.47)+.08*sqrt(raw);
      vec3 light=mix(vec3(1.2,1.07,.87),fire,growth);
      light+=vec3(.49,.62,.47)*fringe;
      gl_FragColor=vec4(light,1.);
    }`,{sdo:api.texture('sun'),growth:1});
  const corona = atmosphere(sun,1.67,new V(1,.34,.079),1);
  const scatter=color(7.5,0xff7022,.36,sun);
  const core=color(12,0xffaa54,.76,sun);
  const glint=group(sun);
  glint.position.set(-.83,.47,.325);
  const spark=color(.79,0xffbb64,.98,glint);
  const shaft=color(1.0,0xff9343,.66,glint);
  shaft.scale.set(3.1,.014,1);
  // Sculpt individual strands in 3D along magnetic arcs. Each loop is a
  // bundle of neighboring lines with independent rise, turn and fall.
  const paths=[], phases=[];
  const base=new V(), along=new V(), across=new V(), pt=new V();
  for(let j=0;j<88;j++) {
    const az=rnd()*TAU, z=j<36?(rnd()-.5)*.56:2*rnd()-1;
    base.set(cos(az)*sqrt(1-z*z),sin(az)*sqrt(1-z*z),z);
    along.set(-sin(az),cos(az),0).applyAxisAngle(base,(rnd()-.5)*2.4);
    across.crossVectors(base,along);
    const size=.019+.21*rnd()**3, wide=size*(.28+.69*rnd()),phase=TAU*rnd();
    for(let b=0;b<5;b++){
      const offset=(b-2)*size*.044, hot=.045+.1*rnd();
      for(let k=0;k<22;k++)for(let l=0;l<2;l++){
        const u=(k+l)/22, a=u*PI;
        pt.copy(base).multiplyScalar(.992+(size+offset)*sin(a))
          .addScaledVector(along,wide*cos(a)+.22*size*sin(2*a+phase))
          .addScaledVector(across,offset+size*.18*sin(a*3.+phase));
        paths.push(...pt.toArray());phases.push(phase,hot,sin(a));
      }
    }
  }
  const loopsG=new T.BufferGeometry();
  loopsG.setAttribute('position',new T.Float32BufferAttribute(paths,3));
  loopsG.setAttribute('arc',new T.Float32BufferAttribute(phases,3));
  const loops=add(sun,new T.LineSegments(loopsG,shader(`
    attribute vec3 arc;
    uniform float now,beat;
    varying float a;
    void main(){
      float x=now*.52+arc.x+beat*3.;
      vec3 pos=position*(1.+.017*arc.z*sin(x));
      a=arc.y*(.53+.46*sin(x*1.5))*(.82+.18*cos(arc.z*4.-x));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,`
    varying float a;
    void main(){gl_FragColor=vec4(1.,.45,.13,a);}
  `,{},additive)));
  // Pitched sheet of gas and a raised volume of independently orbiting
  // dust. The winding changes with orbital radius, never with screen UVs.
  const nursery=group(root);
  const gas = add(nursery,new T.Mesh(new T.CircleGeometry(1,180),shader(`
    varying vec2 disc;
    void main(){
      disc=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,noise+`
    varying vec2 disc;
    uniform float density;
    void main(){
      float r=length(disc);
      float v=log(.015+r);
      float spin=5.8*r+.054*now+beat*.88;
      float c=cos(spin),sn=sin(spin);
      vec2 flow=mat2(c,-sn,sn,c)*disc;
      vec3 uv=vec3(flow*9.,beat*.41+.042*now);
      float mist=ridge(uv);
      float d=r+.037*(mist-.5)+.009*(haze(uv*5.)-.5);
      float streak=ridge(vec3(d*42.,flow.y*3.,flow.x*3.));
      float lace=haze(vec3(d*380.,flow*15.));
      float wave=sin(26.*r+1.6*sin(11.*r)+10.*mist+14.*flow.y);
      float dust=pow(max(.01,mist+.78*streak+.41*lace+.09*wave-.42),2.);
      float gap=1.-.63*exp(-abs(d-.45)*90.)-.82*exp(-abs(d-.676)*170.);
      float depth=smoothstep(.012,.066,r)*(1.-smoothstep(.57,.995,r));
      float intensity=dust*(.19+.87*exp(-r*4.)+.48*exp(-r*10.))*gap;
      vec3 slope=mix(vec3(1.,.45,.13),vec3(.47,.70,1.),smoothstep(.17,.85,r));
      slope+=vec3(.12,.28,.45)*intensity;
      gl_FragColor=vec4(slope,min(.96,intensity*1.96)*depth*density);
    }`,{density:1},{...additive,side:T.DoubleSide})));
  gas.rotation.x = -PI/2;
  gas.material.forceSinglePass=true;
  // Shared Keplerian coordinates for the gas, accretion and ejecta passages.
  function belt(parent,count,level) {
    const small = level===0;
    const g = small ? new T.BufferGeometry() :
      new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1,level===2?4:1));
    const seeds=[], variation=[];
    for(let i=0;i<count;i++){
      const major = level===2&&i<4;
      const radius = major?.53+i*.106:.055+.934*pow(rnd(),.69);
      const theta=major?[1.91,3.84,6.11,1.22][i]:TAU*rnd();
      seeds.push(radius,theta,rnd(),(rnd()+rnd()-1));
      variation.push(rnd(),rnd(),rnd(),major?.93:rnd());
    }
    const Attribute=small?T.Float32BufferAttribute:T.InstancedBufferAttribute;
    if(small) g.setAttribute('position',new Attribute(new Float32Array(count*3),3));
    else g.instanceCount=count;
    g.setAttribute('orbit',new Attribute(new Float32Array(seeds),4));
    g.setAttribute('shape',new Attribute(new Float32Array(variation),4));
    const mat=shader(`
      uniform float now,beat,width,height,radius,sweep,converge,exitWave;
      uniform vec3 focus;
      attribute vec4 orbit,shape;
      varying float heat;
      varying vec3 world,local;
      void main(){
        float r=orbit.x;
        float velocity=1./sqrt(r*r*r+.006);
        float angle=orbit.y+(sweep+now*.044)*velocity;
        float z=sin(angle),x=cos(angle);
        float distanceFromCenter=width*r+radius;
        vec3 center=vec3(distanceFromCenter*x,orbit.w*height*(.52+orbit.z)+
          .13*radius*z*cos(angle+orbit.z*6.2),distanceFromCenter*z);
        float pulse=clamp(exitWave*(1.47-.43*shape.z),0.,1.);
        center=mix(center,focus,pulse);
        float stick=smoothstep(.0,.77,converge-.27*shape.x);
        center*=1.-.985*stick;
        heat=shape.y;
        local=position;
        `+(small?`
        vec3 pos=center;
        `:`
        float spin=7.*shape.x+(beat*.95+.16*now)*(.4+shape.y);
        float sn=sin(spin),cs=cos(spin);
        mat2 rot=mat2(cs,sn,-sn,cs);
        vec3 pebble=position;
        vec3 u=pebble*vec3(4.1,3.6,4.6)+shape.xyz*7.;
        float heightNoise=dot(sin(u)*cos(u.yzx*1.6),vec3(.161,.135,.094));
        pebble*=vec3(.74+.5*shape.y,.56+.48*shape.z,.72+.32*shape.z)*(1.+heightNoise);
        pebble.xy=rot*pebble.xy;
        pebble.zy=rot*pebble.zy;
        float sz=(.072+.93*shape.w*shape.w)*`+(level===2?'.157':'.032')+`;
        vec3 pos=center+pebble*sz*(1.-.85*stick);
        `)+`
        world=(modelMatrix*vec4(pos,1.)).xyz;
        vec4 eye=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((.84+4.4*pow(shape.w,10.))*6./max(.1,-eye.z),1.,12.);
      }`,small?`
        varying float heat;
        uniform float weight,flash;
        void main(){
          float w=1.-smoothstep(.05,.51,length(gl_PointCoord-.5));
          vec3 light=mix(vec3(.72,.86,1.),vec3(1.,.66,.31),heat);
          gl_FragColor=vec4(light,w*weight*(.31+.53*heat+.5*flash));
        }`:noise+`
        varying vec3 world,local;
        varying float heat;
        uniform float weight;
        void main(){
          vec3 N=normalize(cross(dFdx(world),dFdy(world)));
          vec3 L=normalize(sunPos-world), V=normalize(cameraPosition-world);
          float mu=sat(dot(V,N));
          float light=dot(N,L);
          float ore=haze(local*11.+heat*17.);
          float grit=haze(local*44.);
          float dust=sat(.75*ore+.71*grit-.33);
          vec3 albedo=mix(vec3(.24,.19,.16),vec3(.9,.76,.59),dust*dust);
          vec3 glow=vec3(1.,.44,.16)*sat(dot(N,normalize(-world)))*smoothstep(13.88,14.83,beat);
          vec3 C=vec3(.027,.037,.058)*(.58+dust)+albedo*(1.12*pow(sat(light),.68)+.76*glow);
          C+=.28*vec3(.67,.81,1.)*pow(1.-mu,3.)*sat(-light);
          C+=vec3(1.,.35,.055)*flash*(.23+heat);
          gl_FragColor=vec4(C,weight);
        }`,{width:4,height:.18,radius:.1,sweep:0,converge:0,weight:1,exitWave:0,focus:new V()},
        small?additive:{transparent:true,depthWrite:true});
    const obj=add(parent,small?new T.Points(g,mat):new T.Mesh(g,mat));
    obj.frustumCulled=false;
    obj.renderOrder=small?3:-1;
    return {obj,g,u:mat.uniforms,count,small};
  }
  const dust=belt(nursery,15048,0);
  const quarry=group(root);
  const stone=belt(quarry,1100,1),boulder=belt(quarry,29,2);
  // Convection and fracture. A damped wave runs over the surface following
  // contact, then subsides as the ejecta wrap into a circumplanetary orbit.
  const earth = group(root);
  const worldFire = `
    uniform float embryo;
    void main(){
      vec3 d=normalize(objectN);
      vec3 n=normalize(worldN);
      vec3 V=normalize(cameraPosition-world);
      vec3 L=normalize(sunPos-world);
      vec3 q=d*4.3+vec3(embryo*3.,3.,-.023*now);
      float drift=ridge(q), drift2=haze(q*1.7-9.);
      vec3 coords=d*11.+2.1*vec3(drift,drift2,haze(q.zxy+7.1));
      float deep=ridge(coords);
      float slab=haze(coords*2.35+3.1);
      float mottled=haze(coords*7.13+drift*.61);
      float grit=n3(coords*33.);
      if(detail>.5)grit=.67*grit+.33*n3(coords*83.);
      float scales=slab+.27*mottled+.11*grit-.18;
      float cracks=abs(deep+.21*(scales-.5)+.057*(grit-.5)-.52);
      float fault=exp2(-cracks*61.)+.32*exp2(-abs(scales-.505)*40.);
      float crust=sat((drift-.31)*2.85+drift2-.53);
      float plate=pow(sat((deep+scales)*.53),3.1);
      float mu=sat(dot(V,n));
      float rim=pow(1.-mu,3.3);
      float diffuse=sat(.06+dot(L,n));
      float ferric= .33*drift+.32*slab+.38*grit;
      float lava=(fault*(.20+.88*crust)+.30*crust*crust+plate*.57)*(.48+.85*mottled+.27*grit);
      lava*=1.-.80*cooling;
      lava*=1.-.85*embryo;
      float hit=length(n-normalize(vec3(.88,.34,.32)));
      float front=3.9*(beat-15.49);
      float shock=exp(-abs(hit-front)*14.)*smoothstep(15.46,15.54,beat);
      float blast=flash*exp(-hit*1.25);
      lava+=shock*1.5+blast*1.9;
      vec3 black=vec3(.038,.039,.050)+vec3(.124,.078,.059)*ferric;
      vec3 basalt=black*(.42+1.67*diffuse)*(.55+.75*mottled);
      vec3 cinder=mix(basalt,vec3(.58,.062,.002),smoothstep(.05,.41,lava));
      cinder=mix(cinder,vec3(1.,.39,.016),smoothstep(.24,.87,lava));
      cinder=mix(cinder,vec3(1.,.91,.59),smoothstep(.66,1.36,lava));
      cinder+=.6*vec3(1.,.77,.52)*smoothstep(1.12,1.9,lava);
      vec3 scattering=mix(vec3(.93,.20,.03),vec3(.22,.58,1.),cooling);
      cinder+=scattering*(.46*rim+.69*pow(rim,4.))*(.81+.41*diffuse);
      cinder+=vec3(.56,.82,1.)*pow(sat(dot(n,normalize(L+V))),12.)*(.18+rim*.71)*(.58+grit);
      cinder+=vec3(1.,.85,.64)*pow(sat(dot(L,n)),.6)*(.29+.45*rim)*(.5+grit);
      gl_FragColor=vec4(cinder,1.);
    }`;
  const basalt=body(earth,worldFire,{embryo:0});
  const mantle=atmosphere(earth,1.34,new V(1.,.30,.063),0);
  const outer=color(4.9,0xff571d,.32,earth);
  const impactor=group(root);
  const theia=body(impactor,worldFire,{embryo:1});
  const contact=new V(.88,.34,.32).normalize();
  const plume=group(root);
  const blast=color(2.5,0xffce8e,1,plume);
  const pulse=color(7.5,0xff7e2c,.62,plume);
  const flashLine=color(1.,0xffd7a1,.45,plume);
  flashLine.scale.set(10,.014,1);
  // Ejecta expand along a family of inclined orbits before re-accreting.
  const spray=group(root), shards=belt(spray,8900,0), ash=belt(spray,680,1);
  const moon=group(root);
  earth.name='Young Earth';moon.name='New Moon';
  const lune=body(moon,`
    uniform sampler2D lro;
    uniform float melt;
    void main(){
      vec3 n=normalize(worldN),d=normalize(objectN);
      vec3 V=normalize(cameraPosition-world);
      vec3 L=normalize(sunPos-world);
      float mu=sat(dot(V,n));
      vec2 uv=.5+d.xy*.491;
      float rock=sqrt(max(.00001,texture2D(lro,uv).r));
      float h=n3(d*128.);
      float crater=texture2D(lro,uv+vec2(-.00076,.00043)).r;
      float relief=clamp((rock*rock-crater)*3.,-.14,.21);
      float shadow=smoothstep(-.26,.15,dot(n,L)+.22*relief+.029*(h-.5));
      float day=pow(sat(dot(n,L)+.19),.43);
      vec3 sunlit=vec3(1.,.92,.81)*(rock*1.74+.038+relief)*day;
      vec3 earthshine=vec3(.37,.53,.71)*(.08+rock*.41);
      earthshine+=vec3(1.,.39,.14)*sat(-dot(normalize(world),n))*rock*.56;
      vec3 shade=mix(earthshine,sunlit+.22*earthshine,shadow);
      shade+=vec3(.36,.45,.62)*pow(1.-mu,6.)*(.27+.60*shadow);
      shade+=vec3(1.,.34,.045)*melt*(.46+.8*rock);
      gl_FragColor=vec4(shade,1.);
    }`,{lro:api.texture('moon'),melt:0});
  // Batched geometry remains resident as the viewer shuttles back and forth.
  function weight(set,opacity,low) {
    const {obj,g,u,small,count}=set;
    obj.visible=opacity>.003;
    u.weight.value=opacity;
    const limit=low?Math.floor(count*.48):count;
    if(small)g.setDrawRange(0,limit);else g.instanceCount=limit;
  }
  const axisX=new V(1,0,0),axisY=new V(0,1,0),axisZ=new V(0,0,1);
  const focus = new V(),offset = new V(),cold = new V(.24,.62,1.),warm = new V(1.,.24,.031);
  return function moveOrbits({p,t,low,mobile}){
    const start=s(11.41,11.96,p), ignition=s(12.07,12.99,p), pull=s(13.08,13.90,p);
    const zoomOut=s(15.34,15.98,p), collision=s(15.46,15.55,p);
    const close=s(16.08,16.84,p);
    const heat=span(p,15.443,15.495,15.50,15.79);
    const cool=s(15.78,16.63,p);
    globals.now.value=t; globals.beat.value=p;
    globals.flash.value=heat; globals.cooling.value=cool; globals.detail.value=low?0:1;
    sun.visible=p<14.83;
    const withdraw=s(13.15,14.91,p);
    sun.position.set(-1.5*pull-2.1*withdraw,1.25*pull+1.7*withdraw,-4.1*pull-2.57*withdraw);
    globals.sunPos.value.copy(sun.position);
    const sunSize=(.052+.087*start+(mobile?1.26:1.19)*ignition-1.202*pull)*(1-s(14.12,14.83,p));
    sun.scale.setScalar(max(.0001,sunSize));
    star.rotation.set(.085*sin(p*2.),.38*(p-12.95)+.19*sin(.04*t),-.27);
    loops.rotation.copy(star.rotation);
    loops.visible=!low&&p>12.1&&p<13.78;
    star.material.uniforms.growth.value=s(.18,.71,sunSize);
    corona.weight.value=.84+.17*sin(p*5+.28*t);
    scatter.material.opacity=.58-.33*ignition+.36*pull;
    core.material.opacity=.92-.76*ignition+.36*pull;
    glint.visible=sunSize>.23;
    spark.material.opacity=.81+.17*sin(.44*t+2.4*p);
    shaft.material.opacity=.31+.14*cos(.61*t+4.*p);
    // The disc tips toward the viewer, gathering dust into a single plane.
    const cloud=span(p,11.40,11.88,12.34,12.91)+.49*span(p,13.24,13.76,14.02,14.79);
    nursery.visible=cloud>.002;
    nursery.rotation.set(.34+.32*(1-start)-.09*pull,.14,-.25+.47*ignition-.48*pull,'ZXY');
    const diskRadius=(mobile?2.44:3.44)+1.56*ignition;
    gas.scale.setScalar(diskRadius);
    gas.material.uniforms.density.value=cloud;
    dust.u.width.value=diskRadius*.91;
    dust.u.height.value=.29+.17*(1-start)+.47*pull;
    dust.u.sweep.value=.49*(p-12.);
    weight(dust,.84*cloud,low);
    // The camera leaves the photosphere for a close pass through an inclined
    // band of planetesimals. Each rock has its own spin and orbital period.
    const form=s(13.83,15.08,p), drift=s(13.28,14.19,p);
    const gather=span(p,13.27,13.78,14.66,15.28);
    quarry.visible=gather>.002;
    quarry.rotation.set(.21+.15*drift,-.12*(p-14),-.38+.21*form,'ZXY');
    for(const field of [stone,boulder]) {
      field.u.width.value=3.2+1.1*drift;
      field.u.height.value=.25+.68*drift;
      field.u.sweep.value=.61*(p-14);
      field.u.converge.value=s(14.26,15.19,p);
      weight(field,gather,low);
    }
    earth.visible=p>13.53;
    const earthSize=max(.001,(mobile?1.49:1.375)*(.086*s(13.52,13.97,p)+.914*form)-.66*zoomOut+1.59*close);
    earth.scale.setScalar(earthSize);
    earth.position.set(-.12*form-(mobile?.28:.45)*zoomOut+.59*close,-.16*zoomOut-.15*close,-.40*zoomOut+1.03*close);
    basalt.rotation.set(-.137,.55*(p-14.5)+.026*t,.22);
    outer.material.opacity=.38-.19*cool+.37*heat;
    mantle.tint.value.copy(warm).lerp(cold,cool);
    mantle.weight.value=.81+.45*heat;
    // The impact is locked to the score downbeat at t = 186 seconds.
    const approach=s(15.015,15.56,p), merger=s(15.49,15.63,p);
    impactor.visible=p>15.02&&p<15.63;
    theia.rotation.set(.47,p*1.34+.02*t,-.34);
    impactor.position.copy(earth.position).addScaledVector(contact,
      earthSize+.24+4.85*(1-approach)-1.12*merger);
    impactor.position.y+=.12*(1-approach);
    impactor.scale.setScalar(max(.0001,.424*(1-merger)));
    plume.visible=heat>.001;
    plume.position.copy(earth.position).addScaledVector(contact,earthSize*1.01);
    plume.position.z+=.21;
    blast.material.opacity=heat;
    pulse.material.opacity=heat*.69;
    flashLine.material.opacity=heat*.81;
    blast.scale.setScalar(1.1+1.69*collision);
    // The descent scales Earth for the camera. Scale orbital separation too,
    // leaving a clear limb even as the camera closes on the young planet.
    const assemble=s(15.73,16.14,p);
    const orbitAngle=.48+(p-16)*1.04+.045*sin(.32*t);
    const moonSize=max(.001,.31*assemble);
    const distance=max(mobile?1.52:1.68,earthSize+moonSize+.55);
    const arc=distance*sin(orbitAngle);
    spray.rotation.set(-.23,.05,.36-.21*close,'ZXY');
    spray.position.copy(earth.position);
    moon.visible=p>15.73;
    moon.position.set(distance*cos(orbitAngle),arc*cos(.46),arc*sin(.46));
    moon.position.add(earth.position);
    moon.scale.setScalar(moonSize);
    lune.rotation.set(-.03,.28*(p-16.27),-.12);
    lune.material.uniforms.melt.value=1-s(15.73,16.062,p);
    const throwOut=s(15.48,15.78,p);
    const eject=span(p,15.47,15.54,15.84,16.19);
    spray.visible=eject>.001;
    focus.copy(moon.position).sub(spray.position);
    // Bring the endpoint into the inclined orbital frame without allocating.
    offset.copy(focus).applyAxisAngle(axisZ,-spray.rotation.z)
       .applyAxisAngle(axisX,-spray.rotation.x).applyAxisAngle(axisY,-spray.rotation.y);
    for(const ring of [shards,ash]){
      ring.u.radius.value=earthSize*(.81+.24*throwOut);
      ring.u.width.value=.12+1.17*throwOut;
      ring.u.sweep.value=2.06*(p-15.49);
      ring.u.height.value=.32+.49*heat;
      ring.u.exitWave.value=s(15.78,16.24,p);
      ring.u.focus.value.copy(offset);
      weight(ring,eject,low);
    }
  };
};
