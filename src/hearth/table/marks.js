// Ink studies at the size of a stamp. Wide tools use the long side of the
// cloth. Refer only to our own fixed paths, including on the paper receipts.
const strokes = (n, line) => Array.from({ length: n }, (_, i) => line(i)).join("");
const cord = strokes(8, (i) => `<path d="M28 ${28 + i * 5}q19 7 43 -1"/>`);
const marks = {
  cord: `<path d="M35 50C5 47 4 8 35 11Q57 14 60 39M44 54C28 58 26 78 18 83" stroke="#d5472d" stroke-width="5"/>
    <circle cx="59" cy="55" r="33" fill="#9b5727"/><circle cx="56" cy="50" r="33" fill="#dfac59"/>
    <circle cx="56" cy="50" r="26" fill="#792117"/><circle cx="56" cy="50" r="22" stroke="#f05b40" stroke-width="4"/>
    <circle cx="56" cy="50" r="16" stroke="#d9522c" stroke-width="5"/><circle cx="56" cy="50" r="10" fill="#d3a457"/>
    <path d="M56 50l14-27M70 23l.5 12M70 23l-9 6" stroke="#fff2b4" stroke-width="4"/>
    <path d="M19 77l-7 4 6 10 7-5z" fill="#edc46e"/>`,
  coins: `<circle cx="50" cy="55" r="38" fill="#986239"/><circle cx="50" cy="49" r="38" fill="#efb95e"/>
    <circle cx="50" cy="49" r="30" stroke="#92512c"/><circle cx="50" cy="49" r="34" stroke="#ffe6a0" stroke-dasharray="2 7"/>
    <path d="M61 30L40 49l21 18M40 49h26" stroke="#98521b" stroke-width="6"/><path d="M60 27L39 46l21 17M39 46h27" stroke="#ffe6aa" stroke-width="3"/> `,
  meals: `<path d="M10 47C16 12 83 7 89 45L50 61z" fill="#d69947"/>
    <path d="M34 24q-4 3 -7 15M52 17l-7 18M70 21l-7 16" stroke="#f6cf7a" stroke-width="5"/>
    <path d="M30 85h40v-8Q86 70 94 44Q44 58 6 44Q12 68 30 77z" fill="#989587"/>
    <path d="M10 53Q53 68 90 53" stroke="#454440" stroke-width="5"/><path d="M24 65q7 6 17 7" stroke="#eee7cf"/>`,
  brass_key: `<path d="M50 37h123l4 5-4 6h-8v18h-9V55h-13l-8 15-11-5 3-6 5 1 3-11H50z" fill="#d39844"/>
    <path d="M21 24C3 40 11 66 34 65c29-1 28-43 4-45q-10-2-17 4M26 34C11 52 39 66 45 47q3-19-19-13" fill="#e5ad56" fill-rule="evenodd"/>
    <path d="M62 34h6v17h-6zM72 34h5v17h-5zM120 34h5v17h-5z" fill="#ffd586"/>
    <path d="M68 39h48M137 39h32M16 39Q21 24 34 24" stroke="#ffe5a3" stroke-width="3"/>`,
  red_thread: `<g transform="rotate(12 50 50)"><path d="M24 18H76V72H24z" fill="#aa3229"/>
    <g stroke="#ec6a45" stroke-width="3">${cord}</g><path d="M29 64q12-7 42-31M32 33l37 23" stroke="#751e17"/>
    <path d="M20 67q28 9 61 0v10q-25 12-61 0z" fill="#c9905d"/>
    <ellipse cx="50" cy="18" rx="31" ry="10" fill="#e6bd87"/><ellipse cx="51" cy="18" rx="11" ry="4" fill="#785539"/>
    <path d="M69 55q-24 17-17 27q5 9 22-4q9-4 15 2" stroke="#ed513a" stroke-width="4"/></g>`,
  mirror_shard: `<path d="M14 28L32 9l48 10 8 23-13 39-28 10-13-9-12 4z" fill="#42616b"/>
    <path d="M15 25L31 9l47 9 7 21-13 39-26 9-10-9-12 5z" fill="#99c3c0"/>
    <path d="M19 57L53 16l16 3-47 53M42 78l37-49" stroke="#e1efda" stroke-width="5"/>
    <path d="M15 25L32 9l46 10M74 78l-27 9" stroke="#f1f2dc"/>
    <path d="M47 85l6-30-5-9 11-29M53 55L40 51 18 59M48 46l20-13 15 3" stroke="#263944" stroke-width="2.3"/>`,
  copper_wire: `<g transform="rotate(-24 49 47)">${strokes(5, (i) =>
    `<ellipse cx="${47 + i % 2}" cy="${59 - i * 5}" rx="34" ry="22" stroke="#833e29" stroke-width="8"/>
     <ellipse cx="${47 + i % 2}" cy="${58 - i * 5}" rx="34" ry="22" stroke="#d57948" stroke-width="4"/>`)}
    <path d="M20 29Q40 12 69 25M28 58l5 14M39 60l3 15" stroke="#ffc18b" stroke-width="3"/></g>
    <path d="M32 70Q54 82 70 68C86 54 87 72 86 89" stroke="#712c1b" stroke-width="8"/>
    <path d="M32 69Q54 81 70 67C86 53 87 71 86 88" stroke="#f79057" stroke-width="4"/>`,
  wax: `<path d="M22 47Q6 57 16 65C-9 89 37 85 43 84q29 10 44-13l-6-12-3-20z" fill="#c5924f"/>
    <path d="M27 25L22 69Q48 86 77 67L73 27Z" fill="#edba72"/>
    <path d="M27 25q-7 23 0 24q4 0 6-11q0 19 5 19q5 0 6-14l4-12" fill="#f7d79a"/>
    <ellipse cx="50" cy="26" rx="24" ry="9" fill="#ffe6a4"/><ellipse cx="50" cy="26" rx="11" ry="5" fill="#d9a86c" stroke="none"/>
    <path d="M50 26q7-13-5-16" stroke-width="5"/><path d="M57 38q1 23 6 21q5 0 3-22" stroke="#ffe3a4" stroke-width="4"/>`,
  silver_spoon: `<path d="M8 32C10 7 54 1 76 24C99 41 197 32 225 28C273 16 273 69 225 57C181 50 102 45 76 52C49 81 5 65 8 32z" fill="#a1acaf"/>
    <path d="M14 33C22 12 58 14 68 38C53 63 18 60 14 33" fill="#66808b"/>
    <path d="M19 41Q30 61 58 46M83 35C157 42 206 34 247 31" stroke="#e9ead6" stroke-width="5"/>
    <path d="M200 46l41 5M222 42l18-5M35 19l16 3" stroke="#4c666f"/>
    <ellipse cx="247" cy="42" rx="6" ry="5" fill="#3f4d52"/>`,
  felt_wraps: `${strokes(2, (i) => `<g transform="translate(${i * 28} ${i * 13}) rotate(${i ? 15 : -10} 30 50)">
    <path d="M22 11h32v46C45 81 2 79 12 60l11-16z" fill="#b6ac8f"/>
    <path d="M20 19l36 4M20 29l36 4M20 39l36 4M13 57l32-7M14 66l28-6" stroke="#775744" stroke-width="4"/>
    <path d="M29 17l18 8-18 9 18 6-20 13" stroke="#a03120" stroke-width="4"/></g>`)}`,
  false_bottom: `<path d="M14 20L79 9l7 63-59 17z" fill="#8a6348"/>
    <path d="M15 23l64-11-4 40-55 13z" fill="#87b0b5"/><path d="M20 60l46-42M33 61l37-34" stroke="#d0e7ce"/>
    <path d="M15 23l65-9M24 71l57-13" stroke="#c78443" stroke-width="8"/>
    <path d="M52 56v15h13V53z" fill="#e3c394"/>`,
  spool: `<g transform="rotate(-19 50 50)"><path d="M36 18h36v52H36z" fill="#b58454"/>
    <ellipse cx="71" cy="44" rx="18" ry="30" fill="#dbb268"/>
    <path d="M40 22q22 15 17 41M47 21q20 13 17 42M54 22q21 10 14 39" stroke="#80614a" stroke-width="6"/>
    <ellipse cx="36" cy="44" rx="25" ry="32" fill="#d6984b"/><ellipse cx="36" cy="44" rx="16" ry="23" fill="#89492b"/>
    <path d="M36 44v27l-13 2" stroke="#f4c578" stroke-width="7"/></g>
    <path d="M85 50C74 65 97 82 71 88L59 78l11-4" stroke="#b7c9c6" stroke-width="5"/>`,
};
export function mark(id) {
  const size = id === "silver_spoon" ? "270 78" : id === "brass_key" ? "184 84" : "100 100";
  return `<svg aria-hidden="true" viewBox="0 0 ${size}" stroke-linecap="round" stroke-linejoin="round"
    stroke="#442a1b" stroke-width="3" fill="none">${marks[id] ?? ""}</svg>`;
}
