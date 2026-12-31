// Two sight glasses in the brass casting. The dimples match the little
// drawing at the landing. Each light breaks an actual route for the Hollow.
// The second glass is blanked off while there is still sun in the spoon.
import * as T from "three";
import { RATE } from "../measure.js";
import { shadedAt } from "../shadows.js";

function enamel(k) {
  return k.own(new T.ShaderMaterial({
    uniforms: { pits:{value:k.map}, light:{value:new T.Vector2()}, blank:{value:1}, time:{value:0} },
    vertexShader: `varying vec2 p;
      void main(){
        p = (uv - .5)*vec2(3.,1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `uniform sampler2D pits;
      varying vec2 p;
      uniform vec2 light;
      uniform float blank,time;
      float smoothLine(float d, float w, float aa) {
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        float up = step(.0,p.y);
        float remaining = mix(light.x,light.y,up);
        vec4 dust = texture2D(pits,p*.53);
        vec2 v = vec2(p.x,abs(p.y)-.231);
        float aa = clamp(.53*fwidth(p.x)+.31*fwidth(p.y),.002,.064);
        float d = length(vec2(max(0.,abs(v.x)-1.079),v.y));
        float band = smoothLine(d,.179,aa);
        float gleam = .67+.41*cos(15.*v.y-.3)+.11*cos(p.x*8.71);
        float grain = .57+.61*dust.g+.18*dust.b;
        vec3 brass = vec3(.574,.273,.087)*grain;
        vec3 bed = vec3(.037,.028,.031)*grain;
        float bezel = smoothLine(d-.196,.012,aa)+.65*smoothLine(d-.146,.007,aa);
        vec3 iron = bed + brass*bezel*gleam;
        float hole = length(vec2(abs(p.x)-1.379,v.y));
        iron += brass*(smoothLine(hole,.057,aa)-smoothLine(hole,.027,aa));
        float shut = step(.001,remaining);
        float end = abs(v.x)-.263;
        float cut = shut * (1.-smoothstep(-.021,.031,end));
        float scar = .29+.52*smoothstep(-.47,.47,sin((p.x+.47*v.y)*75.));
        vec3 shade = vec3(.008,.013,.023) * (1.+scar) * grain;
        vec3 cold = vec3(.046,.089,.123)*grain;
        vec3 channel = mix(shade,cold,shut);
        float top = smoothLine(v.y-.143,.009,aa);
        float bottom = smoothLine(v.y+.14,.009,aa);
        vec3 fire = vec3(1.24,.253,.033);
        channel += mix(fire,vec3(.048,.302,.521),shut)*(.72*top+.39*bottom)*grain;
        // Three travelling hollows in a glass. None crosses a bright slit.
        float shift = fract(time*.633)*.738;
        float cell = mod(v.x-shift+.369,.738)-.369;
        float radius = length(vec2(cell,v.y));
        float dimple = smoothLine(radius-.091,.024,aa);
        float ref = smoothLine(radius-.062,.019,aa)*smoothstep(-.043,.051,v.y);
        float live = (1.-shut)*(1.-smoothstep(.931,1.21,abs(v.x)));
        channel += fire * (dimple + .89*ref)*live;
        // A bright tooth travels round the little sun with each click.
        float r = length(v), angle = atan(v.y,v.x+.00001);
        float ray = smoothstep(-.19,.31,cos(angle*10.));
        float hub = smoothLine(r-.089,.023,aa);
        float rays = ray*smoothLine(r-.152,.026,aa);
        float last = 1.-smoothstep(.1,2.35,remaining);
        float glint = .5+.5*cos(angle-remaining*6.283);
        vec3 gold = vec3(1.7,.89,.202);
        vec3 sun = brass*(.24+.46*scar)+gold*(hub+rays)*(.86+glint*(.51+last));
        channel = mix(channel,sun,cut);
        // A shuttered glass reflects the lamp in a strip of black enamel.
        float turned = smoothLine(v.y-.077,.009,aa);
        vec3 lid = bed + brass * (.42+.29*scar+turned);
        channel = mix(channel,lid,up*blank);
        vec3 finish = mix(iron,channel,band);
        finish += vec3(.076,.104,.143)*smoothLine(v.y-.064,.019,aa)*band;
        gl_FragColor = vec4(finish,1.);
      }`,
  }));
}

export function sights(k, scenery, root, g) {
  const glass = enamel(k), faces = k.group(root);
  function inset(x,y,z,width,tilt=0,turn=0) {
    const metal = k.group(scenery,x,y,z);
    metal.rotation.set(tilt,turn,0,"YXZ");
    k.box(metal,k.mat.brass,0,0,-.0023,width+.007,width/3+.006,.004,.0016);
    const slot = k.mesh(faces,new T.PlaneGeometry(width,width/3),glass,x,y,z,false);
    slot.rotation.copy(metal.rotation);
  }
  // Let the glass into the stand between the two front bolts so his
  // forearms clear the reading when he comes up to the wheel.
  inset(-.346,.0847,1.969,.083,-Math.PI/2);
  inset(-.351,.4969,-1.587,.179,-Math.PI/2,Math.PI/2);
  // Larger inspection glass in the lowest riser, visible from the lane.
  inset(0,.076,-.779,.298);
  const windows = k.batch(faces).children[0];
  windows.castShadow = windows.receiveShadow = false;
  return () => {
    const u = glass.uniforms;
    u.light.value.set(Math.max(0,shadedAt(g,"iris")-g.tick)/RATE,
      g.changed ? Math.max(0,shadedAt(g,"wick")-g.tick)/RATE : 0);
    u.blank.value = +!g.changed;
    u.time.value = g.night.clock;
  };
}
