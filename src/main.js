import { run } from "./play.js";
import { loadRoom } from "./room/room.js";
import { loadFire } from "./room/fire.js";
import { loadMonster } from "./monster/body.js";
import { loadWalker } from "./walker/walker.js";
import { loadGoods } from "./goods.js";
import { loadSound } from "./sound/sound.js";
run({ loadRoom, loadFire, loadMonster, loadWalker, loadGoods, loadSound });
