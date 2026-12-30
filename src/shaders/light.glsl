uniform float filmTime;
varying vec3 oceanPosition;
vec2 cell(vec2 p){
 vec2 a=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));
 return .5+.35*sin(6.283*fract(sin(a)*43758.5453)+filmTime*.84);
}
float caustic(vec2 p){
 vec2 id=floor(p),f=fract(p);float a=4.,b=4.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   vec2 k=vec2(float(i),float(j)),q=k+cell(id+k)-f;
   float r=dot(q,q);
   b=min(b,max(a,r));a=min(a,r);
 }
 return 1.-smoothstep(.008,.18,b-a);
}
