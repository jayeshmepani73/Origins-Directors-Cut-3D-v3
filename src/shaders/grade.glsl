uniform sampler2D frame;
uniform vec2 pixel;
uniform float time, cheap;
varying vec2 uv0;
vec3 bright(vec2 u){vec3 c=texture2D(frame,u).rgb;return max(c-.69,vec3(0.));}
void main(){
 vec2 v=uv0-.5;
 vec3 c=texture2D(frame,uv0).rgb;
 if(cheap<.5){
  vec2 shift=v*pixel*dot(v,v)*2.;
  c.r=texture2D(frame,uv0+shift).r;c.b=texture2D(frame,uv0-shift).b;
  vec3 flare=vec3(0.);
  for(int i=1;i<=5;i++){
    float k=float(i);
    vec2 x=vec2(pixel.x*k*k,0),y=vec2(0,pixel.y*k);
    flare+=(bright(uv0+x)+bright(uv0-x)+bright(uv0+y)+bright(uv0-y))*.035;
  }
  c+=flare*vec3(.78,.95,1.);
 }
 c*=1.-.89*dot(v,v);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))+.031*floor(time*24.)))-.5;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb+=grain*.016;
}
