/*
 * Origins • A day on Earth
 * Three.js r160 • Earth Observatory surface, cloud and night-light mosaics.
 * The outer shell bounds the atmosphere. Analytic spherical intersections inside
 * this mesh keep a smooth horizon even at the closest point of the flyby.
 */
window.buildHome = function buildHome(T,root,api,depth) {
  'use strict';
  const smooth=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)};
  function map(name) {
    const m=api.texture(name);
    m.wrapS=T.RepeatWrapping;
    m.anisotropy=2;
    if(m.image)m.needsUpdate=true;
    return {value:m};
  }
  const u={
    dayMap:map('earthday'), cloudMap:map('earthclouds'), nightMap:map('earthnight'),
    axis:{value:new T.Matrix3()}, sun:{value:new T.Vector3()}, radius:{value:1}, sink:{value:0},
    wind:{value:0}, large:{value:0}, fidelity:{value:1}
  };
  const vertexShader=`
    uniform float radius, sink;
    varying vec3 eye, ray;
    void main(){
      // Translate the orbit target through the frame during the close approach.
      vec3 center=modelMatrix[3].xyz;
      float r=min(radius,length(cameraPosition-center)*.69);
      center-=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)*sink*r;
      vec3 pos=center+r*position;
      eye=(cameraPosition-center)/r;
      ray=position-eye;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.0);
    }
  `;
  const fragmentShader=`
    #ifdef EPOCH_DEPTH
      uniform mat4 projectionMatrix;
      uniform float radius;
    #endif
    uniform sampler2D dayMap, cloudMap, nightMap;
    uniform mat3 axis;
    uniform vec3 sun;
    uniform float wind, large, fidelity;
    varying vec3 eye, ray;
    const float INV_PI=.3183098862;
    vec2 globe(vec3 d){
      return vec2(.5*atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*INV_PI+.5;
    }
    float clouds(vec2 uvMap){
      float density=texture2D(cloudMap,uvMap).r;
      return smoothstep(.015,.84,pow(max(.00001,density),.52));
    }
    vec3 ground(vec3 n,vec3 v,float ndv){
      vec3 mapN=axis*n;
      float ds=dot(sun,n);
      float day=smoothstep(-.12,.22,ds);
      float light=sqrt(smoothstep(-.04,.91,ds));
      vec2 uvMap=globe(mapN);
      // Correct the edge of the weather layer for its altitude and solar angle.
      vec3 weather=normalize(mapN+axis*(v-n*ndv)*(.0045/(ndv+.14)));
      vec2 wx=globe(weather)+vec2(wind,0.);
      vec3 shadowN=normalize(mapN+axis*(sun-n*ds)*(.004/(max(.05,ds)+.16)));
      vec2 shadowUV=globe(shadowN)+vec2(wind,0.);
      float cloud=clouds(wx);
      float shade=clouds(shadowUV);
      vec3 tex=texture2D(dayMap,uvMap).rgb;
      vec3 land=sqrt(max(tex,vec3(0.)));
      float water=smoothstep(.018,.056,land.b-land.g*.92);
      vec3 sea=vec3(.014,.078,.182)+land.b*vec3(.08,.43,.72);
      vec3 albedo=mix(land*vec3(.98,1.06,1.07),sea,water);
      vec3 warm=mix(vec3(1.,.43,.10),vec3(1.05,1.03,1.),smoothstep(-.015,.31,ds));
      vec3 dusk=vec3(.005,.014,.031)+albedo*vec3(.058,.072,.125);
      vec3 sunColor=warm*(.09*day+light);
      float spec=max(0.,dot(n,normalize(v+sun)));
      float glint=pow(spec,230.)*.63+pow(spec,22.)*.18;
      vec3 dayColor=(albedo+vec3(glint*water))*sunColor*(1.-.55*shade);
      dayColor+=vec3(.015,.062,.151)*day;
      // Black Marble stores brightness, not the visible colors of lights.
      float night=texture2D(nightMap,uvMap).r;
      float broad=texture2D(nightMap,uvMap,2.75).r;
      float city=smoothstep(.00018,.032,night);
      vec3 urban=vec3(1.,.58,.22)*sqrt(night)*2.9+vec3(.8,.31,.085)*sqrt(broad)*1.9;
      urban+=vec3(.4,.64,.76)*smoothstep(.064,.43,night);
      urban*=1.-smoothstep(-.19,.05,ds);
      vec3 surface=dusk+dayColor+urban;
      vec3 cumulus=vec3(.039,.068,.12)+sunColor*.93;
      if(fidelity>.1){
        float crest=clamp((cloud-clouds(wx+vec2(.00048,.00055)))*.31,-.23,.23);
        cumulus+=sunColor*crest;
      }
      cumulus+=vec3(.044,.103,.22)*day;
      cumulus+=urban*.42;
      surface=mix(surface,cumulus,cloud*.94);
      // Extinction increases towards the horizon. Light is redistributing from
      // the ground to the air rather than being quantized at a hard terminator.
      float limb=pow(1.-ndv,2.65);
      float litAir=smoothstep(-.31,.21,ds);
      vec3 air=mix(vec3(.022,.055,.114),vec3(.275,.59,1.),litAir);
      surface=mix(surface,air,limb*.80);
      surface+=vec3(.08,.26,.51)*pow(1.-ndv,7.)*(.13+.87*litAir);
      return surface;
    }
    void main(){
      vec3 d=normalize(ray);
      vec3 tangent=eye-d*dot(d,eye);
      float b=length(tangent);
      float a=max(b-1.,0.);
      float h=sqrt(max(0.,1.-b*b));
      float aa=clamp(fwidth(b)*.51,.00008,.009);
      float inside=1.-smoothstep(1.-aa,1.+aa,b);
      vec3 normal=normalize(tangent-d*h);
      vec3 limbN=tangent/max(.00001,b);
      float sunward=smoothstep(-.25,.37,dot(limbN,sun));
      vec3 surface=vec3(0.);
      if(b<1.+aa) surface=ground(normal,-d,h);

      // A thin cyan airglow, Rayleigh blue higher up and a long faint falloff.
      float scale=mix(1.,1.7,1.-large);
      float k=a/scale;
      vec3 halo=vec3(.43,.81,1.14)*exp(-k*240.)+vec3(.06,.28,.83)*exp(-k*68.);
      halo+=vec3(.058,.115,.26)*exp(-k*19.);
      halo*=.075+.925*sunward;
      float alpha=inside+(1.-inside)*min(1.,max(halo.b,.01));
      vec3 rgb=mix(halo,surface,inside);

      // Occlude the solar disk behind the real spherical limb as the camera turns.
      vec3 delta=d-sun;
      float separation=length(delta);
      float visibility=smoothstep(.982,1.006,length(cross(sun,eye)));
      float sunrise=pow(max(0.,dot(sun,d)),37.);
      vec3 hot=vec3(1.,.52,.155);
      vec3 flare=hot*(.4*exp(-separation*9.)+.69*exp(-separation*36.));
      flare+=vec3(1.,.89,.62)*2.*exp(-separation*135.);
      float streak=abs(dot(delta,vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)));
      flare+=hot*(.18*exp(-streak*1450.)*exp(-separation*10.));
      rgb+=flare*visibility*(1.-.42*inside);
      rgb+=vec3(.97,.54,.14)*sunrise*exp(-abs(b-1.)*92.)*.92;
      float rim=1.-smoothstep(1.12,1.25,b);
      alpha=max(alpha,max(rgb.r,max(rgb.g,rgb.b)));
      alpha=min(1.,alpha);
      #ifdef EPOCH_DEPTH
        // Occlude the far arc using the actual ground intersection.
        vec4 hit=projectionMatrix*viewMatrix*vec4(cameraPosition+radius*(normal-eye),1.);
        gl_FragDepth=hit.z/hit.w*.5+.5;
      #endif
      // Colors have already been film-graded in display space.
      gl_FragColor=vec4(rgb/max(.001,alpha),alpha*rim);
    }
  `;
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
    defines:depth?{EPOCH_DEPTH:1}:{},transparent:true,depthWrite:false,depthTest:!!depth,toneMapped:false});
  const sphere=new T.Mesh(new T.SphereGeometry(1.265,80,56),mat);
  sphere.name='Earth • dawn over the terminator';
  sphere.frustumCulled=false;
  sphere.renderOrder=6;
  root.add(sphere);
  const euler=new T.Euler(), rot=new T.Matrix4();
  return function updateHome({p,t,low,mobile}){
    const approach=smooth(27.46,27.884,p);
    const leave=smooth(27.91,28.81,p);
    const high=mobile?3.16:3.95;
    const r=(.018+(high-.018)*Math.pow(approach,2.28))*Math.pow(.56/high,leave);
    u.radius.value=r;
    u.sink.value=(mobile?.85:.766)*smooth(.65,high,r);
    u.large.value=smooth(.6,high,r);
    const climb=smooth(27.79,28.11,p);
    const tilt=.15+.18*leave;
    const heading=.24+.24*leave+.099*Math.sin(t*.079);
    euler.set(-tilt,heading,.159-.39*leave,'YXZ');
    u.axis.value.setFromMatrix4(rot.makeRotationFromEuler(euler));
    u.wind.value=.009*(p-27.9)+.006*Math.sin(.13*t);
    const sunrise=-.058+.322*climb;
    u.sun.value.set(-.065-.57*leave,sunrise+.29*leave,-1.+1.76*smooth(27.99,28.69,p)).normalize();
    u.fidelity.value=low?0:1;
  };
};
