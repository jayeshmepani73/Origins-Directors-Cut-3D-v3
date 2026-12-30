/* The late Earth sequence. Both the meteor and lens can be scrubbed in either
   direction. Source positions remain fixed as the mass and alignment change. */
window.buildEpochs=function(c,stars,sm,plate,haze,fill,point,drift){
 const {PI,sin,cos,sqrt,min,max,abs,pow,exp}=Math,T=PI*2;
 let seed=98812;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const disk=Array.from({length:15300},(_,i)=>{
   const r=.0004+random()**1.6*.104,a=r*43+PI*(i%2)+.38*(random()+random()+random()-1.5);
   return [r*cos(a),r*sin(a)*.67,(random()-.5)*.004,random(),random()]
 });
 const sprinkle=Array.from({length:386},()=>{
   const a=random()*T,r=random()**1.84;
   return [cos(a)*r,sin(a)*r,(random()-.5)*.52,random(),random(),random()*T]
 });
 const frac=x=>x-Math.floor(x);
 // Each source point is projected onto the two roots of the single
 // thin-lens equation. The Einstein radius scales with sqrt(relative mass).
 function lens(p,t,w,h,s,x,y,mx,my,v,fade,low){
   const off=sm(27.18,27.71,p),enter=sm(26.36,26.83,p);
   const k=s*(.48+.52*enter)*(1+off*.78);
   const R2=.071*v.mass*sm(26.49,26.97,p);
   const a=-.134+.123*(1-sm(0,.34,v.mass))+.164*sm(26.44,27.1,p)+.092*sin(v.yaw)+.012*mx;
   const b=.028+.072*sin(v.pitch)-.016*my+.011*cos(t*.24);
   const rot=t*.036+v.yaw*.4+p*.4,co=cos(rot),si=sin(rot);
   c.save();c.globalCompositeOperation='lighter';
   haze(x,y,k*.6,'#244681',.46*fade);
   // A warm foreground cluster and a blue background source.
   for(const [u,d,z,g,j,ang] of sprinkle){
     const depth=1/(1+z),xx=x+k*depth*(u+z*sin(v.yaw)*.4),yy=y+k*depth*(d-z*sin(v.pitch)*.56);
     const size=k*(.002+.022*g**6)*depth;
     if(size<2){point(xx,yy,size*.65,'#ffd8b4',fade*(.21+.5*j));continue}
     c.save();c.translate(xx,yy);c.rotate(ang);
     haze(0,0,size*2.82,j>.19?'#eca973':'#88c6fc',fade*.38,.43);
     haze(0,0,size,'#ffdcbc',fade*.67,.52);point(0,0,size*.105,'#ffffce',fade*.8);
     c.restore()
   }
   haze(x,y,.136*k,'#e59152',.84*fade,.74);
   haze(x,y,.054*k,'#ffdfaa',fade,.68);
   for(let i=0;i<(low?8700:disk.length);i++){
     const [u,d,z,g,j]=disk[i];
     const sx=a+u*co-d*si,sy=b+u*si+d*co+z;
     const r2=max(.00000001,sx*sx+sy*sy),q=sqrt(1+4*R2/r2);
     const mag=(r2+2*R2)/(r2*q);
     const hot=g>.967;
     c.fillStyle=hot?'#e8fbff':j>.42?'#74dfff':'#647bef';
     const radius=(.35+g**4*1.18)*max(.66,min(1.52,k/736));
     for(let sign=1;sign>=-1;sign-=2){
       const gain=.5*(mag+sign);
       if(gain<.001)continue;
       const f=(1+sign*q)*.5;
       const xx=x+k*sx*f,yy=y+k*sy*f;
       c.globalAlpha=min(1,fade*(low?.22:.14)*min(2.7,gain**.5)*(.52+j));
       c.fillRect(xx-radius*.5,yy-radius*.5,radius,radius);
       if(hot&&gain>.4){
         c.globalAlpha*=.18;c.beginPath();c.arc(xx,yy,radius*3.6,0,T);c.fill()
       }
     }
   }
   c.restore()
 }
 function collision(p,t,w,h,s,x,y,alpha,mx,my){
   const launch=sm(22.51,23.015,p),shock=sm(23.004,23.49,p);
   const fire=1-sm(23.035,23.48,p);
   const hitX=x+s*.035*mx,hitY=y+.072*s;
   const r=max(w*1.12,s*1.94);
   c.save();
   c.translate(hitX,hitY);
   c.rotate(-.184+.04*(p-23)+my*.04);
   // Grazing light along the planetary limb.
   const rim=c.createRadialGradient(0,r,r-s*.18,0,r,r+s*.15);
   for(const [d,col] of [[0,'#091732'],[.47,'#226ca8'],[.54,'#d4eaff'],[.56,'#63a0ce'],[.63,'#204469'],[.8,'#11244066'],[1,'#07122900']])rim.addColorStop(d,col);
   c.globalAlpha=alpha;c.fillStyle=rim;c.fillRect(-2*w,-h,4*w,h*3);
   c.save();c.beginPath();c.arc(0,r,r,0,T);c.clip();
   plate('earthclouds',0,.4*s,r*1.32,alpha*.46,0,.53-.021*launch,.47,'screen');
   const shade=c.createLinearGradient(0,0,0,.68*s);
   shade.addColorStop(0,'#13233822');shade.addColorStop(.33,'#0813258f');shade.addColorStop(1,'#03040c');
   c.globalAlpha=alpha;c.fillStyle=shade;c.fillRect(-w,0,2*w,h*1.6);
   c.restore();
   const X=(1-launch)*.88*s,Y=-(1-launch)*.56*s;
   c.save();c.translate(X,Y);c.rotate(-.566);
   const trail=alpha*(1-sm(23.004,23.17,p));
   c.globalCompositeOperation='lighter';
   for(let j=0;j<56;j++){
     const [a,b,z,q]=stars[j],length=s*(.15+.95*a),dy=(b-.5)*s*.16;
     const tail=c.createLinearGradient(0,0,length,0);
     tail.addColorStop(0,'#fffae5');tail.addColorStop(.21,'#ff8544');tail.addColorStop(1,'#cc371400');
     c.strokeStyle=tail;c.lineWidth=.65+z**4*s*.018;c.globalAlpha=trail*(.04+.4*q**3);
     c.beginPath();c.moveTo(0,(q-.5)*s*.029);c.quadraticCurveTo(length*.53,dy*.24,length,dy);c.stroke()
   }
   haze(0,0,s*.43,'#ff541d',trail*.91,.35);haze(0,0,s*.132,'#ffba52',trail,.53);
   haze(0,0,s*.052,'#ffffe8',trail);c.restore();
   const blast=alpha*sm(22.93,23.01,p)*fire;
   haze(0,0,s*(.18+shock*1.23),'#ff6424',blast);
   haze(0,0,s*(.07+shock*.55),'#fff3be',blast,.63);
   haze(0,0,s*1.32,'#ffc882',blast,.037);
   c.globalCompositeOperation='lighter';
   if(shock>0)for(let i=0;i<760;i++){
     const [a,b,z,g]=stars[i],path=(.12+z)*s*sqrt(shock),xx=path*(a*2-1),yy=path*(shock-b)*.68;
     c.strokeStyle=i%3?'#ff8443':'#ffffbd';c.lineWidth=.5+g*1.28;c.globalAlpha=blast*g;
     c.beginPath();c.moveTo(xx,yy);c.lineTo(xx*.94,yy*.95-.03*path*shock);c.stroke()
   }
   c.restore();
 }
 return function draw(p,t,w,h,x,y,mx,my,view,low){
    const s=min(w,h),phone=w<h*.92,L=max(w,h*1.777);
    const on=(a,b,d,e)=>sm(a,b,p)*(1-sm(d,e,p));
    const forest=on(21.32,21.79,22.32,22.72);
    if(forest>0){
      const u=sm(21.34,22.68,p),width=max(w,h*1.5)*(1.24-.166*u);
      // Anchor the canopy, light and water to the same camera move. A
      // low-frequency jolt decays after each of the two footfall cues.
      const thud=mark=>{const age=max(0,(p-mark)*12);return sin(age*27)*exp(-age*6)};
      const sway=(thud(21.83)+.74*thud(22.09))*s*.0038;
      const top=min(-.014*h,h*(.177+.129*u)-width*.22)+sway;
      const anchor=(phone?.477:.483)+.018*sin(view.yaw);
      const center=w*.5+mx*s*.014,left=center-width*anchor;
      plate('giants',center,top,width,forest,0,anchor,0);
      const sunX=left+.315*width,sunY=top+.171*width;
      haze(sunX,sunY,s*.51,'#ffcc71',forest*(.13+.04*sin(t*.44)));
      // Glints run out from the feet of the herd in the backlit shallows.
      c.save();c.globalCompositeOperation='lighter';
      for(let k=0;k<26;k++){
        const [a,b,z]=stars[k];
        const phase=frac(t*.23+z),rx=width*(.002+.027*phase);
        const x=left+width*(.31+.07*(a-.5)),y=top+width*(.551+b*.021);
        c.globalAlpha=forest*sin(phase*PI)*.35;c.strokeStyle='#fff0b4';
        c.lineWidth=.5+z;c.beginPath();c.ellipse(x,y,rx,rx*.079,0,a*PI,a*PI+1.8);c.stroke()
      }
      c.restore();
      // A high gliding flock gives the clearing a second scale of motion.
      for(let k=0;k<5;k++){
        const [a,b,z]=stars[53+k],flight=(p-21.55)*1.13-.18*a;
        if(flight<=0||flight>=1)continue;
        const flap=.29*sin(25*flight+8*z)*(.5+.5*cos(13*flight+4*a));
        const x=left+width*(.732-.39*flight),y=top+width*(.124+.052*b+.025*flight+.006*sin(7*flight+z));
        const length=width*(.006+.007*z);
        c.save();c.translate(x,y);c.scale(length,length);c.rotate(-.17+.27*sin(6*flight+z));
        c.globalAlpha=forest*.63*sm(0,.18,flight)*(1-sm(.8,1,flight));c.fillStyle='#3b2119';
        c.beginPath();c.moveTo(-.55,0);c.lineTo(-.1,-.06);
        c.quadraticCurveTo(.1,-.48,.86,-.63-flap);c.lineTo(.17,-.04);
        c.lineTo(.49,.03);c.lineTo(.12,.07);c.quadraticCurveTo(.22,.33,.73,.64+flap);
        c.quadraticCurveTo(.09,.48,-.12,.06);c.closePath();c.fill();c.restore()
      }
      for(let i=0;i<92;i++){
        const [a,b,d,q]=stars[i],u=frac(a+t*.008*(.14+d))*w,v=frac(b-t*.009*d)*h;
        if(q>.78)haze(u,v,2+s*.009*d,'#ffd688',forest*d*.31);
        point(u,v,.36+q**5*1.8,'#ffcb80',forest*d*.57)
      }
      c.globalAlpha=1;
    }
    const impact=on(22.31,22.69,23.32,23.73);
    if(impact)collision(p,t,w,h,s,x,y,impact,mx,my);
    const root=on(23.42,23.89,24.22,24.72),peek=sm(23.42,24.73,p);
    if(root){
      plate('survivor',w*.5+s*.013*mx,h*.5,L*(1.06+(phone?.05:.18)*peek),root,0,phone?.464:.478+.012*peek,.47);
      c.save();
      for(let i=0;i<140;i++){
        const [a,b,z,q]=stars[i],xx=frac(a-.014*t*z)*w,yy=frac(b+t*(.41+.51*z))*h;
        c.strokeStyle='#c9def7';c.globalAlpha=root*.17*q;c.lineWidth=.44+.67*z;
        c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-1.5*z,yy+q*24);c.stroke()
      }c.restore()
    }
    const ash=on(23.13,23.43,23.72,24.03);
    if(ash){
      fill('#151620',ash*.82);
      c.save();
      for(let i=0;i<548;i++){
        const [a,b,z,q]=stars[i],xx=frac(a+.021*t*z+.053*sin(t*.6+b*6))*w,yy=frac(b+.082*t*z+p*.3)*h;
        point(xx,yy,.42+z**7*3.9,q>.92?'#ff8c4d':'#bac3d0',ash*(.17+.5*q))
      }
      c.restore()
    }
    const trail=on(24.35,24.82,25.26,25.79),step=sm(24.35,25.67,p);
    if(trail){
      plate('tracks',w*.5+.016*s*mx,h*.5,L*(1.42-.27*step),trail,0,phone?.525:.501,.626-.19*step);
      haze(.5*w,.18*h,s*.57,'#ffbe82',.16*step*trail);
    }
    const dawn=on(25.37,25.82,26.27,26.77),rise=sm(25.47,26.77,p);
    if(dawn>0){
      if(phone){
        plate('observer',.5*w,.5*h,L*(.91-.10*rise),dawn,0,.59,.807-.05*rise);
        const dusk=c.createLinearGradient(0,h*.50,0,h*.648);
        dusk.addColorStop(0,'#03050800');dusk.addColorStop(1,'#030508');
        fill(dusk,dawn)
      }else plate('observer',.5*w,.5*h,L*(1.24-.2*rise),dawn,0,.5,.59-.14*rise);
      drift(dawn*.65,rise*.05,430,w*.5,h*.07,h*.42)
    }
    const arc=on(26.31,26.79,27.29,27.76);
    if(arc)lens(p,t,w,h,s,x,y,mx,my,view,arc,low)
 }
};
