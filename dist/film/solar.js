/*
 * ORIGINS | Solar nursery, ignition, accretion, a molten planet and its moon
 * All lengths are in CSS pixels. Orbital and impact times are compressed.
 * Dust lanes and the lava sphere use seeded, generated texture maps.
 */
(function () {
  'use strict';
  const {PI, sin, cos, sqrt, atan2, abs, floor, max, min, pow, exp, asin} = Math;
  const TAU = PI * 2;
  const sat = v => max(0, min(1, v));
  const lerp = (a,b,k) => a+(b-a)*k;
  const smooth = (a,b,x) => { const y=sat((x-a)/(b-a)); return y*y*(3-2*y); };
  const pulse = (a,b,c,d,x) => smooth(a,b,x)*(1-smooth(c,d,x));
  const circle = (g,x,y,r) => {g.beginPath();g.arc(x,y,r,0,TAU);};
  let seed = 42987;
  function rand() {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function surface(w,h=w) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    return c;
  }
  const noiseTable = Float32Array.from({length:65536}, () => rand()-.5);
  function noise(x,y) {
    const i=floor(x),j=floor(y);
    let u=x-i,v=y-j;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    const ij=(i&255)|((j&255)<<8),ij1=((i+1)&255)|((j&255)<<8);
    return lerp(lerp(noiseTable[ij],noiseTable[ij1],u),
      lerp(noiseTable[(ij+256)&65535],noiseTable[(ij1+256)&65535],u),v);
  }
  function fbm(x,y) {
    let v=0,wt=.58;
    for(let k=0;k<6;k++){
      v+=wt*noise(x,y);
      const tx=x*1.61-y*1.31+13;
      y=y*1.61+x*1.31+3; x=tx; wt*=.527;
    }
    return v;
  }
  const D=896, L=1024, M=512, N=592;
  let disk, map, globe, data, raster, pixels, lng, lat, lambert, limb, lastYaw;
  let phase=0, line=0;
  function dustRows(y) {
    if(y===0){disk=surface(D);data=disk.getContext('2d').createImageData(D,D);}
    const arr=data.data;
    for(let x=0;x<D;x++){
      const u=(x-D/2)*2/D,v=(y-D/2)*2/D,r=sqrt(u*u+v*v);
      if(r>1)continue;
      const a=atan2(v,u),idx=(y*D+x)*4;
      const b=a+6*r;
      const gas=fbm(9*r*cos(b),9*r*sin(b));
      const d=r+gas*.037;
      const ridges=fbm(d*39,cos(a)*1.8+sin(a+2*r)*.8);
      const filaments=sin(d*214+sin(d*86)*2.1+sin(a+2.7)*1.5);
      const spiral=sin(2*a+25*r+5*gas);
      const inner=exp(-r*5.3), even=exp(-r*1.8);
      const gaps=1-.55*exp(-pow((d-.45)*95,2))-.67*exp(-pow((d-.65)*84,2));
      const grit=(noise(x*2.41,y*2.83)+noise(x*.42,y*.36))*.17;
      const shades=1+1.13*gas+.93*ridges+.066*filaments+.17*spiral+grit;
      const light=shades*shades*(inner*1.17+.31*even+.07)*gaps;
      const edge=smooth(.02,.06,r)*(1-smooth(.61,1,r));
      const blue=smooth(.35,.88,r);
      arr[idx]  = 18+light*(320-90*blue);
      arr[idx+1]= 11+light*(144+55*inner+101*blue)+44*light*light;
      arr[idx+2]= 10+light*(66+55*inner+220*blue)+44*light*light;
      arr[idx+3]= 255*edge*sat(.24+shades*.5-.18*r);
    }
    if(y===D-1){disk.getContext('2d').putImageData(data,0,0);data=null;}
  }
  function lavaRows(y) {
    if(y===0)map=new Uint8ClampedArray(L*M*4);
    // Continue past longitude 360 and blend back into the initial strip.
    for(let x=0;x<L+80;x++) {
      const a=x*.009,b=y*.009,idx=(y*L+(x%L))*4;
      const blend=smooth(L,L+80,x);
      const q=fbm(a+14,b+23),w=fbm(a*2+23.1,b*2-3);
      const u=a+q*.86,v=b+w*.29;
      const mantle=fbm(3.25*u,3.25*v),islands=fbm(6.25*u-11.2,6.25*v+4.1);
      const s=abs(mantle+.3*islands+.065), f=abs(islands+.08*q);
      const rock=fbm(a*40,b*40),spark=noise(a*225,b*830);
      const melt=pow(sat(.87+1.68*q+w*1.4),2);
      const fire=(.11+exp(-s*22)+.8*exp(-s*85)+.57*exp(-f*57)+.29*exp(-abs(rock)*35))*melt;
      const heat=(fire+.28*smooth(.13,.47,mantle+q+.2*w))*(1+.85*rock+spark*.44);
      const basalt=sat(.3+1.35*islands+.7*rock+spark*.29);
      map[idx]  =lerp(min(255,7+33*basalt+490*heat),map[idx],blend);
      map[idx+1]=lerp(min(255,6+24*basalt+max(0,heat-.07)*168),map[idx+1],blend);
      map[idx+2]=lerp(min(255,8+23*basalt+max(0,heat-.4)*67),map[idx+2],blend);
      map[idx+3]=lerp(sat(heat)*250,map[idx+3],blend);
    }
  }
  // Ray/sphere intersections and grazing-angle terms for each pixel.
  function globeRows(y) {
    if(y===0){
      globe=surface(N);raster=globe.getContext('2d');
      pixels=raster.createImageData(N,N);
      lng=new Uint16Array(N*N);lat=new Uint16Array(N*N);
      lambert=new Float32Array(N*N);limb=new Float32Array(N*N);
    }
    for(let x=0;x<N;x++){
      const a=(x+.5)*2/N-1,b=(y+.5)*2/N-1,sq=a*a+b*b;
      if(sq>=1)continue;
      const z=sqrt(1-sq), i=y*N+x;
      lng[i]=floor(L*(.5+atan2(a,z)/TAU));
      lat[i]=min(M-1,floor(M*(.5+asin(b)/PI)));
      lambert[i]=.065+sqrt(sat(.58*a-.75*b+.21*z))*.94;
      limb[i]=pow(1-z,2.9);
      pixels.data[4*i+3]=255*sat((1-sq)*N/4);
    }
  }
  function prepare(through=3,deadline=null) {
    const work=[dustRows,lavaRows,globeRows], rows=[D,M,N];
    const start=performance.now();
    while(phase<through) {
      work[phase](line++);
      if(line===rows[phase]){line=0;phase++;}
      if(deadline&&(performance.now()-start>6||deadline.timeRemaining()<1))break;
    }
  }
  function bake(deadline) {
    prepare(3,deadline);
    if(phase<3)scheduleBake();
  }
  function scheduleBake() {
    if(typeof requestIdleCallback==='function') requestIdleCallback(bake,{timeout:240});
    else if(typeof window.setTimeout==='function') window.setTimeout(()=>bake({timeRemaining:()=>6}),28);
  }
  if(typeof document!=='undefined')scheduleBake();
  function spinPlanet(angle) {
    if(phase<3)prepare();
    const yaw=Math.round(angle*L/TAU);
    if(yaw===lastYaw)return;
    lastYaw=yaw;
    const out=pixels.data;
    for(let i=0;i<N*N;i++){
      const k=i*4;
      if(!out[k+3]) continue;
      const j=(((lng[i]+yaw)&1023)+lat[i]*L)<<2;
      const sun=lambert[i],rim=limb[i];
      const fire=map[j+3]/255;
      const energy=.17+sun*.77+fire*.66;
      out[k]=map[j]*energy+92*rim+sun*17;
      out[k+1]=map[j+1]*energy+sun*(11+96*rim);
      out[k+2]=map[j+2]*energy+sun*(12+73*rim);
    }
    raster.putImageData(pixels,0,0);
  }
  const cloud=Array.from({length:1180},(_,i)=>{
    const radial=pow(rand(),.75)*.94+.057;
    return {d:radial,theta:rand()*TAU,e:rand(),g:rand(),v:(rand()-.5)*.157,
      phase:rand()*TAU,size:pow(rand(),5)*.005+.0006,kind:i%5};
  });
  const stoneColors=['#f7d29f','#ffb366','#efe0c7','#c4b3a6','#ffe8bd'];
  const glowStops=['rgba(255,255,243,1)','rgba(255,214,136,.84)','rgba(255,135,51,.31)','rgba(255,88,24,.078)','rgba(255,117,50,0)'];
  function glow(g,x,y,r,a=1,c=glowStops){
    if(a<.002||r<.1)return;
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    [0,.065,.24,.59,1].forEach((u,i)=>grad.addColorStop(u,c[i]));
    g.save();g.globalAlpha*=sat(a);g.globalCompositeOperation='lighter';
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function shaft(g,x,y,len,a,angle=0) {
    if(a<.005)return;
    g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=sat(a);
    g.globalCompositeOperation='lighter';
    const grad=g.createLinearGradient(-len,0,len,0);
    grad.addColorStop(0,'#fe9d5000');grad.addColorStop(.45,'#ffad5166');
    grad.addColorStop(.5,'#fffbe1');grad.addColorStop(.55,'#ffad5166');grad.addColorStop(1,'#fe9d5000');
    g.fillStyle=grad;g.fillRect(-len,-.48,len*2,.96);
    g.globalAlpha*=.19;g.fillRect(-len,-2,len*2,4);
    g.restore();
  }
  function rim(g,x,y,r,orange,cold=0) {
    const cya=lerp(86,174,cold)|0, red=lerp(255,96,cold)|0;
    const col=red+','+cya+','+(lerp(34,255,cold)|0);
    const aura=g.createRadialGradient(x,y,.88*r,x,y,1.26*r);
    aura.addColorStop(0,'rgba('+col+',0)');
    aura.addColorStop(.265,'rgba('+col+',.25)');
    aura.addColorStop(.315,'rgba('+col+',.92)');
    aura.addColorStop(.34,'rgba('+col+',.34)');
    aura.addColorStop(.53,'rgba('+col+',.09)');aura.addColorStop(1,'rgba('+col+',0)');
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=sat(orange);
    g.fillStyle=aura;g.fillRect(x-r*1.26,y-r*1.26,r*2.52,r*2.52);g.restore();
  }
  function ready(img){return img && (img.complete&&img.naturalWidth>0||!('complete' in img)&&img.width>0)}
  let sunMap;
  function solarPlate(img) {
    if(sunMap)return sunMap;
    sunMap=surface(1536);
    const c=sunMap.getContext('2d');
    c.drawImage(img,0,0,1536,1536);
    c.globalCompositeOperation='destination-in';
    const fade=c.createRadialGradient(768,768,634,768,768,767);
    fade.addColorStop(0,'black'); fade.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=fade;c.fillRect(0,0,1536,1536);
    return sunMap;
  }
  function star(g,x,y,r,R,t,p,img){
    const detailed=smooth(.04,.17,r/R);
    glow(g,x,y,r*3.8+R*.24,.69-.3*detailed);
    if(detailed>0&&ready(img)){
      g.save();g.globalAlpha*=detailed;
      circle(g,x,y,r);g.fillStyle='#120a05';g.fill();
      g.globalCompositeOperation='lighter';
      g.translate(x,y);g.rotate(-.38+.184*(p-13)+.009*t);
      const m=r/.798;
      g.drawImage(solarPlate(img),-m,-m,2*m,2*m);
      g.restore();
    }
    g.save();g.globalAlpha*=ready(img)?1-detailed:1;
    const radial=g.createRadialGradient(x,y,0,x,y,r);
    radial.addColorStop(0,'#fff');radial.addColorStop(.7,'#fff1b4');radial.addColorStop(1,'#ff8948');
    g.fillStyle=radial;circle(g,x,y,r);g.fill();g.restore();
    if(detailed>0){
      rim(g,x,y,r,.45*detailed);
      g.save();g.translate(x,y);g.globalCompositeOperation='lighter';
      for(let i=0;i<38;i++){
        const pt=cloud[12*i],a=pt.theta+.07*(p-13)+t*.003;
        const s=r*(.06+.08*pt.e),lift=s*(.88+.57*pt.g+.37*sin(t*.57+pt.phase));
        g.save();g.rotate(a);g.translate(0,-r);
        g.beginPath();g.moveTo(-s*.31,s*.12);
        g.bezierCurveTo(-s*.56,-lift,s*.92,-lift*.65,s*.49,0);
        g.strokeStyle='rgba(255,142,65,'+detailed*(.04+.24*pt.e)+')';g.lineWidth=1.15;g.stroke();g.restore();
      }g.restore();
    }
    const rayAngle=-.63-.16*(p-13)-t*.009;
    const bx=x+r*cos(rayAngle),by=y+r*sin(rayAngle);
    glow(g,bx,by,r*.44+R*.23,.82+.15*sin(t*1.62));
    shaft(g,bx,by,R*1.04,.76-.47*detailed);
    shaft(g,bx,by,R*.39,.55-.36*detailed,1.26);
  }
  function diskShot(g,x,y,R,p,t,my){
    const size=R*(1.14+.53*smooth(11.45,12.42,p)+1.05*smooth(12.1,12.9,p)-1.4*smooth(13.18,13.89,p));
    const angle=lerp(-.34,.19,smooth(11.55,13.55,p))-.45*smooth(13.31,14.45,p);
    const tilt=max(.1,.22+.095*sin(3.85*p-8)+.023*my);
    const opacity=pulse(11.45,11.99,12.3,12.93,p)+.59*pulse(13.22,13.78,13.97,14.86,p);
    if(opacity<.001)return;
    if(phase<1)prepare(1);
    g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=opacity;
    g.scale(1,tilt);g.rotate(.14*t+.7*(p-12));
    g.drawImage(disk,-size,-size,size*2,size*2);
    g.globalCompositeOperation='lighter';g.globalAlpha*=.24;g.rotate(-.22-.064*t);
    g.drawImage(disk,-size*.9,-size*.9,size*1.8,size*1.8);
    g.restore();
    g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=opacity;
    const size0=size/1.22,alpha=g.globalAlpha;
    for(const pt of cloud){
      const a=pt.theta+(t*.055+.23*(p-12))/sqrt(pt.d*pt.d*pt.d);
      const z=sin(a)*pt.d,k=1/(1-.25*z),px=size0*pt.d*cos(a)*k,py=size0*(z*tilt+pt.v*(.23+.42*pt.e))*k;
      const rad=(z>.34?.9:.41)*size0*pt.size*k;
      g.globalAlpha=alpha*(.18+pt.g*.67);g.fillStyle=stoneColors[pt.kind];
      g.fillRect(px,py,max(.6,rad),max(.45,rad*.54));
    }
    g.restore();
  }
  const stones=[];
  function stone(kind) {
    if(stones[kind])return stones[kind];
    const img=surface(64),c=img.getContext('2d');
    c.translate(32,32);
    const grad=c.createRadialGradient(22,0,1,20,0,39);
    grad.addColorStop(0,'#ffffdb');grad.addColorStop(.09,'#f6cf90');
    grad.addColorStop(.38,'#946447');grad.addColorStop(.56,'#3b271e');grad.addColorStop(1,'#0a090b');
    c.fillStyle=grad;c.beginPath();
    for(let k=0;k<13;k++){
      const a=TAU*k/13+kind,dr=26*(1+.16*sin(40*k+kind*.62));
      c.lineTo(dr*cos(a),dr*.95*sin(a));
    }
    c.closePath();c.fill();c.clip();
    for(let i=0;i<21;i++){
      const h=cloud[i+kind];
      c.fillStyle=i%3?'#281d1b4a':'#ffab561c';
      circle(c,26*(2*h.e-1),26*(2*h.g-1),6*h.d);c.fill();
    }
    stones[kind]=img;return img;
  }
  function debris(g,R,p,t,x,y,sx,sy,behind,earthR) {
    const fade=pulse(13.29,13.84,14.63,15.44,p);
    if(fade<.003)return;
    g.save();
    const alpha=g.globalAlpha,pitch=.28+.16*sin(3*p),roll=-.27+.24*sin(p*2.58);
    const converge=smooth(13.92,14.91,p),zoom=1+.86*smooth(14,14.68,p);
    for(let i=0;i<495;i++){
      const dot=cloud[i];
      const a=dot.theta+(t*.2+p*.37)/(.36+1.25*dot.d);
      const z=sin(a)*dot.d,s=zoom/(1-.43*z),d=(.06+.79*dot.d)*(1-converge*.52)+earthR/R*.47;
      const u=d*cos(a)*s,v=(d*sin(a)*pitch+dot.v*1.09)*s;
      const px=x+R*(cos(roll)*u-sin(roll)*v),py=y+R*(sin(roll)*u+cos(roll)*v);
      if((z<0)!==behind)continue;
      g.globalAlpha=alpha*fade*(.28+.7*dot.g);
      const r=R*(.00065+dot.size*.7+pow(dot.e,26)*(.007+.029*max(0,z)))*s;
      if(r<1.7){
        g.fillStyle='#e5bd8e';g.fillRect(px,py,max(.7,r),max(.55,r*.7));
      } else {
        g.save();g.translate(px,py);g.rotate(atan2(sy-py,sx-px)+.13*sin(a*2));
        const k=r*1.18;
        g.drawImage(stone(i%12),-k,-k,k*2,k*2);g.restore();
      }
    }
    g.restore();
  }
  function scorched(g,x,y,r,angle,p) {
    if(r<.1)return;
    spinPlanet(angle);
    const cool=smooth(16.05,16.68,p);
    glow(g,x,y,r*2.2,(1-cool)*.45);
    g.save();g.translate(x,y);g.rotate(.24*sin(p));
    g.drawImage(globe,-r,-r,r*2,r*2);
    circle(g,0,0,r);g.clip();
    const terminator=g.createLinearGradient(-.66*r,.71*r,.72*r,-.69*r);
    terminator.addColorStop(0,'rgba(9,9,19,.59)');
    terminator.addColorStop(.55,'rgba(29,13,15,.025)');
    terminator.addColorStop(.85,'rgba(255,129,47,.12)');
    terminator.addColorStop(1,'rgba(255,224,180,.89)');
    g.fillStyle=terminator;g.fillRect(-r,-r,2*r,2*r);
    if(cool>0){
      g.globalAlpha*=cool;
      const haze=g.createRadialGradient(0,0,0,0,0,r);
      haze.addColorStop(0,'#080d12');haze.addColorStop(.62,'#0d1c2c');haze.addColorStop(.89,'#384751');
      haze.addColorStop(.978,'#79b5ce');haze.addColorStop(1,'#ffd4a6');
      g.fillStyle=haze;g.fillRect(-r,-r,2*r,2*r);
    }
    g.restore();
    rim(g,x,y,r,.64,cool);
    const bx=x+.72*r,by=y-.69*r;
    glow(g,bx,by,r*.64,.37);
  }
  function satellite(g,img,x,y,r,phase,hot) {
    if(r<.2)return;
    g.save();g.translate(x,y);g.rotate(phase);
    circle(g,0,0,r);g.clip();
    if(ready(img))g.drawImage(img,-r*1.009,-r*1.009,r*2.018,r*2.018);
    else{g.fillStyle='#b1a193';g.fillRect(-r,-r,r*2,r*2);}
    const dark=g.createRadialGradient(-r*.84,-r*.68,r*.07,-r*.82,-r*.65,r*1.9);
    dark.addColorStop(0,'rgba(255,237,207,.52)');
    dark.addColorStop(.34,'rgba(95,77,68,.16)');
    dark.addColorStop(.67,'rgba(14,16,23,.88)');
    dark.addColorStop(1,'rgba(10,9,12,.97)');
    g.fillStyle=dark;g.fillRect(-r,-r,2*r,2*r);
    if(hot>0){g.globalAlpha*=hot*.62;g.fillStyle='#ef5e20';g.fillRect(-r,-r,2*r,2*r);}
    g.restore();
    rim(g,x,y,r,.34+hot*.5,.8*(1-hot));
  }
  function collision(g,x,y,r,p,t,R,moon,portrait,w,h) {
    const hit=15.475, stage=p-hit, eject=sat(stage/.56);
    const ax=x+.69*r,ay=y-.706*r;
    const approach=smooth(15.03,15.585,p);
    if(p>=15.02&&p<=hit+.06) {
      const fromRight=R*.91*(1-approach),size=.37*r*(1-smooth(hit-.014,hit+.05,p));
      g.save();g.globalAlpha*=pulse(15.02,15.2,hit-.036,hit+.044,p);
      satellite(g,moon,ax+fromRight*1.08,ay+fromRight*.15,size,-.62,0);
      g.restore();
    }
    if(stage<-.08)return;
    const flash=pulse(-.075,.017,.02,.32,stage);
    const ash=pulse(-.045,.06,.39,.76,stage);
    const cx=lerp(ax,w*(portrait?.615:.72),smooth(.015,.48,stage))+.025*R*sin(stage*7);
    const cy=lerp(ay,h*(portrait?.28:.32),smooth(.015,.48,stage))+.13*R*stage*stage;
    if(ash>.001){
      g.save();g.globalCompositeOperation='lighter';
      const alpha=g.globalAlpha;
      for(let i=0;i<685;i++){
        const pt=cloud[i];
        const birth=(.028+.87*pt.d)*R,age=sat((stage+.041-.042*pt.g)/.67);
        if(age<=0)continue;
        const orbit=age*7.4+pt.phase+.08*t;
        const direction=lerp(-3.17,.8,pt.e)+.13*age;
        const speed=birth*(.42+pt.d);
        const collect=smooth(.32,.8,age)*pow(pt.g,.34);
        const dist=speed*(1-pow(1-age,3));
        const px=lerp(ax+dist*cos(direction),cx+cos(orbit)*R*pt.d*(1-age)*.88,collect);
        const py=lerp(ay+dist*sin(direction)+R*age*age*.34,cy+sin(orbit)*R*.31*pt.d*(1-age),collect);
        const len=(1-smooth(.006,.45,age))*speed*.081;
        const rad=max(.65,pt.size*R*(1-age)*1.37);
        g.globalAlpha=alpha*ash*(.18+.78*pt.g);
        g.strokeStyle=i%7?'#ff9a44':'#fff2cf';g.lineWidth=rad*.62;
        g.beginPath();g.moveTo(px,py);g.lineTo(px-len*cos(direction)+.3,py-len*sin(direction)+.7);g.stroke();
      }
      g.restore();
    }
    if(flash>.002) {
      glow(g,ax,ay,R*.83,flash);
      glow(g,ax,ay,R*1.26,flash*.81);
      glow(g,ax,ay,R*.4,flash);
      shaft(g,ax,ay,w*.92,flash,-.09);
    }
    const moonR=R*(portrait?.167:.128)*smooth(.12,.51,stage)*(1-.48*smooth(.59,1.2,stage));
    const scale=smooth(16.18,16.73,p);
    const dx=cx+scale*R*.2-x,dy=cy-scale*h*.66-y;
    const separation=max(1,(r+moonR+.075*R)/max(.001,Math.hypot(dx,dy)));
    satellite(g,moon,x+dx*separation,y+dy*separation,moonR,-.27+stage*.24,1-eject);
  }
  window.solar=function(g,w,h,p,t,mx=0,my=0,images={},view={yaw:0,pitch:0}) {
    if(p<=11.45||p>=16.55)return;
    const portrait=w/h<.92,R=min(h,w*(portrait?1:1.07)),enter=smooth(11.45,11.91,p),exit=smooth(16.29,16.55,p);
    const tx=w*(portrait?.5:.63)+mx*.017*R,ty=h*(portrait?.35:.42)+my*.013*R;
    const outward=smooth(13.12,14.61,p),fade=1-smooth(14.39,15.17,p);
    const sx=tx+R*(outward*(portrait?.28:.31)-.078*(1-enter)),sy=ty+R*(.044*(1-enter)-.32*outward);
    const radius=R*(.013+.024*enter+(portrait?.311:.298)*smooth(12.09,13.18,p))*(1-.95*smooth(13.09,13.91,p));
    g.save();
    try {
      if(fade>0) {
        g.save();g.globalAlpha*=enter*fade;
        diskShot(g,sx,sy,R,p,t+view.yaw*20,my+view.pitch*5);
        star(g,sx,sy,radius,R,t,p,images.sun);
        g.restore();
      }
      if(p>13.29){
        const formation=smooth(13.57,15.14,p),recede=smooth(15.49,16.1,p),descent=smooth(16.08,16.85,p);
        const planetR=R*(.003+.027*smooth(13.65,14,p)+.285*pow(formation,2)+.1*recede+2.04*pow(descent,2.5));
        const x=tx+R*(-.137*(1-formation)+.047*sin((p-14)*3)*(1-recede)-recede*(portrait?.27:.51)+descent*.29);
        const y=ty+R*(.097*(1-formation)+recede*(portrait?.58:.505)+1.4*pow(descent,2.5)-.62*descent);
        g.globalAlpha*=1-exit;
        debris(g,R,p,t,x,y,sx,sy,true,planetR);
        if(p>13.57) {
          g.save();g.globalAlpha*=smooth(13.57,13.88,p);
          scorched(g,x,y,planetR,.32*(p-15)+.019*t+view.yaw,p);
          g.restore();
        }
        debris(g,R,p,t,x,y,sx,sy,false,planetR);
        if(p>15)collision(g,x,y,planetR,p,t,R,images.moon,portrait,w,h);
      }
    } finally {g.restore();}
  };
})();

