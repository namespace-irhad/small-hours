import * as T from "three";
import { FIRE } from "../layout.js";
import { air } from "./air.js";
import { contact } from "./contact.js";
import { motion } from "./motion.js";
import { resolve } from "./resolve.js";

// The film step of Vesper, cut down to a dark room. The scene is drawn in open
// light values, then come contact shade, air, the average over time, and at the
// end lens glow, an eye that adapts, night vision, the AgX curve and grain.
const plain = { depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending };
const vertexShader = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";

function meter(renderer, camera, depth) {
  const target = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  let now = target(), before = target(), then = null;
  const u = { depth: { value: depth }, clip: { value: new T.Vector2() }, frame: { value: null }, before: { value: null }, dt: { value: 0 } }, metered = { value: null };
  const scene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    ...plain, uniforms: u, vertexShader,
    fragmentShader: `uniform sampler2D frame,before,depth; uniform float dt; uniform vec2 clip;
    void main(){
      float sum=0.,total=0.;
      for(int y=0;y<6;y++) for(int x=0;x<8;x++){
        vec2 p=(vec2(x,y)+.5)/vec2(8.,6.);
        float w=exp(-3.*dot(p-.5,p-.5));
        sum+=w*log2(clamp(dot(textureLod(frame,p,6.5).rgb,vec3(.2126,.7152,.0722)),.002,2.)); total+=w;
      }
      // The dark stays dark. Only a part of the difference is made good.
      float stops=clamp(.42*(-4.6-sum/total),-1.2,.9), held=texelFetch(before,ivec2(0),0).r;
      // How near the thing is that he looks at. Something close counts for more.
      float dioptres=0.; total=0.;
      for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){
        float w=exp(-.35*float(x*x+y*y)), z=clip.x*clip.y/mix(clip.y,clip.x,textureLod(depth,vec2(.5,.47)+vec2(x,y)*vec2(.03,.045),0.).r);
        dioptres+=w/z; total+=w;
      }
      float focus=dioptres/total, sharp=texelFetch(before,ivec2(0),0).g;
      gl_FragColor=vec4(dt<0.?stops:mix(held,stops,1.-exp(-dt*(stops<held?1.4:.45))),dt<0.?focus:mix(sharp,focus,1.-exp(-dt*5.)),0.,1.);
    }`,
  })));
  return { metered, update(t, frame) {
    u.frame.value = frame;
    u.clip.value.set(camera.near, camera.far);
    u.dt.value = then === null ? -1 : Math.max(0, t - then);
    then = t;
    u.before.value = before.texture;
    renderer.setRenderTarget(now);
    renderer.render(scene, flat);
    metered.value = now.texture;
    [now, before] = [before, now];
  } };
}

export function film(renderer, scene, camera, fire) {
  const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(1, 1) });
  const depth = target.depthTexture, size = new T.Vector2();
  const toward = new T.Vector3(FIRE.x, FIRE.y + 0.1, FIRE.z), touching = contact(renderer, camera, depth, true, toward);
  const moving = motion(renderer, camera, scene, depth), haze = air(renderer, camera, depth, fire);
  const whole = resolve(renderer, camera, target.texture, depth, touching, moving.texture, haze.texture);
  const eye = meter(renderer, camera, depth);
  const uniforms = { depth: { value: depth }, clip: { value: new T.Vector2() }, frame: { value: null }, metered: eye.metered, size: { value: size }, clock: { value: 0 }, exposure: { value: 1.9 }, dark: { value: 0 }, fear: { value: 0 }, soft: { value: 0 }, glass: { value: 0 }, breath: { value: 0 }, breathAt: { value: 0 }, white: { value: 0 }, ray: { value: new T.Matrix4() }, lampWay: { value: new T.Vector3(1, 0, 0) }, lampTone: { value: new T.Vector3() } };
  const screen = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    ...plain, toneMapped: true, uniforms, vertexShader,
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D frame, metered, depth;
 uniform vec2 size, clip;
 uniform float clock, exposure, dark, fear, soft, glass, breath, breathAt, white; uniform mat4 ray; uniform vec3 lampWay, lampTone;
 float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
 float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 o=vec2(0.,1.);
  return mix(mix(mix(h3(i),h3(i+o.yxx),f.x),mix(h3(i+o.xyx),h3(i+o.yyx),f.x),f.y),mix(mix(h3(i+o.xxy),h3(i+o.yxy),f.x),mix(h3(i+o.xyy),h3(i+o.yyy),f.x),f.y),f.z); }
 // Where a line of sight meets the wall of the jar: radius .1, his eye .135 above the wood, the dome from .23 on.
 vec4 wall(vec2 at){
  vec4 e=ray*vec4(at*2.-1.,1.,1.); vec3 d=normalize(e.xyz/e.w);
  float t=.1/max(.02,length(d.xz)), y=.135+d.y*t;
  if(y>.23){ float b=dot(d,vec3(0.,-.095,0.)); t=-b+sqrt(max(0.,b*b-(.095*.095-.1*.1))); }
  if(y<0.) t=.135/max(.02,-d.y);
  return vec4(vec3(0.,.135,0.)+d*t,t);
 }
 float relief(vec3 q){ // drawn up while hot: long upright waves, a few rings round it, small dents
  float a=atan(q.z,q.x);
  return .55*n3(vec3(cos(a)*3.1,q.y*9.,sin(a)*3.1)+3.)+.3*n3(vec3(cos(a)*7.,q.y*26.,sin(a)*7.)+9.)+.18*sin(q.y*150.+3.*n3(q*30.))*smoothstep(.17,.23,q.y)+.12*n3(q*95.);
 }
 float bubble(vec3 q){ vec3 g=q*vec3(120.,62.,120.), i=floor(g); float s=h3(i+4.); vec3 o=fract(g)-.3-.4*vec3(h3(i+1.),h3(i+2.),h3(i+3.)); o.y*=.5; return step(.93,s)*smoothstep(.2+.1*s,.05,length(o)); }
 const vec3 weights=vec3(.2126,.7152,.0722);
 vec3 curve(vec2 uv,int mip){
  float lod=float(mip);
  vec2 size=vec2(textureSize(frame,mip)), p=uv*size-.5, f=fract(p);
  p-=f;
  vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3;
  vec2 g=w0+w1, a=(p-.5+w1/g)/size, b=(p+1.5+w3/(1.-g))/size;
  return mix(mix(textureLod(frame,b,lod).rgb,textureLod(frame,vec2(a.x,b.y),lod).rgb,g.x),
    mix(textureLod(frame,vec2(b.x,a.y),lod).rgb,textureLod(frame,a,lod).rgb,g.x),g.y);
 }
 vec3 wide(vec2 uv,float lod){ int mip=int(lod); return mix(curve(uv,mip),curve(uv,mip+1),fract(lod)); }
 // AgX, https://github.com/sobotka/AgX, with Vesper's look.
 vec3 filmCurve(vec3 c){
  const mat3 inset=mat3(.856627153,.137318973,.111898213,.095121241,.761241991,.076799419,.048251606,.101439036,.811302368);
  const mat3 outset=mat3(1.127100582,-.141329763,-.141329763,-.110606643,1.157823702,-.110606643,-.016493939,-.016493939,1.251936407);
  c=inset*(LINEAR_SRGB_TO_LINEAR_REC2020*(c*2.87));
  c=agxDefaultContrastApprox(clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.));
  c=pow(max(c,0.),vec3(1.7));
  float l=dot(c,weights);
  c=outset*max(vec3(0.),l+(c-l)*.96);
  return clamp(LINEAR_REC2020_TO_LINEAR_SRGB*pow(max(c,0.),vec3(2.2)),0.,1.);
 }
 // Only what he looks at is sharp. x: how far away, y: how wide a point gets, in heights of the picture.
 vec2 spread(vec2 at,float focus){
  float z=clip.x*clip.y/mix(clip.y,clip.x,textureLod(depth,at,0.).r);
  return vec2(z,min(.0011*(1./z>focus?.3:1.)*max(0.,abs(1./z-focus)-.6-.35*focus)/1.35,.013));
 }
 vec3 lens(vec2 v){
  float focus=texelFetch(metered,ivec2(0),0).g, most=.013;
  vec2 here=spread(v,focus);
  vec3 sum=textureLod(frame,v,0.).rgb; float total=1.;
  for(int i=1;i<36;i++){
   float r=sqrt(float(i)/36.)*most, a=float(i)*2.39996;
   vec2 at=v+vec2(cos(a)*size.y/size.x,sin(a))*r, there=spread(at,focus);
   // What lies behind does not flow over an edge that is sharp.
   float wide=there.x>here.x*1.02?min(there.y,here.y):there.y;
   float w=smoothstep(r-.0012,r+.0012,wide)*step(.0008,wide);
   if(w>0.){ sum+=textureLod(frame,at,1.6).rgb*w; total+=w; }
  }
  return sum/total;
 }
 void main(){
  float edge=dot(v-.5,v-.5);
  vec3 c, shine=vec3(0.); float fog=0.;
  if(glass>.001){
   vec4 q=wall(v), qx=wall(v+vec2(.0012,0.)), qy=wall(v+vec2(0.,.0012)); float on=step(.002,q.y);
   float r=relief(q.xyz); vec2 slope=vec2(relief(qx.xyz)-r,relief(qy.xyz)-r)/.0012;
   float rim=smoothstep(.03,.0,q.y), dome=smoothstep(.2,.26,q.y), drop=bubble(q.xyz);
   vec2 bend=slope*(.0016+.003*dome+.004*rim)+drop*.02*vec2(.7,.5); bend=clamp(bend,-.06,.06)*glass*on;
   c=lens(clamp(v+bend,.002,.998));
   c.r=mix(c.r,textureLod(frame,clamp(v+bend*1.05,.002,.998),0.).r,.4); c.b=mix(c.b,textureLod(frame,clamp(v+bend*.95,.002,.998),0.).b,.4);
   vec3 way=normalize(q.xyz-vec3(0.,.135,0.));
   // Old green glass, thick at its foot. Dust and the prints of big fingers on its outside, and what his breath leaves.
   c*=mix(vec3(1.),mix(vec3(.86,.95,.88),vec3(.5,.74,.6),max(rim,.6*dome)),glass*on);
   float dirt=n3(q.xyz*38.)*n3(q.xyz*140.+3.), scratch=smoothstep(.985,1.,1.-abs(n3(q.xyz*vec3(60.,14.,60.)+5.)-.5)*3.)*n3(q.xyz*21.);
   vec2 pc=vec2(atan(q.z,q.x)-.42,q.y-.165)/vec2(.16,.024); float pr=length(pc), print=smoothstep(1.,.7,pr)*(.5+.5*sin(26.*length(pc*vec2(1.,1.25)+.35*vec2(n3(q.xyz*50.),n3(q.xyz*50.+7.)))))*(.4+.6*n3(q.xyz*160.));
   float glint=pow(max(0.,dot(normalize(way+.05*vec3(slope.x,slope.y,-slope.x)),lampWay)),26.)+.12*pow(max(0.,dot(way,lampWay)),4.);
   // Upright streaks beside the lamp, as every glass that was drawn up has them.
   float side=atan(q.z,q.x)-atan(lampWay.z,lampWay.x)+.5*slope.x*.02; side=atan(sin(side),cos(side));
   float streak=exp(-pow((abs(side)-.34)/.016,2.))*(.35+.65*n3(vec3(q.y*26.,2.,side*3.)))+.5*exp(-pow((side-1.05)/.03,2.))*n3(vec3(q.y*19.,7.,1.))+.4*exp(-pow((side+1.4)/.022,2.))*n3(vec3(q.y*31.,3.,5.));
   shine=lampTone*(glint*(.12+2.6*dirt+2.*scratch+1.6*print)+.05*(dirt+print)+.16*drop+.1*rim*(1.+2.*n3(q.xyz*70.))+.34*streak*smoothstep(.0,.04,q.y)*smoothstep(.27,.2,q.y));
   // The brightest flame once more, small and thin, on the wall across.
   shine+=lampTone*1.6*pow(max(0.,dot(normalize(way+.03*vec3(slope.x,slope.y,slope.x)),normalize(vec3(-lampWay.x,lampWay.y,-lampWay.z)))),900.);
   float round_=atan(q.z,q.x)-breathAt; round_=atan(sin(round_),cos(round_));
   fog=breath*smoothstep(1.15,.25,length(vec2(q.y-.128,.1*round_)/vec2(.042,.05))+.35*(n3(q.xyz*55.)-.5))*on*glass;
   shine*=glass*on;
  } else c=lens(v);
  if(fog>.003) c=mix(c,wide(v,4.2)*.85+lampTone*.004,min(.92,fog));
  c+=shine;
  // Out of focus toward the edge while he is afraid, all of it at the end.
  float blur=soft+fear*smoothstep(.12,.5,edge)*.7;
  if(blur>.01) c=mix(c,wide(v,1.+2.6*blur),min(1.,blur*1.6));
  else {
   vec2 px=1./vec2(textureSize(frame,0));
   vec3 near=.25*(textureLod(frame,v+vec2(px.x,0.),0.).rgb+textureLod(frame,v-vec2(px.x,0.),0.).rgb+textureLod(frame,v+vec2(0.,px.y),0.).rgb+textureLod(frame,v-vec2(0.,px.y),0.).rgb);
   vec3 mid=textureLod(frame,v,0.).rgb;
   c+=clamp(.3*(mid-near),-.06*c,.06*c);
  }
  float gain=exposure*exp2(texelFetch(metered,ivec2(0),0).r);
  vec3 tight=textureLod(frame,v,2.).rgb, broad=wide(v,4.4), veil=wide(v,6.35);
  vec3 glow=clamp(.35*tight+.38*broad+.27*veil-.25/gain,0.,6./gain);
  c+=.035*veil+glow*vec3(.13,.095,.065);
  c*=gain;
  float y=dot(c,weights);
  // The rods see no hue. Fire keeps its own.
  float warm=smoothstep(.15,.6,1.-c.b/max(1e-5,c.r));
  float cones=clamp((log2(max(y,1e-6))+7.5)/5.,0.,1.);
  cones=max(cones*cones*(3.-2.*cones),.55*warm);
  c=mix(mix(vec3(dot(c,vec3(.13,.62,.25)))*vec3(.84,1.,1.42),c,.45),c,cones);
  // An eye used to firelight takes part of its orange for white.
  c*=vec3(.90,1.01,1.25);
  c+=vec3(.0014,.0015,.0017);
  c*=1.06-(.75+.5*fear)*edge;
  c*=(1.-dark)*(1.-dark);
  // Stepping out into the full light: the eye has nothing left to shut out.
  if(white>0.) c=c*(1.+14.*white*white)+vec3(1.02,1.,.95)*white*white*white*5.;
  c=filmCurve(c);
  c=mix(c,smoothstep(vec3(0.),vec3(1.),c),.12);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  vec2 p=floor(v*size)+floor(clock*24.)*vec2(17.,11.);
  float g=fract(52.982*fract(dot(p,vec2(.06711,.00584)))), h=fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);
  gl_FragColor.rgb+=(.5*(g+h)-.5)*.022*(1.-dark);
 }`,
  })));
  let turn = 0;
  const lookAhead = { renderer };
  return {
    uniforms, toward, haze: haze.uniforms, lamps: haze.lamps, target, scale: 1, ...lookAhead,
    forget: () => whole.forget(),
    async prepare() {
      renderer.setRenderTarget(target);
      const done = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await done;
    },
    render(t) {
      renderer.getDrawingBufferSize(size);
      const width = Math.round(size.x * this.scale), height = Math.round(size.y * this.scale);
      target.setSize(width, height);
      uniforms.clock.value = t;
      uniforms.clip.value.set(camera.near, camera.far);
      turn = (turn + 1) % 64;
      whole.aside(width, height, (now, was) => {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        moving.update(width, height, now, was);
        touching.update(width, height);
        haze.update(width, height, t, turn);
      });
      uniforms.frame.value = whole.update(width, height);
      eye.update(t, uniforms.frame.value);
      renderer.setRenderTarget(null);
      renderer.render(screen, flat);
    },
  };
}
