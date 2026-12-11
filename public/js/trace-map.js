// Karten: Vollbild-Karte mit den Pieces aller Looks und die kleine Vorschau im Detail.
// Jeder Marker ist ein Standort-Pin mit dem Vorschaubild des Pieces im Kreis; die Spitze steht auf dem Ort.
// Liegen Fundorte zu dicht beieinander, rücken die Pins auseinander; eine Linie und ein Punkt zeigen auf den echten Ort.
let MAP = null, MARKERS = [], allPieces = null;

const PIN_SVG = '<svg class="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.4 7-12.2a7 7 0 1 0-14 0C5 15.6 12 22 12 22z"/><circle cx="12" cy="9.6" r="2.6"/></svg>';

// Innenleben eines Markers (für beide Karten gleich).
function markerHtml(piece, label) {
  return '<span class="lead"></span><span class="body"><span class="card">' + (piece.image ? '<img alt="" decoding="async" src="' + esc(piece.image) + '">' : PIN_SVG) + "</span></span>" +
    (label ? '<span class="lbl">' + esc(label) + "</span>" : "");
}

// Schiebt sich überlappende Bilder auseinander (Positionen und Größen in Pixeln). Gibt je Marker den Versatz zurück.
function spread(items, bounds) {
  const pos = items.map(i => ({ x: i.x, y: i.y }));
  for (let round = 0; round < 120; round++) {
    let moved = false;
    for (let a = 0; a < pos.length; a++) for (let b = a + 1; b < pos.length; b++) {
      const dx = pos[b].x - pos[a].x, dy = pos[b].y - pos[a].y;
      const ox = (items[a].w + items[b].w) / 2 + 6 - Math.abs(dx), oy = (items[a].h + items[b].h) / 2 + 6 - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      if (ox < oy) { const s = (dx > 0 || (dx === 0 && b % 2) ? 1 : -1) * ox / 2; pos[a].x -= s; pos[b].x += s; }
      else { const s = (dy > 0 || (dy === 0 && b % 2) ? 1 : -1) * oy / 2; pos[a].y -= s; pos[b].y += s; }
    }
    if (bounds) pos.forEach((p, i) => {
      p.x = Math.max(items[i].w / 2 + 2, Math.min(bounds.w - items[i].w / 2 - 2, p.x));
      p.y = Math.max(items[i].h / 2 + 2, Math.min(bounds.h - items[i].h / 2 - 2, p.y));
    });
    if (!moved) break;
  }
  return pos.map((p, i) => ({ x: p.x - items[i].x, y: p.y - items[i].y }));
}
// Linie vom verschobenen Bild zurück zum echten Ort.
function leadTo(node, off) {
  const line = node.querySelector(".lead"), length = Math.hypot(off.x, off.y);
  line.style.width = (length > 4 ? length : 0) + "px";
  line.style.transform = "rotate(" + Math.atan2(-off.y, -off.x) + "rad)";
}

function loadMapbox() {
  return window.mapboxgl ? Promise.resolve() : new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://api.mapbox.com/mapbox-gl-js/v3.30.0/mapbox-gl.js";
    script.onload = resolve; script.onerror = reject;
    document.head.append(script);
  });
}

// Pieces aller sichtbaren Looks; fällt die Abfrage aus, wenigstens die des geöffneten Looks.
function loadPieces() {
  if (!allPieces) allPieces = api("/api/pieces").catch(() => {
    allPieces = null;
    return T.points.map(p => ({ id: p.id, trace_id: T.trace.id, name: p.name, category: p.category, lat: p.lat, lng: p.lng, image: p.img }));
  });
  return allPieces;
}

function arrange() {
  if (!MAP || !MARKERS.length) return;
  const items = MARKERS.map(m => { const at = MAP.project(m.lngLat); return { x: at.x, y: at.y - m.node.offsetHeight / 2, w: m.node.offsetWidth, h: m.node.offsetHeight }; });
  spread(items).forEach((off, i) => { MARKERS[i].marker.setOffset([off.x, off.y]); leadTo(MARKERS[i].node, off); });
}

async function openMap(current) {
  document.getElementById("map").classList.add("on");
  const title = document.getElementById("mapT");
  title.textContent = "Map — all pieces";
  let pieces;
  try { [pieces] = await Promise.all([loadPieces(), loadMapbox()]); } catch (e) { title.textContent = "Map could not be loaded"; return; }
  mapboxgl.accessToken = MAPBOX_TOKEN;
  if (!MAP) {
    MAP = new mapboxgl.Map({ container: "mapc", style: MAP_STYLE, center: [8.5417, 47.3769], zoom: 12 });
    MAP.on("zoomend", arrange);
  }
  MARKERS.forEach(m => { m.marker.remove(); m.dot.remove(); }); MARKERS = [];
  const bounds = new mapboxgl.LngLatBounds();
  pieces.forEach(piece => {
    const here = T.points.find(p => p.id === piece.id), name = here ? here.name : piece.name.replace(/^COMM?ISSION PIECE\s*-\s*/i, "");
    const node = el("button", "mk" + (current && current.id === piece.id ? " cur" : "") + (piece.category === "commission" ? " org" : ""),
      markerHtml(here && here.img ? { image: here.img } : piece, name));
    node.type = "button"; node.title = name; node.setAttribute("aria-label", name);
    node.onclick = () => {
      if (here) { closeMap(); go("#p/" + piece.id); }
      else location.href = "/trace/" + encodeURIComponent(piece.trace_id) + "?point=" + encodeURIComponent(piece.id);
    };
    const lngLat = [piece.lng, piece.lat];
    const dot = new mapboxgl.Marker({ element: el("span", "mk-dot") }).setLngLat(lngLat).addTo(MAP);
    const marker = new mapboxgl.Marker({ element: node, anchor: "bottom" }).setLngLat(lngLat).addTo(MAP);
    MARKERS.push({ marker, dot, node, lngLat });
    bounds.extend(lngLat);
  });
  title.textContent = "Map — " + pieces.length + " pieces";
  MAP.resize();
  if (!bounds.isEmpty()) MAP.fitBounds(bounds, { padding: { top: 130, bottom: 90, left: 70, right: 70 }, maxZoom: 15.5, duration: 0 });
  arrange();
}
function closeMap() { document.getElementById("map").classList.remove("on"); }

/* ----- Vorschau im Detail: statisches Kartenbild, Marker liegen als Bilder darüber ----- */
const PREVIEW = { w: 640, h: 320, pad: 56 };
const mercator = q => ({ x: (q.lng + 180) / 360, y: (1 - Math.log(Math.tan(Math.PI / 4 + q.lat * Math.PI / 360)) / Math.PI) / 2 });

// Mittelpunkt und Zoom so, dass alle Pieces des Looks ins Bild passen.
function previewView(points) {
  const m = points.map(mercator), xs = m.map(a => a.x), ys = m.map(a => a.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const fit = (span, size) => span > 0 ? Math.log2((size - 2 * PREVIEW.pad) / (span * 512)) : 15;
  const zoom = Math.floor(Math.min(15, fit(x1 - x0, PREVIEW.w), fit(y1 - y0, PREVIEW.h)) * 100) / 100;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return {
    zoom, scale: 512 * Math.pow(2, zoom), cx, cy,
    lng: cx * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * cy))) * 180 / Math.PI,
  };
}
function previewUrl(view) {
  return "https://api.mapbox.com/styles/v1/" + MAP_STYLE.replace("mapbox://styles/", "") + "/static/" +
    view.lng.toFixed(6) + "," + view.lat.toFixed(6) + "," + view.zoom + "/" + PREVIEW.w + "x" + PREVIEW.h + "@2x?access_token=" + MAPBOX_TOKEN;
}
// Legt die Bild-Marker auf die Vorschau; wird auch nach einer Größenänderung neu gerechnet.
function previewMarkers(box, view, current) {
  box.querySelectorAll(".mk, .mk-dot").forEach(n => n.remove());
  const width = box.clientWidth; if (!width) return;
  const k = width / PREVIEW.w;
  const list = T.points.map(p => {
    const m = mercator(p), x = (PREVIEW.w / 2 + (m.x - view.cx) * view.scale) * k, y = (PREVIEW.h / 2 + (m.y - view.cy) * view.scale) * k;
    const node = el("span", "mk small" + (p === current ? " cur" : "") + (p.category === "commission" ? " org" : ""), markerHtml({ image: p.img }));
    const dot = el("span", "mk-dot");
    dot.style.left = x + "px"; dot.style.top = y + "px";
    box.append(dot, node);
    return { node, x, y: y - node.offsetHeight / 2, w: node.offsetWidth, h: node.offsetHeight, tip: y };
  });
  spread(list, { w: width, h: PREVIEW.h * k }).forEach((off, i) => {
    list[i].node.style.left = (list[i].x + off.x) + "px"; list[i].node.style.top = (list[i].tip + off.y) + "px";
    leadTo(list[i].node, off);
  });
}
