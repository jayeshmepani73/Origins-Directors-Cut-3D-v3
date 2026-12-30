varying vec3 surface;
uniform float filmTime;
void main(){
 vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
 vec3 d=normalize(surface-cameraPosition);
 vec3 sun=normalize(vec3(.42,.82,-.56));
 float shine=pow(max(0.,dot(refract(d,-abs(n.y)*vec3(0,1,0)+vec3(n.x,0,n.z),.75),sun)),23.);
 vec3 water=mix(vec3(.008,.079,.098),vec3(.07,.42,.42),smoothstep(.07,.86,d.y));
 gl_FragColor=vec4(water+vec3(.99,.95,.79)*shine*2.,smoothstep(.23,.69,d.y));
}
