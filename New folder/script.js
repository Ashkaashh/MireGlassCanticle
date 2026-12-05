/* ============================================================
   MIREGLASS CANTICLE — vanilla JS, no build step, no local fetch.
   Sprite data is palette-indexed. Add assets/video/trailer.mp4 when ready.
   ============================================================ */

// Canonical optional PNG paths. Missing files are silently replaced by procedural art.
const ASSET_PATHS = {
  logo: "assets/img/logo/mireglass-canticle-wordmark.png",
  heroKeyArt: "assets/img/hero/hero-key-art.png",
  socialPreview: "assets/img/hero/social-preview.png",
  heroLayers: ["assets/img/hero/layer-01-sky.png", "assets/img/hero/layer-02-far-ridge.png", "assets/img/hero/layer-03-quay.png", "assets/img/hero/layer-04-foreground-fog.png"],
  characters: ["mara-venn", "edda-quill", "oren-pike", "sister-vale", "brine-witness", "bellwether"].map(slug => ({
    portrait: `assets/img/characters/portraits/${slug}.png`,
    sprite: `assets/img/characters/sprites/${slug}-idle.png`,
    sheet: `assets/img/characters/sheets/${slug}-sheet.png`,
    icon: `assets/img/icons/characters/${slug}-icon.png`
  })),
  items: ["lantern", "medkit", "ammo", "key", "crowbar", "sidearm", "salt", "flare", "map", "fuse", "ration", "shard"].map(slug => `assets/img/icons/items/item-${slug}.png`),
  worldMap: "assets/img/maps/nacre-reach-map.png",
  locationMaps: ["lantern-quay", "saltglass-parish", "drowned-works", "wicker-marsh", "low-choir-tunnels", "listening-shoal"].map(slug => `assets/img/maps/${slug}-map.png`),
  fogTile: "assets/img/maps/fog-of-war-tile.png",
  locationBackgrounds: ["lantern-quay", "saltglass-parish", "drowned-works", "wicker-marsh", "low-choir-tunnels", "listening-shoal"].map(slug => `assets/img/backgrounds/${slug}-background.png`),
  ditherTile: "assets/img/backgrounds/dither-noise-tile.png",
  loadingScreen: "assets/img/backgrounds/loading-screen.png",
  gallery: ["01-last-light-lantern-quay.png", "02-mara-venn.png", "03-lowwater-chart.png", "04-brine-witness.png", "05-saltglass-parish.png", "06-edda-quill.png", "07-drowned-works.png", "08-bellwether.png", "09-wicker-marsh.png", "10-oren-pike.png", "11-tidemark-study.png", "12-listening-shoal.png"].map(name => `assets/img/gallery/${name}`),
  trailerVideo: "assets/video/trailer.mp4"
};
const ASSET_IMAGES = Object.create(null);
const ASSET_LOADING = new Set();
const ASSET_CALLBACKS = Object.create(null);
function loadOptionalAsset(path, onLoad) {
  if (!path) return;
  if (ASSET_IMAGES[path]) { if (onLoad) onLoad(ASSET_IMAGES[path]); return; }
  if (ASSET_LOADING.has(path)) { if (onLoad) (ASSET_CALLBACKS[path] ||= []).push(onLoad); return; }
  ASSET_LOADING.add(path);
  ASSET_CALLBACKS[path] = onLoad ? [onLoad] : [];
  const image = new Image();
  image.onload = () => {
    ASSET_IMAGES[path] = image; ASSET_LOADING.delete(path);
    const callbacks = ASSET_CALLBACKS[path] || []; delete ASSET_CALLBACKS[path];
    callbacks.forEach(callback => callback(image));
  };
  image.onerror = () => { ASSET_LOADING.delete(path); delete ASSET_CALLBACKS[path]; };
  image.src = path;
}
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Master 24-colour palette. Keep in sync with :root in style.css.
const PALETTE = [
  "#191313", "#b19d8a", "#94312c", "#d7996a", "#3a4c4c", "#edead8",
  "#2c2529", "#50322e", "#5f4735", "#795856", "#72766d", "#d3af8f",
  "#553446", "#71566b", "#955b35", "#6b4738", "#8f6858", "#a88a70",
  "#f8cb6f", "#414b3a", "#68734e", "#898665", "#343d41", "#76898b"
];
const PAL = { night: 0, ash: 1, blood: 2, amber: 3, teal: 4, bone: 5, coal: 6, storm: 7, slate: 8, fog: 9, seaGlass: 10, paleSea: 11, plum: 12, bruised: 13, rust: 14, umber: 15, tan: 16, sand: 17, candle: 18, algae: 19, moss: 20, lichen: 21, deepWater: 22, patina: 23 };

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

/* ------------------------------------------------------------
   PALETTE-INDEX SPRITE ENGINE
   255 means transparent. Every sprite is a typed palette array.
   Small 8x8 row patterns are doubled into 16x16 icons.
   ------------------------------------------------------------ */
const ICON_ROWS_8 = {
  lantern: ["..2222..", ".233332.", ".333333.", "..3333..", "..5555..", "..5555..", "..5655..", "..6666.."],
  medkit:  ["..5555..", ".555555.", "55555555", "55222555", "55222555", "55555555", ".555555.", "..5555.."],
  ammo:    ["..3333..", "..3333..", "..5555..", "..5555..", "..6666..", "..6666..", ".666666.", ".666666."],
  key:     [".3333...", "333333..", ".3333...", "..33....", "..33....", "..3333..", "....33..", "....33.."],
  crowbar: ["......33", ".....3.3", "....3..3", "...3...3", "..3.....", ".3......", "33......", "3......."],
  sidearm: ["..666666", ".6555556", "66555566", "..666666", "...66...", "...66...", "...66...", "...66..."],
  salt:    ["...555..", "..55555.", ".5555555", ".5555555", "..55555.", "...555..", "....55..", "...666.."],
  flare:   ["...222..", "..2332..", "...22...", "...33...", "...33...", "...66...", "..6666..", "..6666.."],
  map:     [".555555.", "55555555", "55855555", "55585555", "55555855", "55558555", "55555555", ".555555."],
  fuse:    ["...333..", "..3333..", "...33...", "...33...", "..6666..", "..6666..", "..5555..", "..5555.."],
  ration:  ["..5555..", ".555555.", "55555555", "55655555", "55555555", "55555555", ".566665.", "..6666.."],
  shard:   ["...555..", "..55555.", ".5553555", "55553355", ".555555.", "..5555..", "...55...", "...66..."]
};
const UI_ROWS_8 = {
  radio: [".666666.", "65555556", "65666656", "65633656", "65666656", "65555556", ".666666.", "..6..6.."],
  door:  [".666666.", "65655556", "65655556", "65655556", "65655536", "65655556", "65655556", ".666666."],
  bell:  ["...33...", "..3333..", ".333333.", ".333333.", "..3333..", "...33...", "..6666..", "..6666.."],
  ear:   ["..555...", ".5555...", "555.55..", "555.555.", "555.555.", "555.55..", ".5555...", "..555..."],
  lock:  ["..6666..", ".666666.", ".666666.", "..5555..", ".555555.", ".555355.", ".555555.", "..5555.."],
  tide:  ["........", "........", "..4444..", ".444444.", "44444444", ".444444.", "..4444..", "........"]
};
function rowsToSprite(rows, scale = 2) {
  const height = rows.length * scale;
  const width = Math.max(...rows.map(row => row.length)) * scale;
  const pixels = new Uint8Array(width * height).fill(255);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === ".") continue;
      const index = Number(ch);
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) pixels[(y * scale + sy) * width + x * scale + sx] = index;
    }
  });
  return { width, height, pixels };
}
const ITEM_SPRITES = Object.fromEntries(Object.entries(ICON_ROWS_8).map(([name, rows]) => [name, rowsToSprite(rows, 2)]));
const UI_SPRITES = Object.fromEntries(Object.entries(UI_ROWS_8).map(([name, rows]) => [name, rowsToSprite(rows, 2)]));

function makeCharacterSprite(kind) {
  const width = 32, height = 48;
  const pixels = new Uint8Array(width * height).fill(255);
  const set = (x, y, color) => { if (x >= 0 && x < width && y >= 0 && y < height) pixels[y * width + x] = color; };
  const rect = (x, y, w, h, color) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, color); };
  const ellipse = (cx, cy, rx, ry, color) => { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (((x - cx) ** 2) / (rx * rx) + ((y - cy) ** 2) / (ry * ry) <= 1) set(x, y, color); };
  const line = (x1, y1, x2, y2, color) => { const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (let i = 0; i <= steps; i++) set(Math.round(x1 + (x2 - x1) * i / steps), Math.round(y1 + (y2 - y1) * i / steps), color); };
  const human = kind < 4;
  if (human) {
    // Boots, coat, shoulders, neck and head form the four-person silhouette set.
    rect(8, 39, 6, 7, PAL.coal); rect(19, 39, 6, 7, PAL.coal);
    rect(9, 33, 5, 7, PAL.bone); rect(19, 33, 5, 7, PAL.bone);
    rect(7, 20, 18, 16, [PAL.teal, PAL.bruised, PAL.slate, PAL.bone][kind]);
    rect(5, 23, 4, 13, [PAL.teal, PAL.bruised, PAL.slate, PAL.bone][kind]);
    rect(23, 23, 4, 13, [PAL.teal, PAL.bruised, PAL.slate, PAL.bone][kind]);
    rect(13, 15, 6, 7, PAL.tan);
    ellipse(16, 11, 7, 8, PAL.tan);
    const hair = [PAL.coal, PAL.plum, PAL.coal, PAL.ash][kind];
    rect(9, 4, 14, 5, hair); rect(8, 7, 4, 8, hair); rect(20, 7, 4, 7, hair);
    if (kind === 0) { rect(7, 14, 3, 11, PAL.coal); rect(23, 17, 3, 12, PAL.amber); rect(24, 15, 2, 3, PAL.candle); }
    if (kind === 1) { rect(5, 8, 4, 17, PAL.bone); rect(21, 6, 4, 12, PAL.bruised); }
    if (kind === 2) { rect(8, 6, 16, 2, PAL.coal); rect(11, 16, 10, 2, PAL.ash); rect(26, 24, 3, 7, PAL.teal); }
    if (kind === 3) { rect(9, 4, 14, 4, PAL.bone); rect(9, 20, 14, 4, PAL.ash); rect(13, 8, 6, 2, PAL.coal); }
    // A few face pixels make the silhouette readable at 4x and above.
    set(13, 12, PAL.night); set(19, 12, PAL.night); set(16, 15, PAL.rust);
  } else if (kind === 4) {
    // The Brine Witness: narrow, tide-wet body with a hollow face and hanging tendrils.
    ellipse(16, 11, 7, 10, PAL.paleSea); rect(10, 15, 12, 21, PAL.seaGlass);
    rect(12, 28, 3, 17, PAL.deepWater); rect(18, 28, 3, 18, PAL.deepWater);
    rect(7, 21, 4, 16, PAL.teal); rect(22, 19, 4, 18, PAL.teal);
    rect(12, 8, 3, 3, PAL.night); rect(18, 8, 3, 3, PAL.night);
    rect(14, 14, 5, 2, PAL.night); line(11, 34, 7, 43, PAL.paleSea); line(22, 34, 26, 44, PAL.paleSea);
    set(16, 4, PAL.ash); set(17, 3, PAL.ash);
  } else {
    // The Bellwether: a tall net-wrapped shape with rusted chime silhouettes.
    rect(12, 4, 9, 7, PAL.rust); rect(10, 10, 13, 27, PAL.ash); rect(8, 15, 3, 19, PAL.slate); rect(22, 14, 3, 20, PAL.slate);
    rect(12, 36, 4, 10, PAL.coal); rect(19, 36, 4, 10, PAL.coal);
    rect(13, 12, 2, 2, PAL.night); rect(18, 12, 2, 2, PAL.night);
    line(9, 18, 23, 31, PAL.paleSea); line(23, 18, 9, 31, PAL.paleSea);
    rect(5, 23, 3, 5, PAL.amber); rect(25, 26, 3, 6, PAL.amber); rect(14, 40, 3, 4, PAL.blood);
    line(16, 2, 16, 0, PAL.amber); line(7, 8, 3, 3, PAL.amber); line(24, 8, 28, 3, PAL.amber);
  }
  return { width, height, pixels };
}
const CHARACTER_SPRITES = Array.from({ length: 6 }, (_, index) => makeCharacterSprite(index));
const SPRITE_CACHE = new WeakMap();
function drawIndexedSprite(ctx, sprite, x, y, scale = 1) {
  let canvas = SPRITE_CACHE.get(sprite.pixels);
  if (!canvas) {
    canvas = document.createElement("canvas"); canvas.width = sprite.width; canvas.height = sprite.height;
    const off = canvas.getContext("2d", { alpha: true });
    const imageData = off.createImageData(sprite.width, sprite.height);
    for (let i = 0; i < sprite.pixels.length; i++) {
      const paletteIndex = sprite.pixels[i];
      const p = i * 4;
      if (paletteIndex === 255) { imageData.data[p + 3] = 0; continue; }
      const hex = PALETTE[paletteIndex];
      imageData.data[p] = parseInt(hex.slice(1, 3), 16);
      imageData.data[p + 1] = parseInt(hex.slice(3, 5), 16);
      imageData.data[p + 2] = parseInt(hex.slice(5, 7), 16);
      imageData.data[p + 3] = 255;
    }
    off.putImageData(imageData, 0, 0);
    SPRITE_CACHE.set(sprite.pixels, canvas);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, Math.round(x), Math.round(y), sprite.width * scale, sprite.height * scale);
}
function fitCanvas(canvas, width, height) {
  if (!canvas) return null;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/* ------------------------------------------------------------
   CORE ART: hero scene, map, locations, gallery and trailer.
   These are procedural placeholder illustrations, not stock art.
   ------------------------------------------------------------ */
function fillRect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function lineRect(ctx, x, y, w, h, color, lineWidth = 1) { ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.strokeRect(x, y, w, h); }
function drawDither(ctx, x, y, w, h, a, b, size = 3) {
  for (let yy = y; yy < y + h; yy += size) for (let xx = x; xx < x + w; xx += size) {
    if (((xx / size) + (yy / size)) % 2 === 0) fillRect(ctx, xx, yy, size, size, a);
    else fillRect(ctx, xx, yy, size, size, b);
  }
}
function drawHeroScene(offsetX = 0, offsetY = 0) {
  const canvas = $("#hero-scene"); if (!canvas) return;
  const ctx = fitCanvas(canvas, 480, 270); const ox = Math.round(offsetX), oy = Math.round(offsetY);
  const layers = ASSET_PATHS.heroLayers.map(path => ASSET_IMAGES[path]);
  if (layers.every(Boolean)) {
    ctx.clearRect(0, 0, 480, 270);
    layers.forEach((image, index) => ctx.drawImage(image, Math.round(ox / (index + 1)), Math.round(oy / (index + 1)), 480, 270));
    return;
  }
  if (ASSET_IMAGES[ASSET_PATHS.heroKeyArt]) {
    ctx.clearRect(0, 0, 480, 270); ctx.drawImage(ASSET_IMAGES[ASSET_PATHS.heroKeyArt], 0, 0, 480, 270); return;
  }
  fillRect(ctx, 0, 0, 480, 270, PALETTE[22]);
  // Far sky and cold moon.
  fillRect(ctx, 0, 0, 480, 112, PALETTE[7]);
  drawDither(ctx, 0, 62, 480, 65, "rgba(25,19,19,.15)", "rgba(168,138,112,.1)", 4);
  fillRect(ctx, 366 + ox * .2, 28 + oy * .2, 22, 22, PALETTE[17]);
  fillRect(ctx, 370 + ox * .2, 24 + oy * .2, 22, 4, PALETTE[18]);
  fillRect(ctx, 384 + ox * .2, 42 + oy * .2, 8, 8, PALETTE[7]);
  // Distant cliffs and parish roofline.
  const far = [[0,98,54,45],[44,87,38,56],[83,101,57,42],[146,82,44,61],[198,95,36,48],[231,78,62,65],[311,93,40,50],[360,83,58,60],[423,103,57,40]];
  far.forEach((r, i) => { fillRect(ctx, r[0] + ox * .35, r[1] + oy * .35, r[2], r[3], i % 2 ? PALETTE[6] : PALETTE[12]); fillRect(ctx, r[0] + ox * .35 + 7, r[1] + 10 + oy * .35, 4, 5, i % 3 ? PALETTE[3] : PALETTE[2]); });
  // Parish spire and bell tower.
  fillRect(ctx, 241 + ox * .45, 42 + oy * .45, 15, 76, PALETTE[6]);
  fillRect(ctx, 237 + ox * .45, 40 + oy * .45, 23, 8, PALETTE[14]);
  for (let i = 0; i < 5; i++) fillRect(ctx, 243 + ox * .45, 53 + i * 11 + oy * .45, 10, 2, PALETTE[9]);
  fillRect(ctx, 247 + ox * .45, 28 + oy * .45, 3, 15, PALETTE[14]);
  // Quay sheds and lamp posts.
  const houses = [[15,144,59,66],[82,133,50,77],[144,148,68,62],[319,142,60,68],[395,132,65,78]];
  houses.forEach((r, i) => {
    fillRect(ctx, r[0] + ox, r[1] + oy, r[2], r[3], i % 2 ? PALETTE[8] : PALETTE[6]);
    fillRect(ctx, r[0] - 4 + ox, r[1] - 9 + oy, r[2] + 8, 11, PALETTE[12]);
    fillRect(ctx, r[0] + 10 + ox, r[1] + 21 + oy, 9, 14, PALETTE[3]);
    fillRect(ctx, r[0] + 34 + ox, r[1] + 21 + oy, 8, 14, PALETTE[4]);
  });
  // Ground, timber pier, water and tide edge.
  fillRect(ctx, 0, 204, 480, 66, PALETTE[6]);
  fillRect(ctx, 0, 218, 480, 52, PALETTE[22]);
  for (let i = 0; i < 36; i++) {
    const x = (i * 37 + (i % 5) * 11) % 480;
    const y = 222 + (i * 17) % 43;
    fillRect(ctx, x, y, 8 + (i % 4) * 3, 1 + (i % 2), i % 3 ? PALETTE[23] : PALETTE[10]);
  }
  fillRect(ctx, 178 + ox, 190 + oy, 125, 6, PALETTE[14]);
  fillRect(ctx, 193 + ox, 196 + oy, 6, 48, PALETTE[15]);
  fillRect(ctx, 280 + ox, 196 + oy, 6, 48, PALETTE[15]);
  // Foreground rope, reeds and tide grass.
  for (let i = 0; i < 17; i++) {
    const x = (i * 31 + 3) % 480;
    const h = 12 + (i * 7) % 25;
    fillRect(ctx, x + ox * 1.5, 270 - h, 2, h, i % 2 ? PALETTE[19] : PALETTE[20]);
    fillRect(ctx, x - 3 + ox * 1.5, 270 - h, 5, 2, PALETTE[20]);
  }
  // Tidemark symbol on a post.
  fillRect(ctx, 68 + ox, 174 + oy, 3, 18, PALETTE[17]);
  fillRect(ctx, 62 + ox, 172 + oy, 15, 3, PALETTE[17]);
  fillRect(ctx, 64 + ox, 178 + oy, 3, 7, PALETTE[2]); fillRect(ctx, 71 + ox, 178 + oy, 3, 7, PALETTE[2]);
  // Pixel fog bands.
  for (let i = 0; i < 20; i++) {
    const x = (i * 29 + 12) % 480, y = 178 + (i % 4) * 12;
    fillRect(ctx, x, y, 22 + (i % 3) * 8, 3, i % 2 ? "rgba(177,157,138,.22)" : "rgba(58,76,76,.28)");
  }
}
let heroPointer = { x: 240, y: 130, active: false };
let heroParallax = { x: 0, y: 0 };
function drawLanternOverlay() {
  const canvas = $("#hero-lantern"); if (!canvas) return;
  const ctx = fitCanvas(canvas, 480, 270);
  ctx.clearRect(0, 0, 480, 270);
  fillRect(ctx, 0, 0, 480, 270, "rgba(25,19,19,.48)");
  ctx.globalCompositeOperation = "destination-out";
  const cx = Math.round(heroPointer.x / 4) * 4, cy = Math.round(heroPointer.y / 4) * 4;
  for (let y = -48; y <= 48; y += 4) for (let x = -64; x <= 64; x += 4) {
    const distance = (x * x) / (64 * 64) + (y * y) / (48 * 48);
    if (distance < 1) {
      ctx.globalAlpha = distance < .55 ? .95 : .55;
      fillRect(ctx, cx + x, cy + y, 4, 4, "#ffffff");
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  // A sparse amber dither rim, not a smooth glow.
  for (let i = 0; i < 28; i++) {
    const angle = i * Math.PI * 2 / 28;
    const x = Math.round((cx + Math.cos(angle) * 66) / 4) * 4;
    const y = Math.round((cy + Math.sin(angle) * 50) / 4) * 4;
    fillRect(ctx, x, y, 2, 2, "rgba(215,153,106,.35)");
  }
}
const rain = Array.from({ length: 95 }, () => ({ x: Math.random() * 480, y: Math.random() * 270, speed: 1 + Math.random() * 2, length: 2 + rand(0, 4) }));
let weatherFrame = 0;
function drawHeroWeather(animate = true) {
  const canvas = $("#hero-weather"); if (!canvas) return;
  const ctx = fitCanvas(canvas, 480, 270);
  ctx.clearRect(0, 0, 480, 270);
  rain.forEach((drop, i) => {
    const drift = animate ? weatherFrame * .15 : 0;
    const x = Math.round((drop.x + drift + 480) % 480), y = Math.round((drop.y + (animate ? weatherFrame * drop.speed : 0)) % 270);
    fillRect(ctx, x, y, 1, drop.length, i % 4 ? "rgba(177,157,138,.35)" : "rgba(215,153,106,.22)");
  });
  for (let i = 0; i < 17; i++) {
    const x = (i * 43 + (animate ? weatherFrame * (i % 2 ? .12 : -.08) : 0) + 480) % 480;
    const y = 166 + (i % 5) * 16;
    fillRect(ctx, Math.round(x / 4) * 4, y, 18 + (i % 3) * 7, 2, "rgba(177,157,138,.15)");
  }
}
function initHero() {
  drawHeroScene(); drawLanternOverlay(); drawHeroWeather(false);
  ASSET_PATHS.heroLayers.forEach(path => loadOptionalAsset(path, () => drawHeroScene()));
  loadOptionalAsset(ASSET_PATHS.heroKeyArt, () => drawHeroScene());
  loadOptionalAsset(ASSET_PATHS.logo, () => {
    const image = $("#wordmark-image"); image.src = ASSET_PATHS.logo; image.hidden = false; $("#hero-title").hidden = true;
  });
  const hero = $(".hero");
  if (REDUCED_MOTION) return; // Keep the lantern and parallax static for reduced-motion users.
  hero?.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    const rect = hero.getBoundingClientRect();
    const pointerX = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const pointerY = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    heroPointer.x = Math.round(pointerX * 480); heroPointer.y = Math.round(pointerY * 270);
    heroParallax.x = Math.round((pointerX - .5) * 12); heroParallax.y = Math.round((pointerY - .5) * 6);
    heroPointer.active = true; drawHeroScene(heroParallax.x, heroParallax.y); drawLanternOverlay();
  });
  hero?.addEventListener("pointerleave", () => { heroPointer.x = 240; heroPointer.y = 130; heroParallax.x = 0; heroParallax.y = 0; heroPointer.active = false; drawHeroScene(0, 0); drawLanternOverlay(); });
  if (!REDUCED_MOTION) {
    const animate = () => { weatherFrame += 1; drawHeroWeather(true); requestAnimationFrame(animate); };
    requestAnimationFrame(animate);
  }
}

const CHARACTERS = [
  { name: "MARA VENN", type: "HUMAN / SURVEY RUNNER", role: "Coastline scout / lantern bearer", bio: "Mara wears a weather-beaten teal oilskin, a pale scarf, and a cross-body survey satchel. She reads the tide by what it leaves behind and carries the only lantern that still burns without a wick.", quote: "“If the map changes, mark the ground. If the ground changes… keep moving.”", stats: { NERVE: 4, SPEED: 4, LISTEN: 3, LIGHT: 5 } },
  { name: "EDDA QUILL", type: "HUMAN / FERRY KEEPER", role: "Ferry keeper / flare runner", bio: "Edda's copper braid, mustard sleeves, and patched cream apron are familiar on both sides of the inlet. She ferried the last families out, then returned with a flare and a list of passengers that keeps growing.", quote: "“The boat only takes what the tide gives back.”", stats: { NERVE: 3, SPEED: 4, LISTEN: 4, LIGHT: 3 } },
  { name: "OREN PIKE", type: "HUMAN / BREAKWATER RIGGER", role: "Salvage hand / rope and rigging specialist", bio: "Oren is a broad-shouldered breakwater rigger with a dark beard, rust-red work shirt, heavy harness, and a coil of tarred rope. He knows which structures will hold—and which have started leaning toward the sea.", quote: "“Nothing stays fixed here. Tie it twice, then listen.”", stats: { NERVE: 4, SPEED: 2, LISTEN: 3, LIGHT: 2 } },
  { name: "SISTER VALE", type: "HUMAN / PARISH LISTENER", role: "Keeper of names / radio operator", bio: "Vale hides her silver hair beneath a plum hood and carries a brass field receiver against her chest. She stayed behind to record the names of the missing, but the radio now answers before she speaks.", quote: "“Don't call it a miracle just because it won't explain itself.”", stats: { NERVE: 5, SPEED: 2, LISTEN: 5, LIGHT: 3 } },
  { name: "THE BRINE WITNESS", type: "ENTITY / SHORELINE MIMIC", role: "Voice-lure / shoreline mimic", bio: "A narrow figure wrapped in pale, salt-stiff cloth, with a face that is only a pocket of darkness and two distant amber points. It repeats the last voice it heard and waits for an answer; its reflection arrives a fraction too late.", quote: "“Mara? You left the light on.”", stats: { NERVE: 5, SPEED: 2, LISTEN: 5, LIGHT: 1 } },
  { name: "THE BELLWETHER", type: "ENTITY / SUBTERRANEAN HERALD", role: "Sound-tracker / keeper of the lower tunnels", bio: "A towering guardian assembled from soaked timber, netting, barnacles, and rusted chimes. A cracked bronze bell crowns its frame; it follows metal, hurried steps, and every sound made by someone trying not to be heard.", quote: "“...”", stats: { NERVE: 5, SPEED: 4, LISTEN: 5, LIGHT: 1 } }
];
function drawCharacterPortrait(index) {
  const portrait = $("#character-portrait");
  if (!portrait) return;
  const character = CHARACTERS[index];
  const portraitPath = ASSET_PATHS.characters[index].portrait;
  portrait.src = portraitPath;
  portrait.alt = `${character.name} character artwork`; 
  refreshUserArtSlot(portrait);
  portrait.dataset.character = String(index);
}
function renderCharacter(index) {
  const character = CHARACTERS[index];
  const details = $(".character-console__details");
  details?.classList.add("is-changing");
  drawCharacterPortrait(index);
  $("#character-type").textContent = character.type;
  $("#character-index").textContent = `${String(index + 1).padStart(2, "0")} — 06`;
  $("#character-name").textContent = character.name;
  $("#character-role").textContent = character.role;
  $("#character-bio").textContent = character.bio;
  $("#character-quote").textContent = character.quote;
  $("#portrait-label").textContent = `SUBJECT ${String(index + 1).padStart(2, "0")} / ${character.name}`;
  const stats = $("#character-stats"); stats.replaceChildren();
  Object.entries(character.stats).forEach(([name, value]) => {
    const row = document.createElement("div"); row.className = "stat-row";
    const label = document.createElement("span"); label.textContent = name;
    const track = document.createElement("span"); track.className = "stat-track";
    for (let i = 0; i < 5; i++) { const bar = document.createElement("i"); if (i < value) bar.className = "is-lit"; track.append(bar); }
    const number = document.createElement("strong"); number.textContent = `${value}/5`;
    row.append(label, track, number); stats.append(row);
  });
  $$(".character-chip").forEach((button, i) => {
    button.classList.toggle("is-selected", i === index);
    button.setAttribute("aria-pressed", String(i === index));
  });
  window.setTimeout(() => details?.classList.remove("is-changing"), 120);
}
function drawCharacterSpriteCanvas(canvas, index) {
  const ctx = fitCanvas(canvas, 32, 48); ctx.clearRect(0, 0, 32, 48);
  const spritePath = ASSET_PATHS.characters[index].sprite;
  const portraitPath = ASSET_PATHS.characters[index].portrait;
  if (ASSET_IMAGES[spritePath]) { ctx.drawImage(ASSET_IMAGES[spritePath], 0, 0, 32, 48); return; }
  if (ASSET_IMAGES[portraitPath]) { ctx.drawImage(ASSET_IMAGES[portraitPath], 0, 0, 32, 48); return; }
  drawIndexedSprite(ctx, CHARACTER_SPRITES[index], 0, 0, 1);
  loadOptionalAsset(spritePath, () => drawCharacterSpriteCanvas(canvas, index));
  loadOptionalAsset(portraitPath, () => drawCharacterSpriteCanvas(canvas, index));
}
function initCharacters() {
  $$(".character-chip").forEach((button, index) => {
    const image = button.querySelector("img");
    if (image) {
      image.src = ASSET_PATHS.characters[index].portrait;
      image.alt = "";
    }
    button.addEventListener("click", () => renderCharacter(index));
  });
  renderCharacter(0);
}

const LOCATIONS = [
  { id: "NR / 01", zone: "WESTERN BREAKWATER", name: "LANTERN QUAY", desc: "A row of shuttered fish houses and leaning signal posts. The last safe landing—provided you arrive before the second bell.", danger: 2, icon: "lantern" },
  { id: "NR / 02", zone: "PARISH RIDGE", name: "SALTGLASS PARISH", desc: "A chapel built from salt-dark stone. Its bell tower is empty, but every window trembles when the buried bell rings.", danger: 3, icon: "bell" },
  { id: "NR / 03", zone: "EASTERN INDUSTRIAL", name: "THE DROWNED WORKS", desc: "A cannery and pumping station joined by rusted catwalks. The machinery still turns when no power is running.", danger: 4, icon: "fuse" },
  { id: "NR / 04", zone: "NORTH MARSH", name: "WICKER MARSH", desc: "A reed maze that rearranges in the fog. The old footpath is marked with bells; some now ring from below the mud.", danger: 3, icon: "tide" },
  { id: "NR / 05", zone: "LOWER DISTRICT", name: "LOW CHOIR TUNNELS", desc: "Flooded salt passages beneath the town. Sound travels farther than light, and the walls carry fresh scratches at shoulder height.", danger: 5, icon: "radio" },
  { id: "NR / 06", zone: "OUTER SHOAL", name: "THE LISTENING SHOAL", desc: "A crescent of black rock exposed only at the lowest tide. Every pebble is smooth, every pool is still, and none reflects the moon.", danger: 4, icon: "shard" }
];
function renderLocation(index) {
  const selectedIndex = Number(index);
  if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= LOCATIONS.length) return;
  const item = LOCATIONS[selectedIndex];
  const locationId = $("#location-id");
  const locationZone = $("#location-zone");
  const locationName = $("#location-name");
  const locationDescription = $("#location-description");
  const locationDanger = $("#location-danger");
  if (!locationId || !locationZone || !locationName || !locationDescription || !locationDanger) return;

  locationId.textContent = item.id;
  locationZone.textContent = item.zone;
  locationName.textContent = item.name;
  locationDescription.textContent = item.desc;
  locationDanger.textContent = `${String(item.danger).padStart(2, "0")} / 05`;

  const instruction = $("#map-instruction");
  if (instruction) instruction.textContent = `INSPECTING / ${String(selectedIndex + 1).padStart(2, "0")} — ${item.name}`;

  const danger = $("#danger-bars");
  if (danger) {
    danger.setAttribute("aria-label", `Danger level ${item.danger} out of 5`);
    $$("i", danger).forEach((bar, i) => bar.classList.toggle("is-lit", i < item.danger));
  }

  const iconCanvas = $("#location-icon");
  const ctx = fitCanvas(iconCanvas, 64, 64);
  if (ctx) {
    fillRect(ctx, 0, 0, 64, 64, PALETTE[6]);
    drawIndexedSprite(ctx, ITEM_SPRITES[item.icon] || UI_SPRITES[item.icon] || ITEM_SPRITES.map, 16, 16, 2);
  }

  $$(".map-marker").forEach(marker => {
    const isSelected = Number(marker.dataset.location) === selectedIndex;
    marker.classList.toggle("is-current", isSelected);
    marker.setAttribute("aria-pressed", String(isSelected));
  });
}
function initMap() {
  const map = $("#world-map");
  if (!map) return;
  const mapImage = $("#world-map-image");
  if (mapImage) {
    refreshUserArtSlot(mapImage);
    mapImage.addEventListener("load", () => refreshUserArtSlot(mapImage));
    mapImage.addEventListener("error", () => refreshUserArtSlot(mapImage));
  }
  const markers = $$(".map-marker[data-location]", map);
  markers.forEach(marker => {
    marker.addEventListener("click", () => renderLocation(marker.dataset.location));
  });
  const initialMarker = markers.find(marker => marker.classList.contains("is-current")) || markers[0];
  renderLocation(initialMarker ? initialMarker.dataset.location : 0);
}

const GALLERY = [
  { title: "THE LAST LIGHT / LANTERN QUAY", key: "quay", category: "backgrounds" },
  { title: "MARA VENN / SURVEY RUNNER", key: "mara", category: "characters", imagePath: "assets/img/characters/portraits/mara-venn.png" },
  { title: "LOWWATER CHART / RECOVERED", key: "chart", category: "maps", imagePath: "assets/img/maps/nacre-reach-map.png" },
  { title: "THE BRINE WITNESS / SHORELINE", key: "witness", category: "concept", imagePath: "assets/img/characters/portraits/brine-witness.png" },
  { title: "SALTGLASS PARISH / 23:08", key: "parish", category: "backgrounds" },
  { title: "EDDA QUILL / FERRY KEEPER", key: "edda", category: "characters", imagePath: "assets/img/characters/portraits/edda-quill.png" },
  { title: "THE DROWNED WORKS / EAST", key: "works", category: "maps", imagePath: "assets/img/maps/drowned-works-map.png" },
  { title: "THE BELLWETHER / LOWER TUNNEL", key: "bellwether", category: "concept", imagePath: "assets/img/characters/portraits/bellwether.png" },
  { title: "WICKER MARSH / HIGH FOG", key: "marsh", category: "backgrounds" },
  { title: "OREN PIKE / SIGNAL ROOM", key: "oren", category: "characters", imagePath: "assets/img/characters/portraits/oren-pike.png" },
  { title: "SISTER VALE / PARISH LISTENER", key: "sister-vale", category: "characters", imagePath: "assets/img/characters/portraits/sister-vale.png" },
  { title: "THE LISTENING SHOAL / LOW TIDE", key: "shoal", category: "backgrounds" }
];
function drawPixelLandscape(ctx, index, width = 320, height = 180) {
  const w = width, h = height;
  const sky = [PAL.storm, PAL.deepWater, PAL.plum, PAL.coal][index % 4];
  fillRect(ctx, 0, 0, w, h, PALETTE[sky]);
  drawDither(ctx, 0, 0, w, h, "rgba(237,234,216,.05)", "rgba(0,0,0,.08)", 4);
  // Moon and static star points.
  fillRect(ctx, w - 66 - (index % 3) * 18, 18 + (index % 2) * 13, 13, 13, PALETTE[17]);
  for (let i = 0; i < 16; i++) fillRect(ctx, (i * 47 + index * 19) % w, (i * 23 + 9) % 68, 2, 2, PALETTE[i % 4 ? 11 : 3]);
  if (index % 3 === 1) {
    // Industrial and parish silhouette.
    for (let i = 0; i < 7; i++) { const x = i * 48 - 8; fillRect(ctx, x, 76 + (i % 2) * 10, 43, 78, PALETTE[6]); fillRect(ctx, x - 3, 70 + (i % 2) * 10, 49, 8, PALETTE[12]); fillRect(ctx, x + 15, 97, 5, 12, PALETTE[3]); }
    fillRect(ctx, 153, 30, 12, 93, PALETTE[6]); fillRect(ctx, 148, 27, 22, 7, PALETTE[14]);
  } else if (index % 3 === 2) {
    // Marsh reeds and skeletal tree shapes.
    fillRect(ctx, 0, 130, w, 50, PALETTE[19]);
    for (let i = 0; i < 30; i++) { const x = (i * 19) % w; const height = 26 + (i * 7) % 65; fillRect(ctx, x, 140 - height, 2, height + 40, PALETTE[i % 2 ? 20 : 21]); fillRect(ctx, x - 4, 140 - height, 9, 2, PALETTE[20]); }
    fillRect(ctx, 235, 46, 3, 75, PALETTE[14]); fillRect(ctx, 221, 56, 31, 3, PALETTE[14]);
  } else {
    // Quay rooftops, pier and lamps.
    for (let i = 0; i < 5; i++) { const x = i * 65 - 5; fillRect(ctx, x, 90 + (i % 2) * 15, 57, 62, PALETTE[8]); fillRect(ctx, x - 4, 82 + (i % 2) * 15, 65, 10, PALETTE[12]); fillRect(ctx, x + 12, 111, 8, 12, PALETTE[3]); }
    fillRect(ctx, 58, 143, 205, 5, PALETTE[14]); fillRect(ctx, 73, 148, 4, 32, PALETTE[15]); fillRect(ctx, 241, 148, 4, 32, PALETTE[15]);
  }
  fillRect(ctx, 0, 152, w, 28, PALETTE[22]);
  for (let i = 0; i < 26; i++) fillRect(ctx, (i * 31 + 5) % w, 158 + (i * 7) % 18, 8 + (i % 4) * 3, 1, PALETTE[i % 3 ? 23 : 10]);
  // Foreground frame and film registration ticks.
  fillRect(ctx, 0, 0, w, 3, "rgba(0,0,0,.7)"); fillRect(ctx, 0, h - 3, w, 3, "rgba(0,0,0,.7)");
  for (let x = 8; x < w; x += 32) fillRect(ctx, x, 6, 1, 2, "rgba(237,234,216,.25)");
}
function drawGalleryArt(ctx, index) {
  ctx.clearRect(0, 0, 320, 180);
  const galleryPath = ASSET_PATHS.gallery[index];
  if (ASSET_IMAGES[galleryPath]) { ctx.drawImage(ASSET_IMAGES[galleryPath], 0, 0, 320, 180); return; }
  if ([0, 4, 6, 8, 11].includes(index)) {
    drawPixelLandscape(ctx, [0, 1, 2, 3, 0][[0,4,6,8,11].indexOf(index)]);
  } else if ([1, 5, 9].includes(index)) {
    const character = index === 1 ? 0 : index === 5 ? 1 : 2;
    const portraitPath = ASSET_PATHS.characters[character].portrait;
    fillRect(ctx, 0, 0, 320, 180, PALETTE[[22, 12, 7][character]]);
    drawDither(ctx, 0, 0, 320, 180, "rgba(237,234,216,.05)", "rgba(0,0,0,.1)", 4);
    fillRect(ctx, 45 + character * 24, 8, 105, 164, "rgba(25,19,19,.28)");
    if (ASSET_IMAGES[portraitPath]) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(ASSET_IMAGES[portraitPath], 60 + character * 24, 5, 82, 164);
    } else {
      drawIndexedSprite(ctx, CHARACTER_SPRITES[character], 79 + character * 24, 14, 3);
      loadOptionalAsset(portraitPath, () => {
        // Repaint any visible thumbnail once its portrait file is available.
        $$("[data-gallery-canvas]").forEach(canvas => {
          if (Number(canvas.dataset.galleryCanvas) === index) {
            canvas.dataset.painted = "false";
            drawGalleryArt(canvas.getContext("2d"), index);
            canvas.dataset.painted = "true";
          }
        });
      });
    }
    fillRect(ctx, 203, 34, 80, 3, "rgba(215,153,106,.7)"); fillRect(ctx, 203, 47, 57, 3, "rgba(237,234,216,.3)");
    for (let i = 0; i < 8; i++) fillRect(ctx, 203, 62 + i * 9, 38 + (i % 3) * 13, 2, "rgba(237,234,216,.22)");
  } else if (index === 2) {
    fillRect(ctx, 0, 0, 320, 180, PALETTE[15]);
    fillRect(ctx, 16, 12, 288, 156, PALETTE[17]);
    drawDither(ctx, 20, 16, 280, 148, "rgba(85,52,70,.12)", "rgba(95,71,53,.11)", 4);
    ctx.strokeStyle = PALETTE[14]; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.moveTo(48, 120); ctx.lineTo(101, 70); ctx.lineTo(150, 88); ctx.lineTo(228, 35); ctx.lineTo(266, 102); ctx.stroke(); ctx.setLineDash([]);
    [[48,120],[101,70],[150,88],[228,35],[266,102]].forEach(([x,y]) => { fillRect(ctx, x - 3, y - 3, 6, 6, PALETTE[2]); });
    for (let i = 0; i < 12; i++) fillRect(ctx, 28 + i * 22, 146, 1, 12, PALETTE[14]);
  } else if (index === 3 || index === 7) {
    fillRect(ctx, 0, 0, 320, 180, PALETTE[22]);
    drawDither(ctx, 0, 0, 320, 180, "rgba(177,157,138,.13)", "rgba(25,19,19,.12)", 4);
    drawIndexedSprite(ctx, CHARACTER_SPRITES[index === 3 ? 4 : 5], 112, 13, 3);
    for (let i = 0; i < 7; i++) fillRect(ctx, 30 + i * 42, 145 + (i % 2) * 6, 22, 3, "rgba(177,157,138,.28)");
    fillRect(ctx, 18, 18, 8, 38, PALETTE[3]); fillRect(ctx, 18, 18, 38, 3, PALETTE[3]);
  } else if (index === 10) {
    fillRect(ctx, 0, 0, 320, 180, PALETTE[6]);
    ctx.strokeStyle = PALETTE[3]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(160, 86, 54, 0, Math.PI * 2); ctx.stroke();
    fillRect(ctx, 125, 110, 9, 29, PALETTE[2]); fillRect(ctx, 156, 110, 9, 29, PALETTE[2]); fillRect(ctx, 187, 110, 9, 29, PALETTE[2]);
    drawDither(ctx, 0, 0, 320, 180, "rgba(215,153,106,.06)", "rgba(0,0,0,.12)", 5);
  }
  // Frame edge.
  lineRect(ctx, 4, 4, 312, 172, "rgba(237,234,216,.22)", 1);
}
function initGalleryCanvases() {
  const paint = canvas => {
    if (canvas.dataset.painted === "true") return;
    const index = Number(canvas.dataset.galleryCanvas);
    const ctx = fitCanvas(canvas, 320, 180); drawGalleryArt(ctx, index); canvas.dataset.painted = "true";
    const optionalPath = ASSET_PATHS.gallery[index];
    if (!ASSET_IMAGES[optionalPath] && !ASSET_LOADING.has(optionalPath)) {
      loadOptionalAsset(optionalPath, () => { canvas.dataset.painted = "false"; paint(canvas); });
    }
  };
  const cards = $$("[data-gallery-canvas]");
  if ("IntersectionObserver" in window && !REDUCED_MOTION) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { paint(entry.target); observer.unobserve(entry.target); } }), { rootMargin: "180px" });
    cards.forEach(canvas => observer.observe(canvas));
  } else cards.forEach(paint);
}
let lightboxIndex = 0, lightboxOpen = false, touchStartX = null;
function renderLightbox() {
  const item = GALLERY[lightboxIndex];
  const canvas = $("#lightbox-canvas");
  const imageSlot = $("#lightbox-image-slot");
  const image = $("#lightbox-image");
  if (item.imagePath) {
    canvas.hidden = true;
    imageSlot.hidden = false;
    image.alt = item.title;
    image.src = item.imagePath;
    refreshUserArtSlot(image);
  } else {
    imageSlot.hidden = true;
    canvas.hidden = false;
    const ctx = fitCanvas(canvas, 320, 180); drawGalleryArt(ctx, lightboxIndex);
  }
  $("#lightbox-caption").textContent = item.title;
  $("#lightbox-count").textContent = `${String(lightboxIndex + 1).padStart(2, "0")} / 12`;
}
function openLightbox(index) {
  lightboxIndex = index; lightboxOpen = true; $("#lightbox").hidden = false; renderLightbox(); $("#lightbox-close").focus(); document.body.classList.add("modal-open");
}
function closeLightbox() { if (!lightboxOpen) return; lightboxOpen = false; $("#lightbox").hidden = true; document.body.classList.remove("modal-open"); }
function stepLightbox(amount) { lightboxIndex = (lightboxIndex + amount + GALLERY.length) % GALLERY.length; renderLightbox(); }
function initGallery() {
  initGalleryCanvases();
  $$(".gallery-item").forEach(card => card.addEventListener("click", () => openLightbox(Number(card.dataset.index))));
  $$(".filter-tab").forEach(tab => tab.addEventListener("click", () => {
    const filter = tab.dataset.filter;
    $$(".filter-tab").forEach(item => { const active = item === tab; item.classList.toggle("is-active", active); item.setAttribute("aria-selected", String(active)); });
    $$(".gallery-item").forEach(card => { card.hidden = filter !== "all" && card.dataset.category !== filter; });
  }));
  $("#lightbox-close").addEventListener("click", closeLightbox);
  $("#lightbox-prev").addEventListener("click", () => stepLightbox(-1));
  $("#lightbox-next").addEventListener("click", () => stepLightbox(1));
  $("#lightbox").addEventListener("touchstart", event => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
  $("#lightbox").addEventListener("touchend", event => { if (touchStartX === null) return; const delta = event.changedTouches[0].clientX - touchStartX; if (Math.abs(delta) > 45) stepLightbox(delta > 0 ? -1 : 1); touchStartX = null; }, { passive: true });
}

/* ------------------------------------------------------------
   FIELD MANUAL TABS, ICON CANVASES, PRELOADER AND FAVICON.
   ------------------------------------------------------------ */
function initManual() {
  $$(".manual-tab").forEach(tab => tab.addEventListener("click", () => {
    const key = tab.dataset.manual;
    $$(".manual-tab").forEach(item => { const active = item === tab; item.classList.toggle("is-active", active); item.setAttribute("aria-selected", String(active)); });
    $$("[data-manual-content]").forEach(panel => { panel.hidden = panel.dataset.manualContent !== key; });
  }));
}
function initIconCanvases() {
  $$('canvas[data-icon]').forEach(canvas => {
    const ctx = fitCanvas(canvas, 16, 16); ctx.clearRect(0, 0, 16, 16);
    const key = canvas.dataset.icon;
    const itemIndex = ["lantern", "medkit", "ammo", "key", "crowbar", "sidearm", "salt", "flare", "map", "fuse", "ration", "shard"].indexOf(key);
    const imagePath = itemIndex >= 0 ? ASSET_PATHS.items[itemIndex] : null;
    if (imagePath && ASSET_IMAGES[imagePath]) ctx.drawImage(ASSET_IMAGES[imagePath], 0, 0, 16, 16);
    else {
      const sprite = ITEM_SPRITES[key] || UI_SPRITES[key] || UI_SPRITES.bell;
      drawIndexedSprite(ctx, sprite, 0, 0, 1);
      if (imagePath) loadOptionalAsset(imagePath, () => initIconCanvases());
    }
  });
  $$('canvas[data-character-sprite]').forEach(canvas => {
    drawCharacterSpriteCanvas(canvas, Number(canvas.dataset.characterSprite) || 0);
  });
}
function initPreloaderAndFavicon() {
  const staticCanvas = $("#preloader-canvas");
  const ctx = fitCanvas(staticCanvas, 160, 90);
  fillRect(ctx, 0, 0, 160, 90, PALETTE[6]);
  if (ASSET_IMAGES[ASSET_PATHS.loadingScreen]) ctx.drawImage(ASSET_IMAGES[ASSET_PATHS.loadingScreen], 0, 0, 160, 90);
  else loadOptionalAsset(ASSET_PATHS.loadingScreen, image => { ctx.clearRect(0, 0, 160, 90); ctx.drawImage(image, 0, 0, 160, 90); });
  for (let i = 0; i < 260; i++) fillRect(ctx, rand(0, 159), rand(0, 89), 1 + rand(0, 2), 1, PALETTE[rand(7, 11)]);
  fillRect(ctx, 72, 38, 16, 3, PALETTE[3]); fillRect(ctx, 78, 29, 3, 23, PALETTE[3]);
  const faviconCanvas = document.createElement("canvas"); faviconCanvas.width = 16; faviconCanvas.height = 16;
  const faviconCtx = faviconCanvas.getContext("2d"); faviconCtx.imageSmoothingEnabled = false;
  fillRect(faviconCtx, 0, 0, 16, 16, PALETTE[6]); drawIndexedSprite(faviconCtx, ITEM_SPRITES.shard, 0, 0, 1);
  const favicon = $("#pixel-favicon"); if (favicon) favicon.href = faviconCanvas.toDataURL("image/png");
  window.addEventListener("load", () => window.setTimeout(() => $("#preloader")?.classList.add("is-done"), REDUCED_MOTION ? 0 : 420), { once: true });
  window.setTimeout(() => $("#preloader")?.classList.add("is-done"), 2200);
}
function refreshUserArtSlot(img) {
  if (!img) return;
  const slot = img.closest("[data-image-slot-container]");
  if (!slot) return;
  const hasArt = Boolean(img.complete && img.naturalWidth > 0);
  slot.classList.toggle("has-art", hasArt);
  slot.classList.toggle("is-empty", !hasArt);
}
function initUserArtSlots() {
  $$("img[data-user-art]").forEach(img => {
    img.addEventListener("load", () => refreshUserArtSlot(img));
    img.addEventListener("error", () => refreshUserArtSlot(img));
    refreshUserArtSlot(img);
  });
}

/* ------------------------------------------------------------
   NAVIGATION, REVEALS AND SMALL INTERACTIONS.
   ------------------------------------------------------------ */
function initNavigation() {
  const header = $("#site-header"), menu = $("#primary-nav"), menuButton = $("#menu-toggle");
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 24);
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!expanded));
    menuButton.setAttribute("aria-label", expanded ? "Open navigation" : "Close navigation");
    menu.classList.toggle("is-open", !expanded);
  });
  $$(".nav-link, .nav-download").forEach(link => link.addEventListener("click", () => {
    menu.classList.remove("is-open"); menuButton.setAttribute("aria-expanded", "false"); menuButton.setAttribute("aria-label", "Open navigation");
  }));
  $("#scan-toggle").addEventListener("click", event => {
    const button = event.currentTarget; const enabled = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(enabled)); $("body").classList.toggle("crt-off", !enabled);
    button.querySelector("b").textContent = enabled ? "ON" : "OFF";
  });
  // Active section indicator.
  const sections = $$("main section[id]");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        $$(".nav-link").forEach(link => link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`));
      });
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    sections.forEach(section => observer.observe(section));
  }
}
function initReveals() {
  const items = $$(".reveal");
  if (REDUCED_MOTION || !("IntersectionObserver" in window)) { items.forEach(item => item.classList.add("is-visible")); return; }
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add("is-visible"); observer.unobserve(entry.target); }
  }), { threshold: .12, rootMargin: "0px 0px -30px 0px" });
  items.forEach(item => observer.observe(item));
}
function showToast(message) {
  const toast = $("#toast"); if (!toast) return;
  toast.textContent = message; toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}
function initPlatformAndSocialLinks() {
  $$(".platform-link").forEach(link => link.addEventListener("click", event => { event.preventDefault(); showToast(`${link.dataset.platform}: official store page will be announced before launch.`); }));
  $$("[data-social]").forEach(link => link.addEventListener("click", event => { event.preventDefault(); showToast(`${link.dataset.social}: official channel link has not been published yet.`); }));
}
function initMatureNotice() {
  const notice = $("#mature-notice"); let accepted = false;
  try { accepted = window.localStorage.getItem("mireglass-canticle-mature-notice") === "accepted"; } catch (error) { accepted = false; }
  if (!accepted) notice.hidden = false;
  $("#mature-dismiss").addEventListener("click", () => {
    notice.hidden = true;
    try { window.localStorage.setItem("mireglass-canticle-mature-notice", "accepted"); } catch (error) { /* Storage may be disabled; the notice still dismisses for this visit. */ }
  });
}
function initSignup() {
  const form = $("#signup-form"), input = $("#signup-email"), consent = $("#signup-consent"), message = $("#signup-message");
  form.addEventListener("submit", event => {
    event.preventDefault(); message.classList.remove("is-error", "is-success");
    if (!input.value.trim() || !input.validity.valid) { message.textContent = "Enter a valid email address before transmitting."; message.classList.add("is-error"); input.focus(); return; }
    if (!consent.checked) { message.textContent = "Please confirm that you want development updates."; message.classList.add("is-error"); consent.focus(); return; }
    message.textContent = "Signal received in this preview. No email was sent or stored; connect a mailing service before launch.";
    message.classList.add("is-success"); form.reset();
  });
}

/* ------------------------------------------------------------
   OFFICIAL TRAILER SLOT
   Add assets/video/trailer.mp4; the native HTML5 player handles it.
   ------------------------------------------------------------ */
function initTrailerSlot() {
  const video = $("#official-trailer");
  const placeholder = $("#trailer-placeholder");
  if (!video || !placeholder) return;
  video.addEventListener("loadeddata", () => placeholder.classList.add("is-hidden"));
  video.addEventListener("error", () => placeholder.classList.remove("is-hidden"));
  // A browser that can read the local file hides the placeholder automatically.
  if (video.readyState >= 2) placeholder.classList.add("is-hidden");
}

/* ------------------------------------------------------------
   GLOBAL KEY HANDLING + BOOT.
   ------------------------------------------------------------ */
function initGlobalKeys() {
  document.addEventListener("keydown", event => {
    if (!$("#lightbox").hidden) {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") stepLightbox(-1);
      if (event.key === "ArrowRight") stepLightbox(1);
    }
    if (event.key === "Escape" && $("#primary-nav").classList.contains("is-open")) {
      $("#primary-nav").classList.remove("is-open"); $("#menu-toggle").setAttribute("aria-expanded", "false");
    }
  });
}
function boot() {
  initPreloaderAndFavicon();
  initHero();
  initIconCanvases();
  initCharacters();
  initMap();
  initGallery();
  initManual();
  initNavigation();
  initReveals();
  initMatureNotice();
  initSignup();
  initPlatformAndSocialLinks();
  initUserArtSlots();
  initTrailerSlot();
  initGlobalKeys();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true }); else boot();
