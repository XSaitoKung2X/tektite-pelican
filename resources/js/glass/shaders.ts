/*
 * The optics follow HyperGlass from rustyfiles (MIT); the code is our own.
 * Everything is computed in CSS pixels.
 */

export const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const DITHER = `float dither(){return fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))-.5;}`;

/** The light behind the glass. Motif 0: shells of a nova, 1: folded sheets, 2: only the glow. */
export const SCENE = `#version 300 es
precision highp float;
uniform vec2 star;uniform vec3 acc;uniform float dpr,size,grow,glow;uniform int motif;out vec4 o;
${DITHER}
float wobble(float a,float i){return 1.+min(1.,.3+i*.14)*(.05*sin(2.*a+i*1.7)+.03*sin(3.*a-i*2.3)+.011*sin(6.*a+i*4.1));}
void plate(inout vec3 c,float d,float lit,float far,float depth){
  if(d<0.)c*=1.-.5*exp(d/26.);
  else c=vec3(.011,.011,.014)+vec3(.15,.153,.165)*exp(-d/depth)*(.12+.88*lit)*far;
  c+=(exp(-d*d/.7)*(.07+.95*lit*far)+exp(-abs(d)/5.)*.05*lit*far)*mix(vec3(1.),acc,.35);
}
void main(){
  vec2 p=gl_FragCoord.xy/dpr-star,q=mat2(.94,.34,-.34,.94)*p*vec2(1.,1.12);
  float r=length(q),a=atan(q.y,q.x);
  vec3 c=vec3(.012,.012,.015);
  if(motif==0)for(int n=9;n>=0;n--){
    float i=float(n),R=size*(.1+.115*i+.011*i*i)*wobble(a,i)*mix(.25+.05*i,1.,grow);
    plate(c,R-r,pow(.5+.5*cos(a-i*2.1-.5),2.5),exp(-R/size*.75),34.+13.*i);
  }
  if(motif==1)for(int n=0;n<8;n++){
    float i=float(n),x=p.x/size;
    float y=size*(-.62+.21*i+.13*sin(x*2.1+i*1.3+(1.-grow)*2.)+.05*sin(x*4.3-i*2.1)+x*.12);
    plate(c,p.y-y,pow(.5+.5*cos(x*1.9-i*1.4+.4),2.5),exp(-abs(x)*.5),60.+9.*i);
  }
  c+=glow*acc*(.42*exp(-r/(size*.17))+.17*exp(-r/(size*.45)))*mix(.5,1.,grow);
  if(motif!=2)c+=glow*mix(acc,vec3(1.),.7)*(1.1*exp(-r*r/90.)+.5*exp(-r/16.));
  o=vec4(c+dither()/160.,1);
}`;

export const BLUR = `#version 300 es
precision highp float;uniform sampler2D source;uniform vec2 size,dir;uniform float sigma,lod;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/size;vec3 c=vec3(0);float w=0.;
for(int i=-12;i<=12;i++){float f=float(i),g=exp(-f*f/(2.*sigma*sigma));c+=textureLod(source,uv+dir*f/size,lod).rgb*g;w+=g;}
o=vec4(c/w,1);}`;

export const COPY = `#version 300 es
precision highp float;uniform sampler2D sharp;uniform vec2 res,scene,shift;uniform float dpr;out vec4 o;
void main(){vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;o=vec4(texture(sharp,(p+shift)/scene).rgb,1);}`;

/**
 * One pane, premultiplied. `part` 0 draws the shadow it casts, 1 the pane itself: refraction by Snell's
 * law at the curved rim, blur across the face, light along the edge.
 */
export const PANE = `#version 300 es
precision highp float;
uniform sampler2D sharp,soft,deep;uniform vec2 res,scene,shift;uniform float dpr,frost,bend,tint,radius;
uniform vec4 box;uniform int part;out vec4 o;
${DITHER}
float sd(vec2 p,vec2 h,float r,out vec2 n){vec2 q=abs(p)-h+r,s=vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);
  n=q.x>0.&&q.y>0.?s*normalize(q):q.x>q.y?vec2(s.x,0):vec2(0,s.y);return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
vec2 uv(vec2 p){return (p+shift)/scene;}
vec3 back(vec2 p,float f){vec3 b=textureLod(soft,uv(p),0.).rgb;
  return f<.5?mix(textureLod(sharp,uv(p),0.).rgb,b,f*2.):mix(b,textureLod(deep,uv(p),0.).rgb,f*2.-1.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  vec2 h=box.zw*.5,q=p-box.xy-h,nT,nB;float r=min(radius,min(h.x,h.y));
  if(part==0){float s=-sd(q-vec2(0,6),h,r,nB);o=vec4(0,0,0,.42*exp(min(s,0.)/16.));return;}
  float D=-sd(q,h,r,nT);if(D<-.6)discard;
  float B=clamp(min(h.x,h.y)*.68,5.,40.);
  sd(q,h,min(max(r,B),min(h.x,h.y)),nB);
  float t=clamp(D/B,.004,1.),T=B*bend*2.6,k=1.-t;
  float slope=k*k*k*pow(1.-k*k*k*k,-.75)*T/B,a=atan(slope),move=T*tan(a-asin(sin(a)/1.5));
  vec3 g=back(p-nB*move,frost*mix(.25,1.,smoothstep(0.,1.,t)));
  float l=dot(g,vec3(.2126,.7152,.0722));g=mix(vec3(l),g,1.45);
  g=mix(g*mix(1.,.55,tint),vec3(.068,.069,.078),mix(.08,.74,tint));
  float lit=dot(nT,normalize(vec2(.5,-1.))),e=1.-smoothstep(.3,1.5,D);
  g+=e*(.1+.42*pow(max(lit,0.),1.5)+.2*pow(max(-lit,0.),2.))+exp(-D/7.)*.05*max(lit,0.);
  o=vec4(g+dither()/200.,1)*clamp(D+.5,0.,1.);
}`;
