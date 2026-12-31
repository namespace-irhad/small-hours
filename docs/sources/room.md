# Sources of the room and the food

All CC0 (public domain). Fetched by `fetch.py`, data files only.

Poly Haven (polyhaven.com, CC0 1.0):
- textures: monastery_stone_floor (floor, hearth, fireplace stones), rough_plaster_broken (walls), dark_brick_wall (firebox), old_planks_02 (ceiling), rough_wood (table, bench, beams, oak block, bowl), jolcham_oak_bark_01 (logs, burnt logs), burned_ground_01 (ash), brown_mud_dry (tunnel)
- models: wine_barrel_01, treasure_chest, wooden_candlestick (foot only), yellow_onion, fish_knife; wicker_basket_01 (texture only)

ambientCG (ambientcg.com, CC0 1.0):
- 3DBread003 (loaf)

Made here by script: burlap, ham, cheese, both crusts, sawn log ends, jug and pots, basket, candle, bowl, hide, straw, bones, sack, all furniture, flames.

Fetched but not used in the game: excavated_soil_wall, rubble, dry_ground_rocks, stony_dirt_path, hessian_230 (only colours the sack while the light is baked), plaster_stone_wall_01, castle_wall_varriation, weathered_planks, wood_table_worn, curly_teddy_natural, brown_leather, wooden_bowl_01, food_apple_01, wooden_spoon, tree_stump_01, 3DBread006, FoodCrossSectionSet004/005, ColdCutsSet001.

## Rebuilding

`python3 -I art/room/fetch.py $PWD`, a venv with numpy and pillow in downloads/room/venv, `art/room/sheets.py`, then
`art/room/all.sh food 2048 128 game` (build, bake, pack, pictures; about two minutes).
