/* CPU projection. The dust, nebular filaments and curved stellar disc keep
   their 3D positions even when the browser has no WebGL context. */
window.makeVolume=function(){
 const {cos,sin,sqrt,PI,min,max,abs}=Math;
 let seed=87361;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grains=Array.from({length:6650},(_,i)=>{
  const radius=.012+r()**1.3,phi=PI*2*r(),spiral=radius*5+(i%3)*PI*2/3+.45*(r()+r()-1);
  const z=2*r()-1,k=sqrt(1-z*z);
  return {x:k*cos(phi),y:k*sin(phi),z,phi,radius,spiral,depth:r()-.5,light:r()**6,hot:r()<.49}
 });
 const sat=x=>max(0,min(1,x)),s=(a,b,p)=>{const f=sat((p-a)/(b-a));return f*f*(3-2*f)};
 return function(c,p,t,w,h,x,y,v,gl,low){
    if(p<.51)return;
    const S=min(w,h),orbit=s(7.21,7.95,p)*(1-s(8.25,8.75,p)),disk=s(11.44,12,p)*(1-s(14.95,15.6,p)),burst=s(9.94,10.24,p)*(1-s(10.43,11.6,p));
    const cloud=s(20.6,20.98,p)*(1-s(22.17,22.7,p)),start=1-s(.19,.52,p);
    const energy=max(orbit,disk,burst,cloud,start);
    const vis=gl?.15:.42+energy*.41;
    const theta=v.yaw+.041*sin(.12*t),phi=v.pitch+.025*cos(t*.14)+orbit*1.07+disk*1.29;
    const cy=cos(theta),sy=sin(theta),cx=cos(phi),sx=sin(phi);
    const n=gl?330:Math.floor((880+5270*orbit+1750*max(burst,disk))*(low?.73:1));
    const fireflies=s(20.62,21.1,p)*(1-s(21.44,21.95,p));
    c.save();c.globalCompositeOperation='lighter';
    const spin=(p-8)*.48+t*.018;
    for(let i=0;i<n;i++){
      const q=grains[i];let a=q.x,b=q.y,d=q.z;
      const field=i<470;
      if(field){
        const depth=q.radius*3.5+1;
        a*=depth*w/S;b*=depth*h/S;d*=1.46;
      }else if(orbit+disk>0){
        const l=q.radius*(orbit?1.05:1.52),angle=(orbit?q.spiral:q.phi)+spin+.072*t*disk/(.2+l);
        a=l*cos(angle);b=l*sin(angle);d=q.depth*.07;
      }else{
        const rad=.26+q.radius*.96+burst*(p-10)*1.6;
        a*=rad;b*=rad;d*=rad
      }
      const dx=a*cy-d*sy,zz=d*cy+a*sy,dy=b*cx-zz*sx,dz=b*sx+zz*cx;
      if(dz>1.98)continue;
      const scale=S*.68*v.zoom/(2.18-dz);
      const px=x+dx*scale,py=y+dy*scale-fireflies*35*sin(.2*t+q.phi);
      if(px<0||py<0||px>w||py>h)continue;
      const rr=min(2,(.38+q.light*1.04)*min(1.55,scale/S*2.1));
      c.fillStyle=fireflies>.35?'#ffe186':q.hot?'#ffd9a2':'#c2deff';
      c.globalAlpha=sat((.23+.74*q.light)*vis*(field?.7:.69)*s(.51,.88,p)*(field?1:.2+.8*energy));
      c.fillRect(px,py,rr,rr);
      if(q.light>.92){
        c.globalAlpha*=.19;c.beginPath();c.arc(px,py,rr*1.75,0,PI*2);c.fill();
        if(fireflies>.2){c.beginPath();c.arc(px,py,rr*5,0,PI*2);c.fill()}
      }
    }
    c.restore()
 }
};
