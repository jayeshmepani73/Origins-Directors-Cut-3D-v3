/* Fusion and ejecta. Peeling back a spherical sector exposes each burning
   layer, then its iron core contracts and the bow shocks overtake the star. */
window.buildStellar=function(T,root,api){
 const bodies=new T.Group();root.add(bodies);
 const {min,max,sin,cos,sqrt,PI}=Math;
 const st=(a,b,x)=>{const f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
 const time={value:0},cut={value:0},force={value:0};
 const map=api.texture('sun');
 const layers=['#ff6823','#ff7726','#ffb448','#ff923d','#ffce6b','#fffada'].map((color,i)=>{
   const surface=new T.Mesh(new T.SphereGeometry(1-i*.158,80,52),new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{time,cut,map:{value:map},tint:{value:new T.Color(color)},shell:{value:i}},
    vertexShader:`varying vec3 q,n,v;
     void main(){q=normalize(position);n=normalMatrix*normal;vec4 a=modelViewMatrix*vec4(position,1.);v=-a.xyz;gl_Position=projectionMatrix*a;}`,
    fragmentShader:`varying vec3 q,n,v; uniform float time,cut,shell;uniform sampler2D map;uniform vec3 tint;
    void main(){
      vec3 a=normalize(q);
      float d=dot(a,normalize(vec3(.52,.39,.68)));
      float flow=sin(17.*a.y+time+shell)*cos(24.*a.z-time*.6)+.4*sin(38.*a.x+time*1.3);
      float border=1.-cut*(.56-shell*.10+.013*flow);
      if(d>border&&shell<4.9)discard;
      vec3 w=pow(abs(a),vec3(4.));w/=w.x+w.y+w.z;
      float f=texture2D(map,.5+.301*a.xy).r*w.z+texture2D(map,.5+.301*a.xz).r*w.y+texture2D(map,.5+.301*a.zy).r*w.x;
      float vein=sin(37.*a.y+7.*a.x+sin(a.x*14.)+time+flow);
      f=mix(f,texture2D(map,.5+.38*a.xy+.024*flow).r,.34*cut);
      float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
      float edge=exp(-100.*abs(d-border))*cut;
      vec3 fire=tint*(.48+1.33*f+.16*vein+1.46*rim)+vec3(1.,.54,.26)*(edge+pow(f,3.)*.67+rim*.52);
      gl_FragColor=vec4(fire,1.);
      #include <colorspace_fragment>
    }`
   }));
   bodies.add(surface);return surface;
 });
 const corona=api.glow(6.8,0xff7020,1);bodies.add(corona);
 let seed=3827;const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 const geo=new T.BufferGeometry(),points=[],data=[];
 for(let i=0;i<23500;i++){
  const a=rand()*2*PI,z=rand()*2-1,r=sqrt(1-z*z),x=cos(a)*r,y=sin(a)*r;
  const b=.91+.09*cos(7*a+z*8)+.06*sin(21*a-z*6);
  points.push(x*b,y*b,z*b);data.push(rand(),rand(),rand()**5);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('hues',new T.Float32BufferAttribute(data,3));
 const grains=new T.Points(geo,new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{force,time,fade:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`attribute vec3 hues;uniform float force,time;varying vec3 col;
  void main(){vec3 pos=position*(.012+force*(.94+.6*hues.x*hues.x+.1*sin(position.x*54.)));
   vec4 v=modelViewMatrix*vec4(pos,1.);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp((4.+22.*hues.z)/max(.4,-v.z),.6,16.);
   col=mix(vec3(.24,.64,1.),vec3(1.,.39,.075),smoothstep(.18,.54,hues.x))*(.14+.86*hues.y);
  }`,
  fragmentShader:`varying vec3 col;uniform float fade;
   void main(){float a=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(col,fade*a*a);}`
 }));
 grains.frustumCulled=false;root.add(grains);
 return ({p,t,low})=>{
  const size=st(8.3,9.2,p)*(1-st(9.55,9.995,p));
  bodies.visible=size>.004;bodies.scale.setScalar(.003+1.39*size);
  cut.value=st(8.68,9.09,p)*(1-st(9.38,9.77,p));
  layers.forEach((s,i)=>s.visible=!i||cut.value>.001);
  bodies.rotation.set(.05*sin(t*.24),.11*sin(t*.36)+.15*(p-9),.13*(p-9));time.value=t;
  grains.visible=p>9.97;
  force.value=5.72*st(9.971,10.97,p)**.52;
  grains.material.uniforms.fade.value=st(9.97,10.08,p)*(1-st(10.37,10.99,p));
  geo.setDrawRange(0,low?11500:23500)
 }
};
