// An eight-place mould, in reverse. A sheen on the inside of the dent
// looks like the underside of the casting wheel. Even at full pressure
// the upturned ash stays below 9 mm. The plate beneath it still bears him.
import * as T from "three";

const hull = `varying vec2 onDie;
  varying vec3 iron;
  uniform float wake,force,t;
  void main() {
    onDie = position.xz;
    float d = length(onDie), a = atan(onDie.y,onDie.x+.000001);
    float rib = cos(a*8.-.504*t);
    float edge = 1.-smoothstep(.0,.211,abs(d-.791+.018*rib));
    float roll = 1.-smoothstep(.0,.146,abs(d-.51));
    float h = .0082*edge*(.79+.19*rib)+.0027*roll;
    vec3 p = position;
    p.y = .00115 + wake*h*(.73+.27*force);
    iron = (modelMatrix * vec4(p,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(iron,1.);
  }`;

const well = `varying vec2 onDie;
  varying vec3 iron;
  uniform sampler2D site,pits;
  uniform vec2 span;
  uniform float wake,force,t;
  float bevel(float x,float halfWidth) {
    float aa = max(.005,.54*fwidth(x));
    return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
  }
  void main() {
    float dark = texture2D(site,.5+.5*iron.xz/span).r;
    float inside = smoothstep(.497,.618,dark);
    vec4 scale = texture2D(pits,iron.xz*3.86);
    vec2 p = onDie;
    float d = length(p);
    float a = atan(p.y,p.x+.000001);
    float phase = a-.063*t;
    float arms = cos(8.*phase);
    float chatter = .51*scale.g+.49*scale.b-.5;
    float r = d - .024*arms+.047*chatter;
    vec3 eye = normalize(cameraPosition-iron);
    // The deeper we look, the less of the far side of the wheel can
    // be seen through its opening. A black centre catches no reflection.
    vec2 under = p - eye.xz*.134/max(.265,eye.y);
    float angle = atan(under.y,under.x+.000001) - .063*t + .68*force;
    float theta = (fract(angle*1.27323954+.5)-.5)*.78539816;
    float rosette = length(under);
    vec2 underSun = rosette*vec2(cos(theta),sin(theta))-vec2(.368-.115*force,0.);
    float rim = bevel(length(underSun)-.074,.016);
    float track = bevel(rosette-.371+.115*force,.008);
    float throat = .55-.133*force;
    float hole = 1.-smoothstep(throat-.032,throat+.02,r);
    float flank = bevel(r-.594,.11);
    float gear = smoothstep(.09,.24,arms)*bevel(r-.661,.11);
    float tooth = smoothstep(.43,.59,cos(phase*24.))*bevel(r-.819,.09);
    float temper = max(0.,dot(normalize(vec2(.46,-.84)),p/max(.075,d)));
    float steel = .33 + .57*temper + .11*scale.r;
    float shine = .4+.51*pow(.5+.5*cos(a+eye.x*2.07+eye.z*2.93),7.);
    float ring = bevel(r-.784,.018)+.45*bevel(d-.913,.013);
    float seam = bevel(r-throat,.029);
    vec3 heat = vec3(2.54,.491,.028);
    vec3 bright = vec3(2.96,1.25,.283);
    vec3 clay = vec3(.043,.059,.084)*steel*(1.+2.3*scale.g);
    vec3 cut = mix(clay,vec3(.155,.093,.052)*shine*steel,flank);
    cut *= 1.-.63*gear-.31*tooth;
    cut += heat*(ring*(.47+.84*tooth)+seam*(.59+.33*shine)) * (.27+.61*scale.r+force);
    cut += bright*(.35*tooth+.44*gear)*shine*(.31+.58*force)*steel;
    vec3 depth = vec3(.001,.003,.008);
    depth += heat*(.21+1.48*force)*(rim+.29*track)*(.46+scale.g);
    depth += vec3(.126,.186,.32)*bevel(rosette-.447,.039)*shine;
    vec3 colour = mix(cut,depth,hole);
    float fade = 1.-smoothstep(.914,1.,d);
    gl_FragColor = vec4(colour,inside*fade*wake);
  }`;

export function weight(k,root,g,world) {
  const b = g.level.bounds;
  const u = {
    site:{ value:world }, pits:{ value:k.map }, span:{ value:new T.Vector2(b.x,b.z) },
    t:{ value:0 }, wake:{ value:0 }, force:{ value:0 },
  };
  const finish = k.own(new T.ShaderMaterial({
    vertexShader:hull, fragmentShader:well, uniforms:u, transparent:true, depthWrite:false,
  }));
  const face = new T.RingGeometry(0,1,64,9).rotateX(-Math.PI/2);
  const o = k.mesh(root,face,finish,0,0,0,false);
  o.renderOrder = 1;
  return (x,z,r,wake,force) => {
    o.visible = wake > .006;
    if (!o.visible) return;
    u.t.value = g.night.clock;
    u.wake.value = wake;
    u.force.value = force;
    o.position.set(x,0,z);
    o.scale.set(r,1,r);
  };
}
