// Detailansicht eines Pieces (Ebene 3): Medien, Datenblatt, Story, Werkstatt-Prozess, Verwandtes, Ort.
// Nutzt T (Look-Daten, trace-main.js) und W (Szene, trace-scene.js).
const TYPE = CATEGORY_LABELS;
const CUBE = '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1"><path d="M13 3l9 5v10l-9 5-9-5V8z"/><path d="M4 8l9 5 9-5M13 13v10"/></svg>';
const TBD = '<span class="tbd">TBD</span>';
const pad = n => String(n).padStart(2, "0");
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const coord = p => Math.abs(p.lat).toFixed(5) + "° " + (p.lat >= 0 ? "N" : "S") + "  " + Math.abs(p.lng).toFixed(5) + "° " + (p.lng >= 0 ? "E" : "W");
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

// Vorschau eines Pieces: erstes Foto, sonst Platzhalter (Scan ohne Foto).
function thumbEl(p) {
  if (p.img) { const i = el("img"); i.decoding = "async"; i.alt = ""; i.src = p.img; return i; }
  return el("div", "ph", "<div>" + CUBE + (p.nModel ? "3D SCAN" : "NO IMAGE") + "</div>");
}

/* ----- Bildansicht: Tippen vergrößert, Wischen verschiebt, nochmal Tippen verkleinert ----- */
const lightboxEl = document.getElementById("lightbox"), lightboxImage = document.getElementById("lightboxImage");
function lightbox(url) { lightboxImage.src = url; lightboxEl.classList.remove("zoomed"); lightboxEl.scrollTo(0, 0); lightboxEl.classList.add("active"); }
function closeLightbox() { lightboxEl.classList.remove("active", "zoomed"); lightboxImage.removeAttribute("src"); }
document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
lightboxImage.addEventListener("click", () => {
  const zoomed = lightboxEl.classList.toggle("zoomed");
  if (zoomed) requestAnimationFrame(() => lightboxEl.scrollTo((lightboxEl.scrollWidth - lightboxEl.clientWidth) / 2, (lightboxEl.scrollHeight - lightboxEl.clientHeight) / 2));
});
lightboxEl.addEventListener("click", event => { if (event.target === lightboxEl && !lightboxEl.classList.contains("zoomed")) closeLightbox(); });

// Startblick aller 3D-Scans: Winkel, Höhe, Abstand (Anteil des Abstands, bei dem alles ins Bild passt).
const MODEL_ORBIT = "0deg 55deg 48%";

/* ----- Werkstatt-Daten (pro Look: gemeinsame unbearbeitete Fotos + eigene Changes) ----- */
const workshopCache = {};
function loadWorkshop(p) {
  if (!workshopCache[p.id]) workshopCache[p.id] = api("/api/points/" + p.id + "/workshop?trace_id=" + encodeURIComponent(T.trace.id)).catch(() => []);
  return workshopCache[p.id];
}

function fillPanel(p) {
  const panel = W.panel; panel.innerHTML = "";
  const block = (html) => { const d = el("div", "blk", html); d.style.animationDelay = (.5 + panel.children.length * .08) + "s"; panel.append(d); return d; };

  // Navigation
  const nav = el("div", "pback blk"), prev = T.points[p.idx - 1], next = T.points[p.idx + 1];
  const button = (text, onclick, off) => { const b = el("button", "btn", text); if (off) b.disabled = true; b.onclick = onclick; return b; };
  nav.append(button("← Pieces", () => go("#")), button("‹", () => go("#p/" + prev.id), !prev), button("›", () => go("#p/" + next.id), !next));
  panel.append(nav);

  // Medien (Etiketten-Scans und Audio erscheinen weiter unten)
  const view = el("div", "pview"), tabs = el("div", "mt"), media = p.media.filter(m => m.kind !== "audio" && m.kind !== "label");
  const show = index => {
    view.innerHTML = ""; const m = media[index];
    [...tabs.children].forEach((b, k) => b.classList.toggle("on", k === index));
    if (!m) { view.innerHTML = '<div class="ph"><div>' + CUBE + "NO MEDIA YET</div></div>"; return; }
    if (m.kind === "image") { const im = el("img"); im.src = m.url; im.alt = m.caption || p.name; im.onclick = () => lightbox(m.url); view.append(im); }
    else if (m.kind === "video") { const v = el("video"); v.src = m.url; v.controls = true; v.playsInline = true; v.preload = "metadata"; Object.assign(v.style, { position: "absolute", inset: 0, width: "100%", height: "100%" }); view.append(v); }
    else {
      const mv = document.createElement("model-viewer");
      // Die Scans zeigen den ganzen Fundort: Kamera deutlich näher und etwas von oben, Drehung und Animationen sofort.
      mv.setAttribute("camera-orbit", MODEL_ORBIT); mv.setAttribute("min-camera-orbit", "auto 0deg 10%");
      mv.setAttribute("auto-rotate", ""); mv.setAttribute("auto-rotate-delay", "0"); mv.setAttribute("rotation-per-second", "18deg");
      mv.setAttribute("autoplay", ""); mv.setAttribute("interaction-prompt", "none"); mv.setAttribute("loading", "eager");
      mv.setAttribute("src", m.url); mv.setAttribute("camera-controls", ""); mv.setAttribute("exposure", "1");
      mv.setAttribute("touch-action", "pan-y"); // senkrechtes Wischen scrollt weiter das Panel
      const loading = el("div", "ph loading", "<div>Loading 3D scan …</div>");
      if (p.img) loading.style.backgroundImage = 'url("' + p.img + '")';
      mv.addEventListener("progress", e => {
        const done = Math.round((e.detail.totalProgress || 0) * 100);
        if (done > 0 && done < 100) loading.firstChild.textContent = "Loading 3D scan " + done + " %";
      });
      mv.addEventListener("load", () => loading.remove());
      mv.addEventListener("error", () => { loading.innerHTML = "<div>Model could not be loaded</div>"; });
      view.append(mv, loading);
    }
  };
  let ic = 0, iv = 0;
  media.forEach((m, i) => { const b = el("button", "", m.kind === "image" ? "IMG " + (++ic) : m.kind === "video" ? "VID " + (++iv) : "3D SCAN"); b.onclick = () => show(i); tabs.append(b); });
  // Kopf: Bild (Hochformat) links, Name und Datenblatt rechts daneben
  const top = block(""), mediaBlock = el("div"), side = el("div");
  top.classList.add("ptop");
  mediaBlock.append(view); if (media.length > 1) mediaBlock.append(tabs); show(0);
  side.append(el("h2", "", esc(p.name)));
  top.append(mediaBlock, side);

  // Datenblatt: Typ, Trace-ID, Original-Etikett, Verlinkungen
  const labels = p.media.filter(m => m.kind === "label");
  const rows = [["Type", TYPE[p.category]], ["Trace-ID", coord(p)]];
  if (!labels.length) rows.push(["Original label", TBD]);
  const spec = el("div", "", '<div class="sec"><b>01</b> Specification</div><div class="kv">' + rows.map(r => '<div class="k">' + r[0] + "</div><div>" + r[1] + "</div>").join("") + "</div>");
  spec.dataset.s = "spec"; side.append(spec);
  if (labels.length) {
    spec.append(el("div", "pl", "Original label" + (labels.length > 1 ? "s" : "") + " ↓"));
    const grid = el("div", "lbls");
    labels.forEach(m => { const b = el("button", "", '<img loading="lazy" decoding="async" alt="" src="' + esc(m.url) + '">' + (m.caption ? "<span>" + esc(m.caption) + "</span>" : "")); b.onclick = () => lightbox(m.url); grid.append(b); });
    spec.append(grid);
  }
  const linked = p.links.map(link => [link, T.points.find(x => x.id === link.point_id)]).filter(([, o]) => o);
  if (linked.length) {
    spec.append(el("div", "pl", "Linked with ↓"));
    linked.forEach(([link, o]) => {
      const r = el("button", "rel"), th = el("div", "th"); th.append(thumbEl(o));
      const t = el("div", "", '<div class="pl" style="margin:0">⇄ ' + TYPE[o.category] + '</div><div class="nm">' + esc(o.name) + "</div><p>" + esc(link.note || "") + "</p>");
      r.append(th, t); r.onclick = () => go("#p/" + o.id); spec.append(r);
    });
  }

  // Story
  const story = (p.text || "").trim(), comment = (p.item_comment || "").trim();
  if (story || comment) block('<div class="sec"><b>02</b> Story</div>' + (story ? '<p class="story">' + esc(story) + "</p>" : "") + (comment ? '<p class="story cm">' + esc(comment) + "</p>" : ""));
  p.media.filter(m => m.kind === "audio").forEach(m => block('<audio controls preload="none" src="' + esc(m.url) + '" style="width:100%"></audio>' + (m.caption ? '<div class="pl">' + esc(m.caption) + "</div>" : "")));

  // Werkstatt (Workshop): große Bilder, lädt nach, verschwindet wenn leer
  const process = block(""); process.dataset.s = "process"; process.hidden = true;
  loadWorkshop(p).then(entries => {
    const raw = entries.filter(e => e.kind === "raw"), changes = entries.filter(e => e.kind === "change");
    if (!entries.length || W.sel !== p.idx) return;
    const grid = (title, list) => list.length ? '<div class="pl">' + title + '</div><div class="pg">' + list.map(e => '<button data-u="' + esc(e.image_url) + '"><img loading="lazy" decoding="async" src="' + esc(e.image_url) + '" alt="">' + (e.caption ? "<span>" + esc(e.caption) + "</span>" : "") + "</button>").join("") + "</div>" : "";
    process.innerHTML = '<div class="sec"><b>03</b> Workshop</div>' + grid("Before ↓", raw) + grid("Interventions ↓", changes);
    process.querySelectorAll("button[data-u]").forEach(b => b.onclick = () => lightbox(b.dataset.u));
    process.hidden = false;
    if (W.pendingSection === "process") scrollToSection("process");
  });

  // Ort: Kartenvorschau, Klick öffnet die große Karte
  const loc = block(locatorHtml(p)); loc.dataset.s = "loc";
  loc.querySelectorAll("button").forEach(b => b.onclick = () => openMap(p));
  const shot = loc.querySelector(".locmap img");
  shot.onerror = () => { shot.closest(".locmap").classList.add("off"); };
  panel.scrollTop = 0;
  if (W.pendingSection && W.pendingSection !== "process") setTimeout(() => scrollToSection(W.pendingSection), 900);
}
function scrollToSection(name) {
  const target = W.panel.querySelector('[data-s="' + name + '"]');
  if (target && !target.hidden) { W.pendingSection = null; target.scrollIntoView({ behavior: "smooth", block: "start" }); }
}

// Kartenvorschau als statisches Bild im Kartenstil der Website (Mapbox Static Images): alle Pieces, das aktuelle hervorgehoben.
function locatorHtml(p) {
  const at = q => q.lng.toFixed(5) + "," + q.lat.toFixed(5);
  const pins = T.points.filter(q => q !== p).map(q => (q.category === "commission" ? "pin-s-star+8a8a8a(" : "pin-s+8a8a8a(") + at(q) + ")");
  pins.push("pin-l+e0554c(" + at(p) + ")");
  const style = MAP_STYLE.replace("mapbox://styles/", "");
  const url = "https://api.mapbox.com/styles/v1/" + style + "/static/" + pins.join(",") +
    "/auto/640x320@2x?padding=48&access_token=" + MAPBOX_TOKEN;
  return '<div class="sec"><b>04</b> Location</div><div class="loc"><button class="locmap" aria-label="Open map"><img loading="lazy" decoding="async" alt="" src="' + url + '"><span>Map preview not available</span></button>' +
    '<div class="row"><span>' + coord(p) + '</span><button class="btn">Open map →</button></div></div>';
}
