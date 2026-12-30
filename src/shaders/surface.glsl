varying vec3 surface;
uniform float filmTime;
void main(){
 vec2 p=position.xy;
 float h=.083*sin(p.x*2.3+filmTime*.86)+.039*cos(4.8*p.y+filmTime*1.2)+.028*sin(7.2*p.x-5.1*p.y+filmTime*1.68);
 vec3 w=vec3(p.x+.07*cos(p.x*2.3+filmTime*.86),p.y,h);
 surface=(modelMatrix*vec4(w,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
}
