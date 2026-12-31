import { HalfFloatType, LinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from "three";
import { CANDLE, FIRE, MOON, ROOM, WINDOW } from "../layout.js";

// Smoke and flour in the air. Along every line of sight, at half the size, the
// light of the fire that gets through its own shadow map, the moon that comes
// through the window, and the candle. The average over time smooths the steps.
export function air(renderer, camera, depth, fire) {
  const lamps = [];
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const u = {
    depth: { value: depth }, shade: { value: null }, back: { value: new Matrix4() }, toFire: { value: new Matrix4() },
    eye: { value: new Vector3() }, turn: { value: 0 }, clock: { value: 0 },
    fireAt: { value: new Vector3(FIRE.x, FIRE.y + 0.1, FIRE.z) }, fireLight: { value: new Vector3() },
    candleAt: { value: new Vector3(CANDLE.x, CANDLE.y, CANDLE.z) }, candleLight: { value: new Vector3() },
    moon: { value: new Vector3(MOON.x, MOON.y, MOON.z) }, moonLight: { value: new Vector3() },
    lampShade: { value: [null, null] }, toLamp: { value: [new Matrix4(), new Matrix4()] }, lampAt: { value: [new Vector3(), new Vector3()] }, lampLight: { value: [new Vector3(), new Vector3()] },
  };
  const material = new ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending,
    vertexShader: "varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform highp sampler2D depth;
      uniform highp sampler2DShadow shade;
      uniform mat4 back, toFire;
      uniform vec3 eye, fireAt, fireLight, candleAt, candleLight, moon, moonLight;
      uniform float turn, clock;
      uniform highp sampler2DShadow lampShade[2];
      uniform mat4 toLamp[2];
      uniform vec3 lampAt[2], lampLight[2];
      float open(sampler2DShadow map,mat4 to,vec3 q){ vec4 s=to*vec4(q,1.); s.xyz/=s.w; return s.w>0.&&s.xy==clamp(s.xy,0.,1.)&&s.z<1.?texture(map,vec3(s.xy,s.z-.0006)):0.; }
      float puff(vec3 p){
        p=p*2.1+vec3(0.,-.05*clock,.03*clock);
        return .72+.28*sin(p.x*1.7+sin(p.y*2.3+p.z))*sin(p.z*2.1+sin(p.x*1.3+clock*.07))+.2*sin(p.y*3.1+2.*sin(p.z*1.9+p.x));
      }
      void main(){
        vec4 p=back*vec4(vec3(at,texture(depth,at).r)*2.-1.,1.);
        vec3 end=p.xyz/p.w, way=end-eye;
        float far=min(length(way),6.);
        way=normalize(way);
        float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*turn,vec2(.06711056,.00583715))));
        vec3 sum=vec3(0.);
        const int N=14;
        float seg=far/float(N);
        for(int i=0;i<N;i++){
          vec3 q=eye+way*seg*(float(i)+noise);
          vec3 l=q-fireAt;
          float d2=dot(l,l);
          vec4 s=toFire*vec4(q,1.);
          s.xyz/=s.w;
          float lit=(s.w>0.&&s.x==clamp(s.x,0.,1.)&&s.y==clamp(s.y,0.,1.))?texture(shade,vec3(s.xy,s.z-.0006)):0.;
          // Smoke throws most of the light on in the direction it had.
          float c=dot(normalize(l),-way), ph=.45+1.1*pow(max(0.,c),4.);
          float thick=puff(q);
          sum+=fireLight*lit*ph*thick/(d2+.12);
          if(lampLight[0].r>0.){ l=q-lampAt[0]; sum+=lampLight[0]*open(lampShade[0],toLamp[0],q)*(.45+1.1*pow(max(0.,dot(normalize(l),-way)),4.))*thick/(dot(l,l)+.03); }
          if(lampLight[1].r>0.){ l=q-lampAt[1]; sum+=lampLight[1]*open(lampShade[1],toLamp[1],q)*(.45+1.1*pow(max(0.,dot(normalize(l),-way)),4.))*thick/(dot(l,l)+.03); }
          l=q-candleAt;
          sum+=candleLight*thick/(dot(l,l)+.012);
          float t=(${ROOM.x[1].toFixed(3)}-q.x)/-moon.x;
          vec2 w=vec2(q.y,q.z)-moon.yz*t;
          vec2 e=smoothstep(vec2(0.),vec2(.05+.03*t),vec2(${((WINDOW.y[1] - WINDOW.y[0]) / 2).toFixed(4)},${((WINDOW.z[1] - WINDOW.z[0]) / 2).toFixed(4)})-abs(w-vec2(${((WINDOW.y[1] + WINDOW.y[0]) / 2).toFixed(4)},${((WINDOW.z[1] + WINDOW.z[0]) / 2).toFixed(4)})));
          // Two bars and a crosspiece.
          float bars=smoothstep(.012,.03,abs(w.y-${(WINDOW.z[0] + (WINDOW.z[1] - WINDOW.z[0]) / 3).toFixed(4)}))*smoothstep(.012,.03,abs(w.y-${(WINDOW.z[0] + (2 * (WINDOW.z[1] - WINDOW.z[0])) / 3).toFixed(4)}));
          sum+=moonLight*e.x*e.y*bars*thick;
        }
        gl_FragColor=vec4(sum*seg,1.);
      }`,
  });
  const scene = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    texture: target.texture,
    uniforms: u,
    lamps, // up to two more spotlights with a shadow map; userData.haze is their colour in the air
    update(width, height, t, turn) {
      target.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
      u.shade.value = fire.shadow.map?.depthTexture ?? null;
      if (!u.shade.value) return;
      u.toFire.value.copy(fire.shadow.matrix);
      lamps.forEach((l, i) => {
        u.lampShade.value[i] = l.shadow.map?.depthTexture ?? null;
        u.toLamp.value[i].copy(l.shadow.matrix);
        u.lampAt.value[i].setFromMatrixPosition(l.matrixWorld);
        l.intensity && l.shadow.map ? u.lampLight.value[i].copy(l.userData.haze).multiplyScalar(l.intensity) : u.lampLight.value[i].set(0, 0, 0);
      });
      u.back.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      u.eye.value.copy(camera.position);
      u.turn.value = turn;
      u.clock.value = t;
      renderer.setRenderTarget(target);
      renderer.render(scene, flat);
    },
  };
}
