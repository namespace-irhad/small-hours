# The monster: sources and licences

| What | From | Licence |
| --- | --- | --- |
| Base mesh, morph targets, rig, skin weights | MakeHuman, github.com/makehumancommunity/makehuman, branch master, `makehuman/data` (base.obj, targets, rigs/default.mhskel, rigs/default_weights.mhw) | CC0 1.0 (LICENSE.md section C and LICENSE.ASSETS.md; stated again in the head of the files). The program itself is AGPL; none of its code was used or run. |
| Muscles of arms and shins | Blender Studio, Human Base Meshes 1.4.1, `GEO-body_male_realistic` with its sculpted detail (677,000 points), download.blender.org/demo/asset-bundles | CC0 1.0 |
| Skin photograph (small differences of colour) | MakeHuman system assets, `old_lightskinned_male_diffuse2.png` (`downloads/hands-mhskin/`) | CC0 1.0 |
| Relief of the skin | ambientCG Leather001, Leather028 (displacement only) | CC0 1.0 |
| Weave of the clothes | Poly Haven `hessian_380` | CC0 1.0 |
| Eyes, hair, colour of the skin, dirt | made by the scripts here | own work |

The downloads lie in `downloads/monster-*` and nothing in them was executed.

## How he is made

0. Only when the sculpture changes: `hbm.py` (in Blender) writes the sculpted man out, `limbs.py` measures how thick he is round the bones of arm and shin. The results lie in `work/`.
1. `shape.mjs` mixes the morph targets, `limb.mjs` puts the sculpted muscles round his bones, `pose.mjs` stretches the bones and sits him down.
2. `cloth-in.mjs` cuts smock and breeches, `cloth.py` drops them on him in Blender (4 minutes).
3. `build.mjs` divides arms, legs and head finer, sets the muscles once more, frays the cloth, grows the hair, thins out what is flat, and writes `assets/models/monster.glb.gz` and `src/monster/rest.js`.
4. `skin.mjs` paints colour, normals and roughness of arms, legs and body (both arms share one picture, both legs too). `micro.mjs` makes the tile of pores and furrows the shader lays over them, `small.mjs` the cloth pictures and the eye.
5. `all.sh [pictures]` does 3 and 4, builds the study page and takes pictures (`NOSKIN=1` skips the painting, `SIZE=1024` paints a quick draft).
