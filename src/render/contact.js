import { HalfFloatType, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from "three";

// From Vesper, with the reach of a small being. Two things the picture can tell about itself from its depth, at half the
// resolution, in one pass and one blur:
//  x  how much of the sky a point still sees past what stands close to it.
//     Horizons in two slices, after Jimenez 2016, "Practical Realtime
//     Strategies for Accurate Indirect Occlusion".
//  y  the last centimetres of the sun's shadow, which the shadow map loses to
//     its own offset: a tyre on sand, a pebble, one plate over another.
//  z  distance, so that nothing bleeds over an edge.
const vertexShader = "varying vec2 corner;void main(){corner=uv;gl_Position=vec4(position.xy,0.,1.);}";

// When frames are averaged over time each needs only half the looks.
const look = (slices) => /* glsl */ `
  varying vec2 corner;
  uniform highp sampler2D depth;
  uniform vec2 size, slope, clip;
  uniform vec3 sunward;
  uniform float focal, contactPower, turn;
  float away(vec2 uv){
    return clip.x*clip.y/mix(clip.y,clip.x,textureLod(depth,uv,0.).r);
  }
  vec3 place(vec2 uv,float z){ return vec3((uv*2.-1.)*slope,-1.)*z; }
  // A pixel of half the size has its middle on the corner of four, and which of
  // them is read would be up to the rounding. Slopes come out wrong unless the
  // place belongs to the depth.
  vec2 snap(vec2 uv){
    vec2 full=vec2(textureSize(depth,0));
    return (floor(uv*full+.01)+.5)/full;
  }
  vec3 place(vec2 uv){ uv=snap(uv); return place(uv,away(uv)); }
  float acosFast(float x){
    float a=abs(x);
    float r=(1.5707963-.156583*a)*sqrt(1.-a);
    return x<0.?3.1415927-r:r;
  }
  void main(){
    vec2 at=snap(corner);
    float z=away(at);
    vec3 p=place(at,z);
    vec2 cell=mod(gl_FragCoord.xy,4.);
    // A square of four by four holds every step once. The blur is as wide.
    float noise=fract((cell.x*4.+cell.y*1.)*.0625+turn*.618);
    float start=fract((cell.x+cell.y*2.)*.25+cell.y*.0625+turn*.382);
    float open=1., lit=1.;
    float reach=.30*focal/z;
    if(z<42.&&reach>2.){
      // The nearer neighbour on each side, or edges would lean.
      vec2 px=1./size;
      vec3 l=p-place(at-vec2(px.x,0.)), r=place(at+vec2(px.x,0.))-p;
      vec3 d=p-place(at-vec2(0.,px.y)), u=place(at+vec2(0.,px.y))-p;
      vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
      vec3 v=normalize(-p);
      p+=n*.0014*z+v*.001*z;
      reach=min(reach,.15*size.y);
      float sum=0.;
      for(int s=0;s<${slices};s++){
        float a=(float(s)+noise)*${(Math.PI / slices).toFixed(7)};
        vec2 w=vec2(cos(a),sin(a));
        vec3 dir=vec3(w,0.);
        vec3 flat_=dir-dot(dir,v)*v, axis=normalize(cross(dir,v));
        vec3 pn=n-axis*dot(n,axis);
        float len=length(pn);
        float cn=clamp(dot(pn,v)/max(1e-4,len),-1.,1.);
        float gamma=sign(dot(flat_,pn))*acosFast(cn);
        vec2 top=vec2(cos(gamma-1.5707963),cos(gamma+1.5707963));
        for(int k=0;k<3;k++){
          float t=(float(k)+start)*.3333;
          vec2 off=w*(1.4+t*t*reach)/size;
          for(int side=0;side<2;side++){
            vec2 q=side==0?at-off:at+off;
            if(q!=clamp(q,0.,1.)) continue;
            vec3 to=place(q)-p;
            float far=length(to);
            float c=dot(to,v)/far;
            // What lies well in front is thin, or belongs to something else.
            float fall=clamp(1.-far/.34,0.,1.)*smoothstep(1.4,.5,to.z/.2);
            if(side==0) top.x=max(top.x,mix(top.x,c,fall)); else top.y=max(top.y,mix(top.y,c,fall));
          }
        }
        float h0=-acosFast(clamp(top.x,-1.,1.)), h1=acosFast(clamp(top.y,-1.,1.));
        h0=gamma+max(h0-gamma,-1.5707963); h1=gamma+min(h1-gamma,1.5707963);
        sum+=len*.25*(cn+2.*h0*sin(gamma)-cos(2.*h0-gamma)+cn+2.*h1*sin(gamma)-cos(2.*h1-gamma));
      }
      open=mix(clamp(sum*${(1 / slices).toFixed(2)},0.,1.),1.,smoothstep(18.,42.,z));
      if(contactPower>0.&&dot(n,sunward)>.02){
        float span=.02+.02*z;
        for(int k=0;k<5;k++){
          float t=(float(k)+.15+start)*.2;
          vec3 q=p+sunward*span*t*t;
          vec2 uv=.5+.5*q.xy/(slope*-q.z);
          if(uv!=clamp(uv,0.,1.)) break;
          float over=-q.z-away(uv);
          if(over>.0002+.001*smoothstep(0.,.3,z)+.0015*z&&over<.02+.02*z){ lit=smoothstep(.55,1.,t); break; }
        }
        lit=mix(1.,lit,contactPower*smoothstep(28.,14.,z));
      }
    }
    gl_FragColor=vec4(open,lit,z,1.);
  }`;

const smoothed = /* glsl */ `
  uniform sampler2D rough;
  // The flatter of the two ways out of a pixel, or edges would count as slopes.
  float lean(ivec2 i,ivec2 step_,float z){
    float a=z-texelFetch(rough,i-step_,0).z, b=texelFetch(rough,i+step_,0).z-z;
    return abs(a)<abs(b)?a:b;
  }
  void main(){
    ivec2 i=ivec2(gl_FragCoord.xy), most=textureSize(rough,0)-1;
    vec4 here=texelFetch(rough,i,0);
    // Ground seen at a flat angle runs away fast and is still one surface.
    ivec2 mid=clamp(i,ivec2(1),most-1);
    vec2 rise=vec2(lean(mid,ivec2(1,0),here.z),lean(mid,ivec2(0,1),here.z));
    vec3 sum=vec3(0.);
    for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){
      vec4 s=texelFetch(rough,clamp(i+ivec2(x,y),ivec2(0),most),0);
      float w=max(1e-4,1.-abs(s.z-here.z-dot(rise,vec2(x,y)))/(.035*here.z));
      sum+=vec3(s.xy,1.)*w;
    }
    gl_FragColor=vec4(sum.xy/sum.z,here.z,1.);
  }`;

// The distance in it, for whatever is drawn after it and must not end in a line
// where it runs into something. See desert/blow-dust.js.
export const seenDepth = { value: null };
// The same for what the mirrors draw as well. They have no such picture, so there
// `softTo` is zero.
export const soft = { seenDepth, softTo: { value: 0 } };
export const softGLSL = /* glsl */ `
  uniform sampler2D seenDepth;
  uniform float softTo;
  // From 0, where it touches something, to 1 this many metres in front of it.
  float clearBy(float metres) {
    if(softTo<=0.) return 1.;
    return smoothstep(0.,metres,texelFetch(seenDepth,ivec2(gl_FragCoord.xy*.5),0).z-1./gl_FragCoord.w);
  }
`;

// toward: where the fire is.
export function contact(renderer, camera, depth, smooth, toward) {
  const target = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter });
  const rough = target(),
    fine = target();
  const uniforms = {
    depth: { value: depth },
    size: { value: new Vector2() },
    slope: { value: new Vector2() },
    clip: { value: new Vector2(camera.near, camera.far) },
    sunward: { value: new Vector3() },
    focal: { value: 1 },
    contactPower: { value: 1 },
    turn: { value: 0 },
  };
  const pass = (fragmentShader, u) => new ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending });
  const first = pass(look(smooth ? 1 : 2), uniforms),
    second = pass(smoothed, { rough: { value: rough.texture } });
  const quad = new Mesh(new PlaneGeometry(2, 2), first),
    scene = new Scene(),
    flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.frustumCulled = false;
  scene.add(quad);
  const view = new Matrix4();
  seenDepth.value = fine.texture;
  return {
    uniforms: { contactMap: { value: fine.texture } },
    update(width, height) {
      const w = Math.ceil(width / 2),
        h = Math.ceil(height / 2);
      rough.setSize(w, h);
      fine.setSize(w, h);
      const p = camera.projectionMatrix.elements;
      uniforms.size.value.set(w, h);
      uniforms.slope.value.set(1 / p[0], 1 / p[5]);
      uniforms.focal.value = 0.5 * h * p[5];
      uniforms.sunward.value.copy(toward).sub(camera.position).normalize().transformDirection(view.copy(camera.matrixWorldInverse));
      if (smooth) uniforms.turn.value = (uniforms.turn.value + 1) % 8;
      quad.material = first;
      renderer.setRenderTarget(rough);
      renderer.render(scene, flat);
      quad.material = second;
      renderer.setRenderTarget(fine);
      renderer.render(scene, flat);
    },
  };
}
