import { DataTexture, DoubleSide, FloatType, HalfFloatType, Matrix4, Mesh, NearestFilter, NoBlending, RGBAFormat, Scene, ShaderMaterial, SkinnedMesh, WebGLRenderTarget } from "three";

// Where everything that moves by itself was one picture ago, after Vesper's
// motion.js. What stands still is worked out from the depth alone. Red and green
// hold the way across the picture, blue is 1. Mark a mesh with userData.moves.
const vertexShader = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  uniform mat4 lastModel, now, was;
  varying vec4 here, there;
  #ifdef USE_SKINNING
    uniform highp sampler2D lastBones;
    mat4 lastBone(float i){
      int size=textureSize(lastBones,0).x, j=int(i)*4, x=j%size, y=j/size;
      return mat4(texelFetch(lastBones,ivec2(x,y),0),texelFetch(lastBones,ivec2(x+1,y),0),texelFetch(lastBones,ivec2(x+2,y),0),texelFetch(lastBones,ivec2(x+3,y),0));
    }
  #endif
  void main(){
    vec3 transformed=position;
    #include <skinbase_vertex>
    #include <skinning_vertex>
    vec4 world=modelMatrix*vec4(transformed,1.);
    vec3 before=position;
    #ifdef USE_SKINNING
      vec4 rest=bindMatrix*vec4(position,1.);
      before=(bindMatrixInverse*(lastBone(skinIndex.x)*rest*skinWeight.x+lastBone(skinIndex.y)*rest*skinWeight.y
        +lastBone(skinIndex.z)*rest*skinWeight.z+lastBone(skinIndex.w)*rest*skinWeight.w)).xyz;
    #endif
    here=now*world;
    there=was*(lastModel*vec4(before,1.));
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragmentShader = /* glsl */ `
  uniform highp sampler2D depth;
  varying vec4 here, there;
  void main(){
    if(gl_FragCoord.z>texelFetch(depth,ivec2(gl_FragCoord.xy),0).r+4e-6*(1.+400.*(1.-gl_FragCoord.z))||there.w<=0.) discard;
    gl_FragColor=vec4(.5*(here.xy/here.w-there.xy/there.w),1.,1.);
  }`;

export function motion(renderer, camera, scene, depth) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter });
  const twins = new Scene(), shared = { depth: { value: depth }, now: { value: new Matrix4() }, was: { value: new Matrix4() } };
  twins.matrixWorldAutoUpdate = false;
  const known = new Map();
  function twin(mesh) {
    const material = new ShaderMaterial({
      uniforms: { ...shared, lastModel: { value: new Matrix4() }, lastBones: { value: null } },
      vertexShader, fragmentShader, side: DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending,
    });
    const double = mesh.isSkinnedMesh ? new SkinnedMesh(mesh.geometry, material) : new Mesh(mesh.geometry, material);
    if (mesh.isSkinnedMesh) {
      double.bind(mesh.skeleton, mesh.bindMatrix);
      double.bindMode = mesh.bindMode;
      mesh.skeleton.computeBoneTexture();
      const { width, height, data } = mesh.skeleton.boneTexture.image;
      material.uniforms.lastBones.value = new DataTexture(new Float32Array(data), width, height, RGBAFormat, FloatType);
    }
    double.matrixAutoUpdate = double.matrixWorldAutoUpdate = double.frustumCulled = false;
    material.uniforms.lastModel.value.copy(mesh.matrixWorld);
    twins.add(double);
    known.set(mesh, double);
    return double;
  }
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  return {
    texture: target.texture,
    update(width, height, now, was) {
      target.setSize(width, height);
      shared.now.value.copy(now);
      shared.was.value.copy(was);
      scene.traverse((o) => { if (o.isMesh && (o.isSkinnedMesh || o.userData.moves) && !known.has(o)) twin(o); });
      for (const [mesh, double] of known) {
        double.visible = shown(mesh) && !mesh.userData.unseen;
        double.layers.mask = mesh.layers.mask;
        double.matrixWorld.copy(mesh.matrixWorld);
        if (mesh.isSkinnedMesh) double.bindMatrixInverse.copy(mesh.bindMatrixInverse);
      }
      const { autoClear } = renderer;
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.autoClear = true;
      renderer.render(twins, camera);
      renderer.autoClear = autoClear;
      for (const [mesh, double] of known) {
        const u = double.material.uniforms;
        u.lastModel.value.copy(mesh.matrixWorld);
        if (!mesh.isSkinnedMesh) continue;
        u.lastBones.value.image.data.set(mesh.skeleton.boneMatrices);
        u.lastBones.value.needsUpdate = true;
      }
    },
  };
}
