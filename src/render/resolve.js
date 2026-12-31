import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from "three";

// Two things in one pass over the frame, before the lens sees it.
//
// First the light that contact.js found missing. Then every pixel is averaged
// with what it showed in the frames before, each of them drawn a fraction of a
// pixel to the side, which smooths thin seams, steel and ripples as well as
// edges. The past is fetched from where the surface was, and may not differ
// from the present by more than its neighbours do. After Karis 2014, "High
// Quality Temporal Supersampling", and Salvi 2016.
// The mips feed the glow and the light meter.
const wobble = Array.from({ length: 8 }, (_, i) => {
  const halton = (n, base) => {
    let f = 1,
      r = 0;
    for (; n > 0; n = Math.floor(n / base)) r += (f /= base) * (n % base);
    return r - 0.5;
  };
  return [halton(i + 1, 2), halton(i + 1, 3)];
});

export function resolve(renderer, camera, frame, depth, touching, moved, haze) {
  const target = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  let now = target(),
    before = target();
  const uniforms = {
    ...touching.uniforms,
    frame: { value: frame },
    depth: { value: depth },
    clip: { value: new Vector2(camera.near, camera.far) },
    past: { value: null },
    moved: { value: moved },
    haze: { value: haze },
    aside: { value: new Vector2() },
    scenery: { value: new Matrix4() },
    keep: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform sampler2D frame, contactMap, haze;
      uniform highp sampler2D depth;
      uniform vec2 clip;
      uniform sampler2D past;
      uniform highp sampler2D moved;
      uniform mat4 scenery;
      uniform vec2 aside;
      uniform float keep;
      // Squeezed, so that one hot pixel cannot outvote its neighbours, and with
      // brightness kept apart from colour.
      vec3 squeeze(vec3 c){
        c/=1.+dot(c,vec3(.25,.5,.25));
        return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));
      }
      vec3 release(vec3 c){
        c=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);
        return max(vec3(0.),c/max(.004,1.-dot(c,vec3(.25,.5,.25))));
      }
      // Nine taps of a Catmull-Rom curve in five, or the past would blur a
      // little more each time it is read. The four outer ones also tell what
      // lay around it.
      vec3 recall(vec2 uv,vec2 size,out vec3 around){
        vec2 p=uv*size, c=floor(p-.5)+.5, f=p-c;
        vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f);
        vec2 w=w1+w2, a=(c-1.)/size, b=(c+w2/w)/size, d=(c+2.)/size;
        vec3 up=textureLod(past,vec2(b.x,a.y),0.).rgb, left=textureLod(past,vec2(a.x,b.y),0.).rgb,
          right=textureLod(past,vec2(d.x,b.y),0.).rgb, down=textureLod(past,vec2(b.x,d.y),0.).rgb;
        around=.25*(up+left+right+down);
        vec4 s=vec4(up,1.)*w.x*w0.y+vec4(left,1.)*w0.x*w.y+vec4(textureLod(past,b,0.).rgb,1.)*w.x*w.y
          +vec4(right,1.)*w3.x*w.y+vec4(down,1.)*w.x*w3.y;
        return max(vec3(0.),s.rgb/s.a);
      }
      void main(){
        ivec2 i=ivec2(gl_FragCoord.xy);
        vec4 c=texelFetch(frame,i,0);
        float z=clip.x*clip.y/mix(clip.y,clip.x,texelFetch(depth,i,0).r);
        // Of the four half size pixels around, those at the same distance.
        ivec2 most=textureSize(contactMap,0)-1;
        vec2 h=at*vec2(most+1)-.5, f=fract(h);
        ivec2 b=ivec2(floor(h));
        vec3 sum=vec3(0.);
        for(int k=0;k<4;k++){
          ivec2 o=ivec2(k&1,k>>1);
          vec4 s=texelFetch(contactMap,clamp(b+o,ivec2(0),most),0);
          float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.02;
          w*=max(1e-3,1.-abs(s.z-z)/(.03*z));
          sum+=vec3(s.xy,1.)*w;
        }
        sum/=sum.z;
        float around=.8;
        // Light that is turned away once comes back from sand and leather
        // warmer, so a corner closes to brown and never to black.
        vec3 open=pow(vec3(sum.x),vec3(1.45,1.55,1.65));
        vec3 kept=(1.-around*(1.-open))*(1.-.35*(1.-sum.y));
        vec3 mist=textureLod(haze,at,0.).rgb;
        c.rgb=c.rgb*kept+mist;
        float far=z;
        if(keep>0.){
          vec2 size=vec2(textureSize(frame,0));
          ivec2 edge=ivec2(size)-1, front=i;
          float nearest;
          vec3 here=squeeze(c.rgb), mean=here, spread=here*here;
          nearest=texelFetch(depth,i,0).r;
          const ivec2 beside[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
          for(int k=0;k<4;k++){
            // The corners tell where something stands, the sides what is likely.
            ivec2 q=clamp(i+ivec2(2*(k&1)-1,2*(k>>1)-1),ivec2(0),edge);
            float d=texelFetch(depth,q,0).r;
            if(d<nearest){ nearest=d; front=q; }
            q=clamp(i+beside[k],ivec2(0),edge);
            vec3 s=squeeze(texelFetch(frame,q,0).rgb*kept+mist);
            mean+=s;
            spread+=s*s;
          }
          mean/=5.;
          spread=sqrt(max(vec3(0.),spread/5.-mean*mean));
          // An outline moves with what stands in front. Sloping ground is
          // always a little nearer below, and has to keep its own place or its
          // ripples wash out at speed.
          far=clip.x*clip.y/mix(clip.y,clip.x,nearest);
          if(far>.94*z){ far=z; front=i; nearest=texelFetch(depth,i,0).r; }
          vec4 m=texelFetch(moved,front,0);
          vec2 was;
          float then=far;
          if(m.b>.5) was=at-m.xy;
          else {
            vec4 clip=vec4(vec3(at,nearest)*2.-1.,1.), old=scenery*clip;
            was=.5+.5*old.xy/old.w+aside;
            then=old.w*far;
          }
          if(was==clamp(was,0.,1.)){
            vec3 beyond;
            vec3 old=squeeze(recall(was,size,beyond));
            // A seam or a wire is thinner than a pixel and missed in most
            // frames. What stood out in the past may go on doing so, as long as
            // it is the same surface.
            float stood=texelFetch(past,ivec2(was*size),0).a;
            float same=step(abs(stood-then),.05*then);
            vec3 thin=same*abs(old-squeeze(beyond));
            // Toward the middle until it touches the box of what is likely here.
            vec3 off=old-mean, over=abs(off)/(spread*1.25+thin+.0015);
            float most=max(over.x,max(over.y,over.z));
            if(most>1.) old=mean+off/most;
            float pace=length((was-at)*size);
            // Each reading of the past softens it, so the faster it goes by the
            // less of it is kept.
            float fresh=mix(.09,.38,smoothstep(.3,7.,pace));
            // Something stood in front of this a moment ago.
            if(stood<.9*then) fresh=.7;
            c.rgb=release(mix(old,here,fresh));
          }
        }
        gl_FragColor=vec4(c.rgb,far);
      }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: NoBlending,
  });
  const scene = new Scene(),
    flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  scene.children[0].frustumCulled = false;
  const view = new Matrix4(),
    lastView = new Matrix4(),
    back = new Matrix4(),
    size = new Vector2();
  let turn = 0,
    fresh = true;
  return {
    // Draw through this, a fraction of a pixel to the side.
    aside(width, height, draw) {
      const p = camera.projectionMatrix.elements,
        [x, y] = moved ? wobble[(turn = (turn + 1) % wobble.length)] : [0, 0];
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      uniforms.aside.value.set(x / width, y / height);
      p[8] -= (2 * x) / width;
      p[9] -= (2 * y) / height;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      back.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
      try {
        draw(view, lastView);
      } finally {
        p[8] += (2 * x) / width;
        p[9] += (2 * y) / height;
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
    },
    forget() {
      fresh = true;
    },
    update(width, height) {
      if (size.x !== width || size.y !== height) fresh = true;
      size.set(width, height);
      now.setSize(width, height);
      if (moved) before.setSize(width, height);
      uniforms.scenery.value.multiplyMatrices(lastView, back);
      uniforms.past.value = before.texture;
      uniforms.keep.value = moved && !fresh ? 1 : 0;
      renderer.setRenderTarget(now);
      renderer.render(scene, flat);
      if (moved) [now, before] = [before, now];
      fresh = false;
      lastView.copy(view);
      return (moved ? before : now).texture;
    },
  };
}
