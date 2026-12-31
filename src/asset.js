// Every model, picture and sound lies in the page as text in an element of its
// own, put there by scripts/build.cjs under its path in assets/. It is taken out
// once and the element goes, so that the text does not stay in memory. A build
// for the web can fetch the same names instead.
export function bytes(name) {
  const element = document.querySelector(`[data-asset="${name}"]`),
    data = Uint8Array.fromBase64(element.textContent);
  element.remove();
  return data;
}
export const picture = (name, type) => URL.createObjectURL(new Blob([bytes(name)], { type }));
