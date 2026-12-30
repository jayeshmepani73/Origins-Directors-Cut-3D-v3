// Optics shared by the WebGL and depth-buffer paths. Noise is generated once
// in material space. Perspective layers travel independently of the subject.
window.makeMedium=function(c){
  const {min,max,floor,cos,sin,exp,abs,PI}=Math;
  const smooth=(a,b,v)=>{let k=max(0,min(1,(v-a)/(b-a)));return k*k*(3-2*k)};
  const tile=512,cache=new Map();
  let field;
  function bake(){
    if(field)return;
    let seed=13821;
    const grid=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)-.5);
    function noise(x,y){
      const i=floor(x),j=floor(y),a=i&255,b=i+1&255,d=(j&255)<<8,e=(j+1&255)<<8;
      let u=x-i,v=y-j;u*=u*(3-2*u);v*=v*(3-2*v);
      return (grid[a+d]*(1-u)+grid[b+d]*u)*(1-v)+(grid[a+e]*(1-u)+grid[b+e]*u)*v
    }
    field=new Float32Array(tile*tile*3);
    for(let j=0,k=0;j<tile;j++)for(let i=0;i<tile;i++,k+=3){
      const a=i/tile-.5,b=j/tile-.5;
      let x=5*a,y=5*b;
      const w=noise(x*1.41,y*1.41),warp=noise(y*1.87,w+x*.72);
      x+=warp*.84;y+=w*.93;
      let amp=.94,f=0,filament=0;
      for(let l=0;l<7;l++){
        const z=noise(x,y);f+=amp*z;
        filament+=amp*(.48-abs(z));
        const p=x*1.69-y*1.15;y=x*1.15+y*1.69+3.23;x=p+7.45;amp*=.584
      }
      const r=Math.hypot(a,b);
      field[k]=.5+f;
      field[k+1]=filament;
      field[k+2]=r+.13*f+.048*w
    }
  }
  (window.requestIdleCallback||window.setTimeout)(bake);
  function surface(kind){
    if(cache.has(kind))return cache.get(kind);
    bake();
    const a=document.createElement('canvas');a.width=a.height=tile;
    const g=a.getContext('2d'),pic=g.createImageData(tile,tile),d=pic.data;
    for(let j=0,k=0,h=0;j<tile;j++)for(let i=0;i<tile;i++,k+=3,h+=4){
      const x=i/tile-.5,y=j/tile-.5,f=field[k],z=field[k+1],r=field[k+2];
      let L=max(0,f*.73+z*.78-.6),edge=exp(-abs(r-.235)*25);
      let v=L*L*.83+.08*L;
      if(kind===0){ // photospheric convection
        v*=.41+edge*2.9;
        d[h]=v*245+edge*58;d[h+1]=v*94+v*v*22+edge*13;d[h+2]=v*22+v*v*24;
      }else if(kind===1){ // cold molecular cloud
        v*=.28+1.8*exp(-abs(y+.14*sin(x*5)+.23*f-.095)*8);
        d[h]=v*92;d[h+1]=v*154;d[h+2]=v*226;
      }else if(kind===2){ // light folded by a moving surface
        v=.19*L+exp(-abs(.59-f)*41)*(.32+.69*z);
        d[h]=v*109;d[h+1]=v*223;d[h+2]=v*211;
      }else if(kind===3){ // translucent tissue folds
        const line=abs(sin(r*47+1.2*z));
        v=.17*f+.27*z+.33*exp(-10*line)+.55*edge+.094*cos(r*163);
        d[h]=v*165;d[h+1]=v*v*44;d[h+2]=v*41;
      }else{ // mineral veil
        v*=.32+1.4*exp(-abs(y+.26*f)*7);
        d[h]=v*180;d[h+1]=v*113;d[h+2]=v*58;
      }
      d[h+3]=255*smooth(.5,.34,max(abs(x),abs(y)))
    }
    g.putImageData(pic,0,0);cache.set(kind,a);return a
  }
  function paint(id,u,t,w,h,mx,my,v,low){
    const mobile=w/h<.92,m=min(w,h),inspect=v.focus;
    const q=id+u,px=(mobile?.5:.65)*(1-inspect)+.5*inspect,py=(mobile?.32:.43)*(1-inspect)+.48*inspect;
    const dx=mx*.03+sin(v.yaw)*.23,dy=my*.023+sin(v.pitch)*.17;
    const warm=id<=3||id===26,stellar=id>=5&&id<=8,rock=id>=9&&id<=12,water=id>=13&&id<=19;
    const fade=1-.54*inspect;
    c.save();c.fillStyle='#02040a';c.fillRect(0,0,w,h);
    c.translate(px*w,py*h);c.scale(m,m);c.globalCompositeOperation='screen';
    function wash(x,y,r,color,strength,aspect=1,angle=0){
      c.save();c.translate(x,y);c.rotate(angle);c.scale(1,aspect);
      const g=c.createRadialGradient(0,0,0,0,0,r);
      g.addColorStop(0,color);g.addColorStop(.28,color+'8a');g.addColorStop(.66,color+'25');g.addColorStop(1,color+'00');
      c.globalAlpha=min(1,strength*fade);c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
    }
    function cloud(kind,x,y,width,height,angle,strength,depth){
      if(strength<.002)return;
      c.save();c.translate(x+dx*depth,y+dy*depth);c.rotate(angle);
      c.globalAlpha=min(1,strength*fade);
      c.drawImage(surface(kind),-width/2,-height/2,width,height);c.restore()
    }
    if(warm){
      const k=id===26?1-u:smooth(1,3.93,q),back=id===26?1-u:q-1;
      wash(.11,-.18,1.27,'#ed8c48',.62*(1-k),.82);
      wash(-.14,-.06,1.14,'#419ed2',.34+.42*k);
      cloud(4,-.32+.09*back,-.13,2.65,1.31,.23-.08*back,.94-.67*k,.56);
      cloud(1,.18,.05,2.6,2.34,-.31+.06*back,.23+.59*k,1.2);
      cloud(4,-.17+.055*back,.24,2.5,.54,-.18-.05*back,.58-.32*k,1.8);
      wash(.26,-.15,.52,'#ffd8a2',.42,.12,-.14);
      if(id===3)wash(0,0,.72,'#ffc36e',smooth(.55,.99,u)*.87);
    }else if(stellar){
      const phase=id===8?3+u:q-5,shrink=id===8?1.6*u:0;
      wash(.07,-.05,1.31,'#e33808',.88);
      cloud(0,0,0,2.43+shrink,2.26+shrink,.38*phase+.009*t,.98,.52);
      cloud(0,-.15,.01,1.73+shrink,1.53+shrink,-.28*phase-.011*t,.74,1.25);
      wash(.12,-.16,.64,'#ff9e23',.88);
      if(!low)cloud(4,-.28,-.22,2.46,1.05,-.46+.15*phase,.58,1.62);
      if(id===8)cloud(1,0,0,2.54,1.72,-.67,.79*u,.96)
    }else if(rock){
      const fire=id===11;
      cloud(1,-.2+u*.3,-.03,3,2.3,.11-.26*u,fire?.53:.99,.6);
      cloud(4,-.39+.27*u,-.16,2.74,fire?.88:1.66,-.41+.21*u,fire?1:.67,1.68);
      wash(.24,-.17,1.3,fire?'#ff8527':'#447cc9',.6);
      wash(.31,-.25,.68,fire?'#ffd772':'#92ceff',.78,.09,-.26);
      if(id===12)wash(.12,-.39,.75,'#68baff',.8,.55)
    }else if(water){
      const k=smooth(15.6,17.76,q)*(1-smooth(18.45,19.9,q));
      wash(.11,-.38,1.37,'#19a697',.88-.36*k);
      wash(-.23,.26,1.24,'#09647e',.75);
      cloud(2,.14+.03*sin(q*1.5),-.38+.036*cos(t*.48),2.7,.49,.07*sin(q),.88-.32*k,.87);
      cloud(2,-.13+.11*sin(q),.39,2.48,1.52,-.5+.08*q,.29,1.31);
      if(k>0)cloud(4,0,.37,2.9,1.6,-.16,.97*k,.78);
      wash(.27,-.37,.84,'#c6ffe1',.7,.36,-.66);
      if(id===14||id===15)wash(-.19,.17,1.04,'#7fba34',.73)
    }else{
      const phase=q-20;
      wash(.14,-.17,1.32,'#af3119',.77);
      cloud(3,.12,0,2.74,2.4,.22*phase+.008*t,.85,.53);
      cloud(3,-.17,.08,1.87,1.65,-.37*phase-.014*t,.62,1.4);
      wash(.18,-.32,.75,'#ff8756',.51,.52,-.58);
      if(id>=23)cloud(4,.05,.17,2.04,1.52,.37*phase,.62,1.75)
    }
    c.restore()
  }
  return paint
};
