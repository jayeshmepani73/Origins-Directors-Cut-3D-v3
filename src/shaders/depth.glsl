varying vec3 ray;
uniform float clock, sea, heat, membrane;
float fused(vec3 p,float t){
 // Smooth union of two refracting membrane drops in the far focal plane.
 float a=length(p-vec3(.51+.18*sin(t),.1,0.))-.44;
 float b=length(p-vec3(.16-.14*sin(t),.23*cos(t),0.))-.36;
 float h=max(.19-abs(a-b),0.);
 return min(a,b)-h*h/.76;
}
float hash21(vec2 v){
 vec3 p=fract(v.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise2(vec2 v){
 vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
}
float billow(vec2 x){
 mat2 m=mat2(1.63,1.21,-1.21,1.63);
 float s=0.,w=.5;
 for(int k=0;k<5;k++){s+=w*noise2(x);x=m*x+2.77;w*=.5;}
 return s;
}
void main(){
 vec3 d=normalize(ray);
 vec3 l=normalize(vec3(.48,.93,-.65));
 float altitude=smoothstep(-.56,.9,d.y);
 vec2 p=d.xy+vec2(.39*d.z,-.16*d.z);
 float t=clock*.068;
 float n=billow(p*3.2+vec2(.17*t,t*.27));
 float glow=pow(max(0.,dot(l,d)),4.);
 vec3 color;
 if(sea>.5){
    // Integrate a low-density scattering volume under the moving surface.
    float beam=0.;
    for(int i=0;i<9;i++){
      float s=1.+float(i)*.67;
      vec3 v=cameraPosition+s*d;
      vec2 q=v.xz-l.xz/l.y*v.y;
      float f=noise2(q*vec2(1.65,.84)+vec2(t,t*.44));
      beam+=smoothstep(.47,.94,f)*exp(-s*.14);
    }
    color=mix(vec3(.001,.009,.014),vec3(.018,.22,.23),altitude)*(.48+n);
    color+=vec3(.15,.61,.59)*(.062*beam+glow*.8)*(.2+altitude);
 }else{
    if(membrane>.5){
       vec3 q=vec3(p*1.68,1.7);float mind=10.;
       for(int j=0;j<13;j++){
         float dst=fused(q,t*4.);
         mind=min(mind,dst);
         if(dst<.003||q.z< -1.)break;
         q.z-=max(dst,.003);
       }
       float rim=exp(-abs(mind)*26.);
       n+=.28*rim*(.54+.46*cos(q.y*15.+t));
    }
    float plasma=pow(max(.01,n),3.)*.55;
    vec3 cool=vec3(.014,.115,.161),warm=vec3(.33,.075,.018);
    color=vec3(.001,.002,.005)+mix(cool,warm,heat)*(.07+.64*glow+plasma*2.1);
    color+=vec3(.016,.021,.022)*pow(n,2.);
 }
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
