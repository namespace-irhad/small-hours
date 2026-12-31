import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from "three";
import { CANDLE, FIRE } from "../layout.js";

// Specks that hang in the air near the eye and only show where light falls.
export function dust(count = 900) {
  const seed = new Float32Array(count * 3).map(() => Math.random()), geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(seed, 3));
  const u = { clock: { value: 0 }, eye: { value: new Vector3() }, fire: { value: 1 }, candle: { value: 1 }, at: { value: [new Vector3(FIRE.x, FIRE.y, FIRE.z), new Vector3(CANDLE.x, CANDLE.y, CANDLE.z)] }, tall: { value: 900 } };
  const object = new Points(geometry, new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `uniform vec3 eye; uniform vec3 at[2]; uniform float clock,fire,candle,tall; varying vec3 tone;
    void main(){
      vec3 box=vec3(1.6,1.,1.6), p=position*box+vec3(.02*clock*(position.y-.5),-.006*clock*(.4+position.z),.017*clock*(position.x-.5));
      p+=.02*vec3(sin(clock*.6+position.z*40.),sin(clock*.5+position.x*50.),sin(clock*.4+position.y*60.));
      p=eye+mod(p-eye,box)-.5*box;
      vec4 v=viewMatrix*vec4(p,1.);
      float d=-v.z;
      gl_Position=projectionMatrix*v;
      float size=.0011*(.5+position.x)*tall/max(.05,d);
      gl_PointSize=clamp(size,1.5,7.);
      vec3 f=p-at[0], c=p-at[1];
      float forward=.3+2.*pow(max(0.,dot(normalize(f),normalize(eye-p))),3.);
      tone=(vec3(1.,.45,.16)*fire*forward/(1.+dot(f,f))+candle*vec3(.12,.06,.022)/(.05+dot(c,c)))*min(1.,size*size/6.);
      tone*=smoothstep(.06,.16,d)*smoothstep(.8,.45,d)*step(0.,p.y)*.05;
    }`,
    fragmentShader: `varying vec3 tone; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(tone*pow(max(0.,1.-r),1.5),1.); }`,
  }));
  object.frustumCulled = false;
  return { object, update(t, camera, house, fire) {
    // Which lamps light the air he stands in: in the kitchen fire and candle, elsewhere the lamp in the hall and the one that is carried.
    const inside = house.room === "kitchen", near = (l) => (l.light.intensity > 0 && l.reach.has(house.room) ? l.light.intensity : 0), [f, c, h, w] = house.lamps;
    const a = inside ? f : h, b = inside && !near(w) || house.room === "walls" ? c : w;
    u.at.value[0].copy(a.light.position);
    u.at.value[1].copy(b.light.position);
    u.candle.value += ((b === c ? (near(c) ? 1 : 0) : 1.6 * near(w)) - u.candle.value) * 0.05;
    u.clock.value = t;
    u.eye.value.copy(camera.position);
    u.fire.value = inside ? fire : 0.35 * near(h);
  } };
}
