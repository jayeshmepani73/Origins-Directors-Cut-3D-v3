/* Camera stage. All builders share one context. Each scene is its own world,
   so a fast seek can render the destination without visiting earlier scenes. */
window.makeSpace=function(canvas,images){
 const T=window.THREE, {min,max,sin,cos,atan,sqrt}=Math;
 const sat=v=>max(0,min(1,v)),smooth=(a,b,v)=>{const k=sat((v-a)/(b-a));return k*k*(3-2*k)};
 const eye=new T.PerspectiveCamera(38,1,.035,170),scenes=new Map(),maps=new Map();
 let renderer,screenW,screenH,soft=false,bad=false,lost=false;
 try{
   const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true});
   if(gl){
     renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:false,premultipliedAlpha:true});
     renderer.setClearColor(0,0);
     renderer.debug.onShaderError=(gl,program,vs,fs)=>{
       console.error('Scene shader',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs),gl.getProgramInfoLog(program));bad=true
     };
     canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true});
     canvas.addEventListener('webglcontextrestored',()=>{lost=false;screenW=0})
   }
 }catch(error){console.warn('Using software projection',error);renderer=null}
 const api={
  texture(key){
    if(maps.has(key))return maps.get(key);
    const image=images[key],tex=new T.Texture();
    tex.colorSpace=T.SRGBColorSpace;
    const update=()=>{
      const size=(key.startsWith('earth')&&!soft&&innerWidth>720)?4096:2048;
      if(image.naturalWidth>size){
        const scaled=document.createElement('canvas');scaled.width=size;scaled.height=Math.round(size*image.naturalHeight/image.naturalWidth);
        scaled.getContext('2d').drawImage(image,0,0,scaled.width,scaled.height);tex.image=scaled
      }else tex.image=image;
      tex.needsUpdate=true
    };
    if(image.naturalWidth)update();else image.addEventListener('load',update,{once:true});
    maps.set(key,tex);return tex
  },
  glow(size,color,opacity){
    if(!api.radial){
      const a=document.createElement('canvas');a.width=a.height=192;const c=a.getContext('2d'),g=c.createRadialGradient(96,96,0,96,96,96);
      for(const [r,b] of [[0,1],[.085,.76],[.2,.39],[.41,.15],[.77,.022],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+b+')');
      c.fillStyle=g;c.fillRect(0,0,192,192);api.radial=new T.CanvasTexture(a)
    }
    const sprite=new T.Sprite(new T.SpriteMaterial({map:api.radial,color,opacity,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
    sprite.scale.set(size,size,1);return sprite
  }
 };
 const cues=[
  [.45,8.71,buildDawn],[8.31,11.04,buildStellar],[11.45,16.55,buildOrbits],[16.55,20.89,buildTide],[27.46,29,buildHome]
 ];
 function prepare(i){
    if(scenes.has(i))return scenes.get(i);
    const scene=new T.Scene(),root=new T.Group();scene.add(root);
    const update=cues[i][2](T,root,api);
    const rec={scene,root,update};scenes.set(i,rec);return rec
 }
 const prime=i=>{if(!renderer||bad||lost||scenes.has(i))return;
   try{
     const rec=prepare(i);
     if(renderer.compileAsync)renderer.compileAsync(rec.scene,eye).catch(()=>{});
   }catch(e){bad=true;console.error(e)}
 };
 if(renderer)(window.requestIdleCallback||window.setTimeout)(()=>prime(0));
 function render(p,t,w,h,mx,my,v,low){
   if(!renderer||lost||bad){canvas.hidden=true;return false}
   try{
     let i=cues.findIndex(([a,b])=>p>=a&&p<=b);
     if(i<0){canvas.hidden=true;const next=cues.findIndex(([a])=>a>p&&a-p<.96);if(next>=0)prime(next);return false;}
     // Dissolve the whole orbital layer before the ocean caption. Restore
     // opacity for every other scene, including after a backwards seek.
     const opacity=p<=16.55?1-smooth(16.23,16.375,p):1;
     if(canvas.style.opacity!==String(opacity))canvas.style.opacity=opacity;
     const mobile=w/h<.92;
     if(renderer&&(w!==screenW||h!==screenH||soft!==low)){
       screenW=w;screenH=h;soft=low;
       const dpr=min(window.devicePixelRatio||1,1.85,sqrt((low?960000:2360000)/(w*h)));
       renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
     }
     const leave=smooth(28.07,28.84,p);
     let x=mobile?.5:.63,y=mobile?.35:.42;
     x+=(.5-x)*leave;y+=(.25-y)*leave;
     x+=(.5-x)*v.focus; y+=(.48-y)*v.focus;
     const m=min(w,h);
     x+=mx*.012*m/w;y+=my*.014*m/h;
     eye.fov=360/Math.PI*atan(.3443*h/m);
     eye.zoom=v.zoom;
     eye.setViewOffset(w,h,(.5-x)*w,(.5-y)*h,w,h);
     const action=smooth(.45,1.5,p)*(1-smooth(27.46,27.86,p))+smooth(28.04,28.54,p);
     const yaw=v.yaw+action*(.046*mx+.044*sin(t*.21)),pitch=v.pitch+.048*my*action;
     eye.position.set(6*sin(yaw)*cos(pitch),6*sin(pitch),6*cos(yaw)*cos(pitch));
     eye.lookAt(0,0,0);
     renderer.autoClear=true;
     for(;i<cues.length&&cues[i][0]<=p;i++){
        const rec=prepare(i);
        rec.update({p,t,yaw,pitch,zoom:v.zoom,low,mobile});
        if(!renderer.autoClear)renderer.clearDepth();
        renderer.render(rec.scene,eye);renderer.autoClear=false
     }
     if(i<cues.length && cues[i][0]-p<1.3)prime(i);
     canvas.hidden=bad;return !bad
   }catch(e){console.error(e);bad=true;canvas.hidden=true;return false}
 }
 const specimen=specimens(T,api,!renderer),software=meshFallback(T);let fallback=null,cpuSpecimen=renderer?null:specimen;
 // Magnification, arc and elevation at entrance and exit. Paired
 // chapters share the last mark. Inspection relaxes to a neutral orbit.
 const marks={
  1:[1.13,1.94,-.53,.38,-.16,.17],2:[1.03,1.31,.12,-.18,.16,-.13],3:[1.31,1.93,-.18,.36,-.13,.08],
  5:[.97,2.02,.39,-.07,.31,-.13],6:[1,1.37,-.34,.13,.11,-.21],7:[1.37,1.25,.13,.46,-.21,.13],
  8:[1.43,1.07,.41,-.31,.12,.28],9:[1.37,1.7,-.49,.46,-.26,.3],10:[1.01,1.51,.48,-.32,.28,-.04],
  11:[1.47,1.05,-.51,.24,.08,.37],12:[.94,2.33,-.38,.53,.13,-.21],
  13:[1.03,1.66,-.31,.37,.39,-.07],14:[1.18,1.41,.37,-.12,-.07,.24],15:[1.41,1.75,-.12,-.36,.24,-.19],
  16:[1.26,1.7,-.25,.44,.21,-.09],17:[1.09,1.25,-.24,.13,.03,.07],18:[1.25,1.07,.13,.64,.07,.31],
  19:[1.47,1.12,.39,-.25,-.12,.25],20:[.97,1.52,-.14,.12,.11,-.06],21:[1.52,2.19,.12,-.17,-.06,.16],
  22:[1.55,1.04,-.36,.41,.27,-.15],23:[1.02,1.59,.29,-.14,.08,.21],24:[1.14,1.69,-.32,.33,.08,-.21],
  26:[1.85,1.28,.38,-.53,.17,-.16]
 };
 function macroRender(id,u,t,w,h,mx,my,v,low){
   canvas.hidden=true;
   fallback=null;if(id===0||id===27)return false;
   try{
     if(renderer&&(w!==screenW||h!==screenH||soft!==low)){
       screenW=w;screenH=h;soft=low;
       const ratio=min(window.devicePixelRatio||1,1.85,sqrt((low?960000:2360000)/(w*h)));
       renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
     }
     const mobile=w/h<.92,m=min(w,h),f=1-v.focus;
     const [from,to,ax,bx,ay,by]=marks[id]||[1,1,0,0,0,0];
     const k=smooth(0,1,u),arc=sin(Math.PI*k);
     const a=v.yaw+mx*.092+f*(ax+(bx-ax)*k);
     const b=v.pitch+my*.072+f*(ay+(by-ay)*k);
     const x=.5+f*(mobile?0:.145+.023*arc),y=.48+f*((mobile?-.177:-.033)-.017*arc);
     eye.fov=360/Math.PI*atan((mobile?.401:.378)*h/m);
     const margin=mobile&&[2,3,5,6,7,10,13,14,15,17,18,20,21,23].includes(id)?.89:1;
     const motion=(from+(to-from)*k)*margin;
     eye.zoom=v.zoom*(1+f*(motion-1));eye.setViewOffset(w,h,(.5-x)*w,(.5-y)*h,w,h);
     const r=6-.38*f*arc;
     eye.position.set(r*sin(a)*cos(b),r*sin(b),r*cos(a)*cos(b));eye.lookAt(0,0,0);
     if(!renderer||bad||lost){cpuSpecimen??=specimens(T,api,true);fallback=cpuSpecimen(null,eye,id,u,t,v,mobile);return true}
     const shown=specimen(renderer,eye,id,u,t,v,mobile);
     canvas.hidden=!shown||bad;return !canvas.hidden
   }catch(e){console.error(e);return false}
 }
 let rig=null,failedRig=false;
 function opening(ctx,data,paintEarth){
   const {w,h,low,unit,cx,cy,sc,t,title}=data;
   if(!rig)rig=epochRig(T,api);
   rig.update(data);
   const {world,camera}=rig;
   canvas.hidden=true;
   ctx.save();
   const ratio=ctx.canvas.width/w;
   ctx.setTransform(ratio,0,0,ctx.canvas.height/h,0,0);
   if(renderer&&!bad&&!lost&&!failedRig&&renderer.extensions.has('EXT_color_buffer_float')){
     const onError=renderer.debug.onShaderError;
     renderer.debug.onShaderError=(gl,program,vs,fs)=>{
       failedRig=true;console.warn('Opening shader',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs))
     };
     try{
       const pixelRatio=min(2.35,max(ratio,low?1:1.55),sqrt((low?1150000:3200000)/(w*h)));
       const W=Math.round(w*pixelRatio),H=Math.round(h*pixelRatio);
       if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false);
       screenW=0;
       renderer.autoClear=true;
       renderer.render(world,camera);
       if(!failedRig)ctx.drawImage(canvas,0,0,w,h)
     }catch(err){failedRig=true;console.warn('Opening fallback',err)}
     finally{renderer.debug.onShaderError=onError;ctx.restore()}
     if(!failedRig)return true;
   }else ctx.restore();
   paintEarth();
   if(!title){
     ctx.save();ctx.setTransform(ratio,0,0,ctx.canvas.height/h,0,0);
     software.draw(world,camera,ctx,w,h,low,{
       x:w/2+(cx-960)*unit,y:h/2+(cy-540)*unit,
       radius:sc*unit*.62*(1-smooth(5.12,8.08,t)),scale:sc*unit,t
     });
     ctx.restore()
   }
   return false;
 }
 let garden,available=false,unavailable=false;
 function prefetchSea(){
   if(!bad&&!lost&&!garden&&!unavailable){
     try{
       garden=renderer?new window.SeaStage(renderer):new window.LiteOcean(canvas);
       garden.ready.then(()=>{available=true;window.dispatchEvent(new Event("oceanready"))})
        .catch(e=>{console.warn(e);unavailable=true})
     }catch(e){console.warn(e);unavailable=true}
   }
 }
 function sea(u,t,w,h,mx,my,v,low){
   if(!available||unavailable||bad||lost)return false;
   try{
     const ratio=min(devicePixelRatio||1,1.65,sqrt((low?590000:1770000)/(w*h)));
     const W=Math.round(w*ratio),H=Math.round(h*ratio);
     if(W!==canvas.width||H!==canvas.height)garden.r.setSize(W,H,false);
     screenW=0;
     garden.render(u,t,w,h,mx,my,v,low);
     canvas.hidden=false;canvas.style.opacity='1';
     return !bad
   }catch(e){console.warn(e);unavailable=true;return false}
 }
 return {opening,render,macroRender,sea,prefetchSea,composite(c,w,h,low,opacity){
   if(!fallback)return;
   c.save();c.globalAlpha=opacity;software.draw(fallback,eye,c,w,h,low);c.restore()
 },get hardware(){return !!renderer&&!lost&&!bad}}
};
