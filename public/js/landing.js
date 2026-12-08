// Landing Page: Logo oben mittig, darunter ein Raster mit durchgehenden Linien: Looks und Intro-Text in den Feldern.
// Kein Suchfeld mehr: die NFC-Chips führen direkt auf die Seite des Stücks (/trace/<look>?point=<piece>).
// Lupe auf den Looks (Hover am Desktop, Halten am Handy).
const LENS_ZOOM = 3;

function applyLens(frame, img, lens, clientX, clientY, isTouch) {
  const rect = frame.getBoundingClientRect();
  if (!img.naturalWidth) return;
  const radius = lens.offsetWidth / 2;

  // object-fit: cover nachrechnen, damit die Lupe exakt den sichtbaren Ausschnitt vergrößert.
  const scale = Math.max(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
  const shownW = img.naturalWidth * scale, shownH = img.naturalHeight * scale;
  const offsetX = (rect.width - shownW) / 2, offsetY = (rect.height - shownH) / 2;

  const x = Math.min(rect.width, Math.max(0, clientX - rect.left));
  const y = Math.min(rect.height, Math.max(0, clientY - rect.top));

  // Die Lupe bleibt im sichtbaren Bildschirmbereich (sonst schneidet sie der Rand ab);
  // vergrößert wird trotzdem genau die Stelle unter dem Finger bzw. der Maus.
  const margin = 6;
  const absLeft = Math.max(margin, Math.min(window.innerWidth - margin - radius * 2, rect.left + x - radius));
  lens.style.left = (absLeft - rect.left) + "px";
  // Am Handy schwebt die Lupe über dem Finger, damit er sie nicht verdeckt.
  lens.style.top = (y - radius - (isTouch ? radius + 30 : 0)) + "px";
  lens.style.backgroundSize = (shownW * LENS_ZOOM) + "px " + (shownH * LENS_ZOOM) + "px";
  lens.style.backgroundPosition = (radius - (x - offsetX) * LENS_ZOOM) + "px " + (radius - (y - offsetY) * LENS_ZOOM) + "px";
  lens.classList.add("on");
  if (isTouch) frame.classList.add("lens-touch");
}

function attachLens(link, frame, img, lens) {
  let timer = null, active = false, suppressClick = false, startX = 0, startY = 0;
  const hide = () => { lens.classList.remove("on"); frame.classList.remove("lens-touch"); };

  frame.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") { applyLens(frame, img, lens, event.clientX, event.clientY, false); return; }
    if (active) applyLens(frame, img, lens, event.clientX, event.clientY, true);
    else if (Math.hypot(event.clientX - startX, event.clientY - startY) > 10) clearTimeout(timer);
  });
  frame.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") hide(); });

  frame.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    startX = event.clientX; startY = event.clientY;
    timer = setTimeout(() => {
      active = true;
      applyLens(frame, img, lens, startX, startY, true);
      if (navigator.vibrate) navigator.vibrate(8);
    }, 350);
  });
  const endTouch = () => {
    clearTimeout(timer);
    if (!active) return;
    active = false;
    hide();
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 400);
  };
  frame.addEventListener("pointerup", endTouch);
  frame.addEventListener("pointercancel", endTouch);

  // Solange die Lupe aktiv ist, darf die Seite nicht mitscrollen.
  frame.addEventListener("touchmove", (event) => { if (active) event.preventDefault(); }, { passive: false });
  frame.addEventListener("contextmenu", (event) => event.preventDefault());
  link.addEventListener("click", (event) => { if (suppressClick) event.preventDefault(); });
}

function buildLook(trace) {
  const link = document.createElement("a");
  link.className = "look";
  link.href = "/trace/" + encodeURIComponent(trace.id);

  const frame = document.createElement("div");
  frame.className = "look-frame";
  if (trace.look_image_url) {
    const img = document.createElement("img");
    img.src = trace.look_image_url;
    img.alt = trace.title;
    img.draggable = false;
    const lens = document.createElement("div");
    lens.className = "lens";
    lens.style.backgroundImage = 'url("' + trace.look_image_url + '")';
    frame.append(img, lens);
    attachLens(link, frame, img, lens);
  } else {
    frame.classList.add("no-image");
    frame.innerText = "No image";
  }

  const parts = splitTitle(trace.title), caption = document.createElement("div");
  caption.className = "look-cap";
  caption.innerHTML = "<span></span><span></span>";
  caption.children[0].textContent = parts.code || "LOOK";
  caption.children[1].textContent = parts.name;
  link.append(frame, caption);
  return link;
}

// Logo als Bild, solange keins hochgeladen ist als Schrift-Platzhalter.
function buildLogo(url, placeholderClass) {
  if (url) {
    const img = document.createElement("img");
    img.className = "logo-img";
    img.src = url;
    img.alt = "TRACES";
    img.draggable = false;
    return img;
  }
  const text = document.createElement("span");
  text.className = placeholderClass;
  text.innerHTML = "TRACES";
  return text;
}

/* ===== Kopf-Logo: Weißraum um die Wortmarke abschneiden und das Logo etwas in die Breite ziehen ===== */
const LOGO_STRETCH = 1.35;
function trimLogo(box, img) {
  const fit = () => {
    try {
      const w = 400, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
      const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, ink = data[i + 3] > 40 && (data[i] + data[i + 1] + data[i + 2]) / 3 < 170;
        if (ink) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return;
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
      const bw = (x1 - x0 + 1) / w, bh = (y1 - y0 + 1) / h;
      box.style.aspectRatio = String((bw * img.naturalWidth * LOGO_STRETCH) / (bh * img.naturalHeight));
      img.style.width = (100 / bw) + "%"; img.style.left = (-x0 / w / bw * 100) + "%";
      img.style.height = (100 / bh) + "%"; img.style.top = (-y0 / h / bh * 100) + "%";
      box.classList.add("trimmed");
      fitArchive();
    } catch (e) { /* fremde Quelle oder kein Canvas: Logo bleibt unbeschnitten */ }
  };
  if (img.complete && img.naturalWidth) fit(); else img.addEventListener("load", fit, { once: true });
}

/* ===== Start-Logo: bildschirmfüllend; Hover vergrößert (Lupe ohne sichtbaren Rand), Klick blendet aus ===== */

function setupSplash(logoUrl) {
  const splash = document.getElementById("splash");
  if (document.documentElement.classList.contains("no-splash")) { splash.remove(); return; }

  const lens = document.getElementById("splashLens");
  document.getElementById("splashBase").append(buildLogo(logoUrl, "logo-placeholder-big"));
  document.getElementById("splashZoom").append(buildLogo(logoUrl, "logo-placeholder-big"));
  document.documentElement.classList.add("splash-open");

  let startX = 0, startY = 0, moved = false;
  const show = (x, y) => {
    splash.style.setProperty("--x", x + "px");
    splash.style.setProperty("--y", y + "px");
    lens.classList.add("on");
  };

  splash.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") { show(event.clientX, event.clientY); return; }
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > 10) moved = true;
    show(event.clientX, event.clientY);
  });
  splash.addEventListener("pointerdown", (event) => {
    startX = event.clientX; startY = event.clientY; moved = false;
    if (event.pointerType !== "mouse") show(event.clientX, event.clientY);
  });
  const hide = () => lens.classList.remove("on");
  splash.addEventListener("pointerleave", hide);
  splash.addEventListener("pointerup", (event) => { if (event.pointerType !== "mouse") hide(); });
  splash.addEventListener("pointercancel", hide);

  function leave() {
    if (splash.classList.contains("leaving")) return;
    splash.classList.add("leaving");
    document.documentElement.classList.remove("splash-open");
    setTimeout(() => splash.remove(), 1000);
  }
  // Ein Wischen am Handy (Lupe bewegen) zählt nicht als Klick.
  splash.addEventListener("click", () => { if (moved) { moved = false; return; } leave(); });
  splash.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); leave(); }
  });
  splash.focus({ preventScroll: true });
}

/* ===== Raster: Looks auf festen Feldern eines 4er-Rasters (am Handy 2er), dazwischen leere Felder ===== */

function splitTitle(title) {
  const match = title.replace(/\s+/g, " ").trim().match(/^(TRCE-\d+)[-\s]+(.+)$/i);
  return match ? { code: match[1].toUpperCase(), name: match[2].replace(/-/g, " ") } : { code: "", name: title };
}

// Raster mit durchgehenden Linien. Breit: 6 Spalten; der Intro-Text steht als ein Block (2 Spalten × 2 Zeilen)
// in Spalte 2–3, die Looks füllen die übrigen Felder (8 Looks = 2 Zeilen). Mittel: 4 Spalten, Textblock in Spalte 2–3.
// Handy: 2 Spalten, die Absätze stehen als ganze Zeile zwischen je 2 Look-Zeilen.
let ARCHIVE = { looks: [], paragraphs: [] };
const colsNow = () => matchMedia("(max-width: 720px)").matches ? 2 : matchMedia("(max-width: 1040px)").matches ? 4 : 6;

function paragraphEl(p) {
  const wrap = document.createElement("div"); wrap.className = "para";
  const label = document.createElement("div"); label.className = "cell-label"; label.textContent = "/" + String(p + 1).padStart(2, "0") + (p === 0 ? " About" : "");
  const text = document.createElement("p"); text.textContent = ARCHIVE.paragraphs[p];
  wrap.append(label, text);
  return wrap;
}
function cellAt(row, col, cls) {
  const box = document.createElement("div");
  box.className = "cell" + (cls ? " " + cls : "");
  box.style.gridRow = String(row + 1); box.style.gridColumn = String(col + 1);
  return box;
}

function renderArchive() {
  const grid = document.getElementById("looks"), cols = colsNow(), looks = ARCHIVE.looks, nPar = ARCHIVE.paragraphs.length;
  const cells = [];
  let rows = 0;
  if (cols === 2) {
    let li = 0, pi = 0, row = 0;
    while (li < looks.length || pi < nPar) {
      if (pi < nPar) { const t = cellAt(row++, 0, "cell-text"); t.style.gridColumn = "1 / -1"; t.append(paragraphEl(pi++)); cells.push(t); }
      for (let k = 0; k < 4 && li < looks.length; k++) {
        const box = cellAt(row, k % 2, "cell-look"); box.append(looks[li++]); cells.push(box);
        if (k % 2 === 1 || li === looks.length) { if (k % 2 === 0) cells.push(cellAt(row, 1)); row++; }
      }
    }
    rows = row;
  } else {
    // Textblock: Spalte 2–3, Zeile 1–2; alle anderen Felder zeilenweise mit Looks, Rest leer.
    const hasText = nPar > 0, inBlock = (r, c) => hasText && r < 2 && (c === 1 || c === 2);
    if (hasText) {
      const block = cellAt(0, 1, "cell-text");
      block.style.gridColumn = "2 / span 2"; block.style.gridRow = "1 / span 2";
      for (let p = 0; p < nPar; p++) block.append(paragraphEl(p));
      cells.push(block);
    }
    let li = 0;
    for (let r = 0; li < looks.length || r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        if (inBlock(r, c)) continue;
        const box = cellAt(r, c, li < looks.length ? "cell-look" : "");
        if (li < looks.length) box.append(looks[li++]);
        cells.push(box);
      }
      rows = r + 1;
    }
  }
  grid.dataset.rows = rows;
  grid.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
  grid.replaceChildren(...cells);
  fitArchive();
}

// Am Desktop passen die ersten zwei Zeilen in den Bildschirm: die Bildbreite richtet sich nach der Höhe, die übrig bleibt.
function fitArchive() {
  const grid = document.getElementById("looks"), rows = Math.min(2, Number(grid.dataset.rows) || 0);
  if (!rows || colsNow() === 2) { grid.style.removeProperty("--fw"); return; }
  const cols = colsNow(), pad = 16, cap = 30;
  const top = grid.getBoundingClientRect().top + scrollY, avail = innerHeight - top - 28;
  const cellW = grid.clientWidth / cols;
  const fromH = avail / rows - cap - 2 * pad - 2, fromW = (cellW - 2 * pad) * 4 / 3;
  const fh = Math.max(150, Math.min(fromH, fromW));
  grid.style.setProperty("--fw", Math.floor(fh * 3 / 4) + "px");
}

async function initLanding() {
  setupThemeToggle(document.getElementById("themeBtn"));
  const [settings, traces] = await Promise.all([api("/api/settings"), api("/api/traces")]);

  setupSplash(settings.logo_url);
  const logo = document.getElementById("logo");
  const headerLogo = buildLogo(settings.logo_url, "logo-placeholder");
  logo.appendChild(headerLogo);
  if (headerLogo.tagName === "IMG") trimLogo(logo, headerLogo);

  if (settings.background_url) {
    const bg = document.getElementById("bg");
    bg.style.backgroundImage = 'url("' + settings.background_url + '")';
    bg.classList.add("has-image");
  }

  ARCHIVE = {
    looks: traces.map(buildLook),
    paragraphs: (settings.intro || "").split(/\n\s*\n|\n/).map(t => t.trim()).filter(Boolean),
  };
  document.getElementById("empty").hidden = traces.length > 0;
  document.getElementById("lookCount").textContent = "/" + String(traces.length).padStart(2, "0") + " looks";
  renderArchive();
  matchMedia("(max-width: 720px)").addEventListener("change", renderArchive);
  matchMedia("(max-width: 1040px)").addEventListener("change", renderArchive);
  addEventListener("resize", fitArchive);
}

initLanding().catch(error => {
  console.error(error);
  document.getElementById("splash").remove();
  document.documentElement.classList.remove("splash-open");
});
