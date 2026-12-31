import { ImageBitmapLoader, Texture } from "three";

// Pictures are unpacked beside the main thread while the game builds itself.
// Left to the first use of a texture, each would hold it back. The graphics card
// then has a copy of its own, and the unpacked one goes.
const all = [];

// A bitmap is turned while it is unpacked, so `flipY` has to be known here.
function start(url, flipY = true) {
  const map = new Texture(),
    loader = new ImageBitmapLoader().setOptions({ imageOrientation: flipY ? "flipY" : "none", premultiplyAlpha: "none" });
  map.flipY = flipY;
  map.onUpdate = () => {
    map.image?.close();
    map.image = null;
  };
  const picture = {
    map,
    async fill() {
      map.image = await loader.loadAsync(url);
      map.needsUpdate = true;
    },
  };
  picture.ready = picture.fill();
  all.push(picture);
  return picture;
}
// The texture at once, and its picture when it is ready.
export const load = (url, flipY) => start(url, flipY).map;
// The textures with their pictures.
export const loadAll = (urls, flipY) =>
  Promise.all(urls.map(async (url) => {
    const { map, ready } = start(url, flipY);
    await ready;
    return map;
  }));
export const loaded = () => Promise.all(all.map((picture) => picture.ready));
// For when the graphics card has lost everything it held.
export const reload = () => Promise.all(all.map((picture) => picture.fill()));
