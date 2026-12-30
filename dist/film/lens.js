/*
 * Opening optical study. A dust disc sampled in cylindrical coordinates.
 * Two image branches approximate the far side bending over and under the
 * shadow. The projection is designed for art direction, not GR measurement.
 * Rebuild the radiance map only as the observer changes latitude.
 */
window.makeLens=function(){
 const {sin,cos,min,max,abs,sqrt,exp,PI,pow}=Math;
 const hot=document.createElement("canvas"),
       disk=hot.getContext("2d");
 const tex=document.createElement('canvas'),ctx=tex.getContext('2d');
 const TAU=2*PI, sat=x=>max(0,min(1,x)),sm=(a,b,v)=>{const x=sat((v-a)/(b-a));return x*x*(3-2*x)};
 let seed=3161;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const lattice=Float32Array.from({length:65536},()=>rand()-.5);
 function noise(a,b){
   const x=Math.floor(a),y=Math.floor(b);let i=a-x,j=b-y;
   i*=i*(3-2*i);j*=j*(3-2*j);
   const n=(x&255)+((y&255)<<8),m=((x+1)&255)+((y&255)<<8);
   return (lattice[n]*(1-i)+lattice[m]*i)*(1-j)+(lattice[(n+256)&65535]*(1-i)+lattice[(m+256)&65535]*i)*j
 }
 function streams(u,v){
   const n=noise(u*10.6,v*3.8);
   const r=u+.013*n+.004*noise(u*41,v*12);
   return .92+.53*n+.44*noise(r*43,v*6)+.66*noise(r*112,v*7.6)+.51*noise(r*219,v*15)+.39*noise(r*390,v*27)+.26*noise(r*739,v*103)
 }
 const flakes=Array.from({length:1790},()=>[rand(),rand(),rand(),rand(),rand()]);
 let scale=0;
 function build(tilt,res){
  scale=res;
  const W=tex.width=Math.ceil(res*7),H=tex.height=Math.ceil(res*4.4);
  hot.width=W;hot.height=H;
  const img=ctx.createImageData(W,H),bytes=img.data;
  const bright=disk.createImageData(W,H),sparks=bright.data;
  const Y=1/max(.032,tilt);
  for(let j=0,k=0;j<H;j++){
   const y=(j-H*.5)/res;
   for(let i=0;i<W;i++,k+=4){
    const x=(i-W*.5)/res,r=sqrt(x*x+y*y),a=abs(y),u=abs(x);
    if(r>2.36 && a>tilt*3.6+.8)continue;
    const d=r-1,dy=y-.017*x*x,ang=x/(r+.0001);
    const left=sat(.54-.45*ang),boost=.32+1.2*left*left;
    const arc=sm(.004,.064,d)*sm(.41+tilt*.68,.095,d);
    const streak=abs(y-.02);
    const dY=dy*Y,disc=sqrt(x*x+dY*dY);
    const central=sat(1-abs(d)*.66);
    const size=1-.9*sm(1.45,3.54,disc);
    const ramp=sm(.72,1.18,disc)*sm(3.48,1.42,disc);
    const upper=y<0?.96:.47,rad=d/(.42+.92*tilt);
    let power=0;
    if(arc>.0001){
     const wave=streams(rad+.03*ang,ang*1.5+Math.sign(y));
     power=upper*arc*wave*wave*(.5+.6*left)*1.55*sm(.53,.065,d);
    }
    if(disc<3.5){
     const w=streams(disc*.25,(x+.1)*.58);
     const horizon=sm(-.5,.27,dY);
     const curve=horizon;
     const light=ramp*curve*w*w*boost*size*1.57;
     sparks[k]=255;sparks[k+1]=min(255,151+58*light);sparks[k+2]=min(255,64+78*light);
     sparks[k+3]=255*min(1,light*.83)*sm(3.45,2.34,u);
    }
    const photon=abs(d-.008);
    power+=.83/(1+photon*100)+1.9/(1+photon*photon*41000);
    power+=.75/(1+abs(d-.055)*140)*sm(.008,.032,d);
    power+=.136*central*central*(d>0?1:.10);
    power+=.44/(1+streak*19)*sm(.43,1.28,u);
    const arm=sm(.1,.66,u)*sm(3.46,1.02,u);
    power+=arm*(.08+boost*.5)/(1+abs(dy-.014)*(14-tilt*9));
    const glow=1/(1+33*((x+1.1)**2+(y-.009)**2));
    power+=glow*1.28;power*=.11+.89*max(sm(.7,1.,r),sm(-.24,.1,dY));
    const taper=sm(3.49,2.36,u)*sm(2.19,1.35,a)*max(sm(2.32,1.31,r),sm(tilt*3.6+.78,tilt*1.4,a));
    const grain=.94+.12*rand();
    const luminous=power*grain;
    const red=255*(1-exp(-1.84*luminous));
    const green=255*(1-exp(-.8*luminous));
    const blue=249*(1-exp(-.34*luminous*luminous));
    const alpha=max(sm(1.064,.993,r),min(1,red/242));
    if(alpha<=.004)continue;
    bytes[k]=(red+1)/alpha;bytes[k+1]=(green+2)/alpha;bytes[k+2]=(blue+4)/alpha;bytes[k+3]=taper*alpha*255;
   }
  }
  ctx.putImageData(img,0,0);disk.putImageData(bright,0,0);
 }

 return function(c,w,h,p,t,mx,my,view,im,haze,low){
   const s=min(w,h),mobile=w/h<.92;
   const fly=sm(.022,.56,p),approach=sm(.36,.62,p),dissolve=1-sm(.44,.65,p);
   const look=view.focus, yaw=view.yaw,pitch=view.pitch;
   const x0=mobile?.5:.704,y0=mobile?.325:.456;
   const X=w*(x0+(.5-x0)*look+((mobile?.5:.63)-x0)*fly)+s*.012*mx;
   const Y=h*(y0+(.47-y0)*look+((mobile?.35:.42)-y0)*fly)+s*.009*my;
   const R=s*(mobile?.309:.222)*(1+.065*fly+fly*fly*fly*4.6)*view.zoom;
   const tilt=.103,incidence=1+1.86*sin(pitch*.77+yaw*.29);
   const rotation=-.32-.085*fly-.032*my+.012*sin(t*.17)+.42*sin(yaw*.87)+pitch*.51;
   const res=max(108,min(mobile?178:220,Math.round(s*(mobile?.4:.265))));
   if(scale!==res)build(tilt,res);
   c.save();c.globalAlpha=dissolve;
   if(im.naturalWidth){
      const B=max(w*1.14,h*(mobile?1.67:2.06))*(1+.09*fly+.005*sin(t*.14)),H=B*im.naturalHeight/im.naturalWidth;
      const cx=mobile?w*.5-.66*B:w*.49-.5*B,cy=h*(mobile?.31:.50)-H*.5;
      c.drawImage(im,cx+mx*.006*w-sin(yaw*.55)*.033*B,cy+my*.007*h+pitch*.031*H,B,H);
   }
   const dusk=c.createLinearGradient(0,0,mobile?0:w,mobile?h:0);
   if(mobile){dusk.addColorStop(0,'#00040b9c');dusk.addColorStop(.4,'#03060c03');dusk.addColorStop(.68,'#01040ce8');dusk.addColorStop(.709,'#02040aff');dusk.addColorStop(1,'#02040aff')}
   else {dusk.addColorStop(0,'#00040b3e');dusk.addColorStop(.36,'#00030a76');dusk.addColorStop(.65,'#00020712');dusk.addColorStop(1,'#00040a1a')}
   c.fillStyle=dusk;c.fillRect(0,0,w,h);
   c.translate(X,Y);c.rotate(rotation);
   c.drawImage(tex,-R*3.5,-R*2.2,7*R,4.4*R);
   c.globalCompositeOperation='lighter';
   c.save();c.scale(1,incidence);c.drawImage(hot,-R*3.5,-R*2.2,7*R,4.4*R);c.restore();
   // Keplerian flow. Depth determines occlusion by the central shadow.
   for(let i=0;i<flakes.length;i++){
     const f=flakes[i],r=1.35+f[0]*2.3,a=f[1]*TAU+yaw+t*.35/(r*sqrt(r))+.83*fly;
     const xx=cos(a)*r,z=sin(a)*r;
     const yy=(z*tilt*incidence+(.025+.135*f[4]**5)*(f[2]-.5)*r+.014*xx*xx);
     if(z<0&&xx*xx+yy*yy<1.23)continue;
     c.globalAlpha=dissolve*(.06+f[3]**3*.72)*sm(3.66,1.45,r);
     c.fillStyle=f[4]>.72?'#fffcd1':'#ff9634';
     c.fillRect(xx*R,yy*R,(.003+.016*f[4]**3)*R,max(.6,.004*R))
   }
   haze(-R*1.07,0,R*.83,'#ff993e',.53*dissolve,.43);
   haze(-R*1.07,0,R*2,'#ff9e50',.38*dissolve,.008);
   c.restore();
   if(approach>0)haze(X,Y,s*.14,'#ffe3c7',approach*.8)
 }
};
