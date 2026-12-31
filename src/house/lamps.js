// A lamp costs only where it shines. three.js looks into every shadow map for every
// pixel; here a pixel first asks whether the lamp gets into its room at all, and
// whether the surface is turned toward it.
import { ShaderChunk } from "three";
const was = ShaderChunk.lights_fragment_begin, start = was.indexOf("getSpotLightInfo( spotLight"), end = was.indexOf("#pragma unroll_loop_end", start);
let part = was.slice(start, end);
const swap = (from, to) => { if (!part.includes(from)) throw Error("three.js has changed: " + from); part = part.replace(from, () => to); };
swap("directLight );", `directLight );
		#ifdef HOUSE
		directLight.visible = directLight.visible && uReach[ i ] > .5;
		#endif
		#ifdef OWN_LAMP
		if ( UNROLLED_LOOP_INDEX == 3 ) directLight.visible = false; // the lantern in his own hand, see walker/look.js
		#endif
		if ( directLight.visible && dot( geometryNormal, directLight.direction ) > 0. ) {`);
part = part.replace(/(RE_Direct\([^;]*;)/, "if ( directLight.color.r > 0. ) $1\n		}");
ShaderChunk.lights_fragment_begin = was.slice(0, start) + part + was.slice(end);
// The daylight on what moves is a plain ambient light. The rooms have their own, room/material.js.
{ const a = "vec3 irradiance = ambientLightColor;", was = ShaderChunk.lights_pars_begin; if (!was.includes(a)) throw Error("three.js has changed: " + a); ShaderChunk.lights_pars_begin = was.replace(a, `#ifdef HOUSE\n\tvec3 irradiance = vec3( 0. );\n\t#else\n\t${a}\n\t#endif`); }
