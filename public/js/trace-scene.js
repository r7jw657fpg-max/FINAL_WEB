// Szene eines Looks: Foto mit Hotspots (Ebene 1), Piece-Netzwerk (Ebene 2), Detail-Panel (Ebene 3).
// Eine einzige DOM-Szene; die "Kamera" (data-cam 0/1/2) wechselt per CSS-Transition zwischen den Ebenen.
let W = null, raf = 0, until = 0;
const SVG = "http://www.w3.org/2000/svg";
const svgEl = tag => document.createElementNS(SVG, tag);
const isMobile = () => matchMedia("(max-width: 860px)").matches;
const isTouch = () => matchMedia("(hover: none)").matches; // kein Hover: erstes Tippen zeigt an, zweites öffnet
const hud = (left, right) => { const l = document.getElementById("hudL"), r = document.getElementById("hudR"); if (l) l.innerHTML = left; if (r && right !== undefined) r.innerHTML = right; };
const go = hash => { location.hash = hash; };

/* Zielpositionen der Knoten: Kamera 0 = Spalten links/rechts neben dem Foto (am Handy: Reihen darüber und darunter),
   Kamera 1/2 = Ring um das Look-Bild. */
// Ebene 2 als Explosionszeichnung: Look und Pieces als gekippte Schichten übereinander, Pieces nach Hotspot von
// oben (Kopf) nach unten (Füße), der Look in der Mitte des Stapels. In der Tiefe liegt der Look ganz vorne,
// die Pieces staffeln sich nach hinten: je weiter vom Look entfernt, desto weiter hinten (z).
function stackLayout(points, spots) {
  const order = points.map((p, i) => i).sort((a, b) => spots[points[a].id].y - spots[points[b].id].y);
  const layers = order.slice(); layers.splice(Math.floor(order.length / 2), 0, "look");
  const top = 13, span = 75, y = {}, z = {}, mid = layers.indexOf("look");
  const step = layers.length > 1 ? span / (layers.length - 1) : 0;
  layers.forEach((key, L) => { y[key] = layers.length === 1 ? 50 : top + L * step; z[key] = 15 - Math.min(11, Math.abs(L - mid)); });
  return { layers, y, z, step, x: isMobile() ? 61 : 50 };
}
function columnPositions(points, spots) {
  const order = points.map((p, i) => ({ i, hx: spots[p.id].x, hy: spots[p.id].y })).sort((a, b) => a.hy - b.hy);
  if (isMobile()) {
    // Hochformat: obere Hälfte der Hotspots in die Reihe über dem Foto, der Rest darunter, jeweils nach x sortiert.
    const half = Math.ceil(order.length / 2), rows = [order.slice(0, half), order.slice(half)], out = {};
    rows.forEach((row, r) => row.sort((a, b) => a.hx - b.hx).forEach((o, k) => {
      out[o.i] = { x: row.length === 1 ? 50 : 13 + k * (74 / (row.length - 1)), y: r ? 90 : 10 };
    }));
    return out;
  }
  const left = order.filter(o => o.hx < 50), right = order.filter(o => o.hx >= 50), out = {};
  const place = (list, x) => list.forEach((o, k) => { out[o.i] = { x, y: list.length === 1 ? 50 : 16 + k * (68 / (list.length - 1)) }; });
  place(left, isMobile() ? 12 : 11); place(right, isMobile() ? 88 : 89);
  return out;
}

function buildScene() {
  const points = T.points, n = points.length;
  const spots = T.spots, cols = columnPositions(points, spots), stack = stackLayout(points, spots);
  let layoutMobile = isMobile();
  const root = el("section", "scene snap");

  // Kopf: Look-Titel, Ebenen-Schalter, Wechsel zu anderen Looks
  const head = el("div", "lh"), title = el("div", "", '<div class="code">' + esc(T.code) + (T.n ? " / " + pad(T.n) : "") + "</div><h1>" + esc(T.name) + "</h1>");
  const right = el("div", "right"), steps = el("div", "steps");
  [["1 Look", "#look"], ["2 Pieces", "#"], ["3 Detail", null]].forEach((s, i) => {
    const b = el("button", "", s[0]); b.dataset.c = i;
    b.onclick = () => go(s[1] || "#p/" + points[W.sel != null ? W.sel : 0].id);
    if (i === 2 && !n) b.disabled = true;
    steps.append(b);
  });
  right.append(steps);
  if (T.looks.length > 1) {
    const sw = el("div", "switch");
    T.looks.forEach((look, i) => { const b = el("button", look.id === T.trace.id ? "on" : "", pad(i + 1)); b.title = look.title; b.onclick = () => { location.href = "/trace/" + encodeURIComponent(look.id); }; sw.append(b); });
    right.append(sw);
  }
  head.append(title, right);

  // Welt: Ringe, Look-Foto mit Hotspots, Knoten
  const net = el("div", "net"), world = el("div", "world");
  const wrap = el("div", "hero-wrap");
  const hero = el("button", "hero"); hero.setAttribute("aria-label", "Look");
  if (T.trace.look_image_url) { const im = el("img"); im.src = T.trace.look_image_url; im.alt = T.name; hero.append(im); }
  wrap.append(hero);
  const strands = svgEl("svg"); strands.setAttribute("class", "strands");
  const layer = el("div", "z2");

  const items = points.map((p, i) => {
    const org = p.category === "commission" ? " org" : "";
    const hs = el("button", "hs" + org); hs.style.left = spots[p.id].x + "%"; hs.style.top = spots[p.id].y + "%";
    hs.innerHTML = '<span class="tip">' + esc(p.name) + "</span>"; hs.setAttribute("aria-label", p.name); wrap.append(hs);

    const nd = el("button", "nd" + org);
    nd.style.setProperty("--x0", cols[i].x + "%"); nd.style.setProperty("--y0", cols[i].y + "%");
    nd.style.setProperty("--x1", stack.x + "%"); nd.style.setProperty("--y1", stack.y[i] + "%"); nd.style.setProperty("--z", stack.z[i]);
    const th = el("div", "nth"); th.append(thumbEl(p));
    const lab = el("div", "nlab", '<div class="nm">' + esc(p.name) + "</div>");
    nd.append(el("span", "hit"), th, lab); layer.append(nd);

    // Zeile der Explosionszeichnung: links der Name, rechts die Notation (Typ und Fundort)
    const row = el("button", "xrow", '<span class="xl">' + esc(p.name) + '</span><span class="xr">/' + TYPE[p.category] + " /" + Math.abs(p.lat).toFixed(3) + (p.lat >= 0 ? "N" : "S") + " /" + Math.abs(p.lng).toFixed(3) + (p.lng >= 0 ? "E" : "W") + "</span>");
    row.style.top = stack.y[i] + "%";

    const g = svgEl("g"), base = svgEl("path"), pulse = svgEl("path");
    base.setAttribute("class", "base"); pulse.setAttribute("class", "pulse"); g.append(base, pulse); strands.append(g);
    return { p, hs, nd, th, g, base, pulse, row };
  });
  const links = T.links.map(link => { const path = svgEl("path"); path.setAttribute("class", "lnk"); strands.append(path); return { a: link.a.idx, b: link.b.idx, path }; });

  const lookHit = el("button", "lkhit"); lookHit.setAttribute("aria-label", "Look");
  lookHit.style.setProperty("--x1", stack.x + "%"); lookHit.style.setProperty("--y1", stack.y.look + "%");
  layer.append(lookHit);

  world.append(wrap, layer);
  const rows = el("div", "xrows");
  const lookRow = el("button", "xrow look", '<span class="xl">Look ' + pad(T.n || 1) + " — " + esc(T.name) + '</span><span class="xr">/' + n + " pieces</span>");
  lookRow.style.top = stack.y.look + "%"; lookRow.onclick = () => go("#look");
  rows.append(lookRow, ...items.map(it => it.row));
  const panel = el("aside", "panel");
  const cap = el("div", "cap l", n ? "Hover a hotspot — the strands light up" : "No pieces yet");
  net.append(rows, world, strands, panel, cap);

  // Handy: Leiste unten mit Zurück, Hinweis bzw. gewähltem Piece und der nächsten Aktion.
  const bar = el("nav", "mbar"), bBack = el("button", "mb-back"), bPrev = el("button", "mb-arrow", "‹"), txt = el("div", "mb-txt"), bNext = el("button", "mb-arrow", "›"), bGo = el("button", "mb-go");
  bPrev.setAttribute("aria-label", "Previous piece"); bNext.setAttribute("aria-label", "Next piece");
  bar.append(bBack, bPrev, txt, bNext, bGo);
  root.append(head, net, bar);

  W = { root, net, world, wrap, hero, strands, items, links, panel, steps, cam: 0, sel: null, pendingSection: null, cap,
    bar: { bBack, bPrev, txt, bNext, bGo }, preview: null, demo: null, demoDone: false };

  // Hover und Klick: Strang leuchtet, Foto-Hotspot und Knoten gehören zusammen.
  let settle = 0;
  const light = (i, on) => {
    items.forEach((it, k) => { const lit = on && k === i; it.g.classList.toggle("on", lit); it.hs.classList.toggle("on", lit); it.nd.classList.toggle("on", lit); it.row.classList.toggle("on", lit); });
    // "look" hebt den Look an; während des Hovers (und kurz danach) bewegt er sich so schnell wie die Pieces.
    const look = on && i === "look";
    if (look || wrap.classList.contains("on")) {
      clearTimeout(settle); wrap.classList.add("quick"); wrap.classList.toggle("on", look);
      if (!look) settle = setTimeout(() => wrap.classList.remove("quick"), 500);
    }
    strands.classList.toggle("dimmed", on && i !== "look"); net.classList.toggle("lit", on); kick();
  };
  W.light = light;
  let leaving = 0;
  items.forEach((it, i) => {
    const p = it.p;
    const over = () => { if (isTouch()) return; clearTimeout(leaving); light(i, true); hud("<b>" + p.ref + "</b> &nbsp; " + esc(p.name) + (p.km != null ? " &nbsp; " + p.km.toFixed(1) + " km from origin" : " &nbsp; origin")); };
    const away = () => { if (isTouch()) return; clearTimeout(leaving); leaving = setTimeout(() => { light(i, false); camHud(); }, 180); };
    [it.hs, it.nd, it.row].forEach(target => { target.onmouseenter = () => { if (W.cam !== 1) over(); }; target.onmouseleave = () => { if (W.cam !== 1) away(); }; target.onfocus = over; target.onblur = away; });
    it.row.onclick = () => go("#p/" + p.id);
    it.hs.onclick = () => { if (isTouch() && W.preview !== i) { preview(i); return; } go("#p/" + p.id); };
    it.nd.onclick = () => go("#p/" + p.id);
  });
  const lookOver = () => { if (isTouch() || W.cam !== 1) return; clearTimeout(leaving); light("look", true); };
  const lookAway = () => { if (isTouch() || W.cam !== 1) return; clearTimeout(leaving); leaving = setTimeout(() => light("look", false), 180); };
  [hero, lookRow].forEach(target => { target.onfocus = lookOver; target.onblur = lookAway; });
  lookHit.onclick = () => go("#look");
  hero.onclick = () => { if (W.cam === 0) go("#"); else if (W.cam === 1) go("#look"); };
  wrap.onclick = e => { if (W.cam === 1 && e.target === wrap) go("#look"); };
  // Im Stapel entscheidet die Höhe der Maus, welche Schicht angehoben ist – unabhängig davon, wie groß die
  // aufgerichtete Karte ist. So wird beim Durchfahren nie eine Schicht übersprungen und nichts flackert.
  let current = null;
  const setHover = key => {
    if (key === current) return;
    current = key; clearTimeout(leaving); net.style.cursor = key == null ? "" : "pointer";
    if (key == null) { leaving = setTimeout(() => { light(-1, false); camHud(); }, 150); return; }
    light(key, true);
    if (key !== "look") hud("<b>" + items[key].p.ref + "</b> &nbsp; " + esc(items[key].p.name));
  };
  const keyAt = e => {
    const row = e.target.closest(".xrow span");
    if (row) { const k = items.findIndex(it => it.row === row.parentElement); return k >= 0 ? k : "look"; }
    const r = net.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const half = parseFloat(net.style.getPropertyValue("--w1")) * 1.05 || 150;
    if (Math.abs(x - stack.x / 100 * r.width) > half) return null;
    const gap = (stack.step || 50) / 100 * r.height, at = k => stack.y[k] / 100 * r.height;
    if (current != null && Math.abs(y - at(current)) <= gap * .65) return current; // etwas Trägheit an den Grenzen
    let best = null, dist = gap * .75;
    stack.layers.forEach(k => { const d = Math.abs(y - at(k)); if (d <= dist) { dist = d; best = k; } });
    return best;
  };
  net.addEventListener("mousemove", e => { if (!isTouch() && W.cam === 1) setHover(keyAt(e)); });
  net.addEventListener("mouseleave", () => setHover(null));
  // Ein Klick öffnet immer das, was gerade angehoben ist.
  net.addEventListener("click", e => {
    if (isTouch() || W.cam !== 1 || current == null || !e.detail) return;
    e.stopPropagation();
    go(current === "look" ? "#look" : "#p/" + items[current].p.id);
  }, true);
  W.resetHover = () => { current = null; net.style.cursor = ""; clearTimeout(leaving); };

  // Tippen neben einen Hotspot hebt die Vorschau auf (statt gleich weiterzuspringen).
  net.addEventListener("click", e => {
    if (isTouch() && W.cam === 0 && W.preview != null && !e.target.closest(".hs")) { e.stopPropagation(); preview(null); }
  }, true);
  net.addEventListener("pointerdown", () => { W.demoDone = true; stopDemo(); });

  // Detail am Handy: seitlich wischen blättert zum nächsten bzw. vorigen Piece.
  let swipeX = null, swipeY = 0;
  panel.addEventListener("touchstart", e => {
    const t = e.touches[0]; swipeY = t.clientY;
    swipeX = e.target.closest(".pview, .locmap, audio, video") ? null : t.clientX;
  }, { passive: true });
  panel.addEventListener("touchend", e => {
    if (swipeX == null || W.cam !== 2) return;
    const t = e.changedTouches[0], dx = t.clientX - swipeX, dy = t.clientY - swipeY; swipeX = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) { const q = T.points[W.sel + (dx < 0 ? 1 : -1)]; if (q) go("#p/" + q.id); }
  }, { passive: true });

  // Dreht sich das Handy, wechseln die Knoten zwischen Reihen- und Spaltenanordnung.
  W.relayout = () => {
    if (isMobile() === layoutMobile) return;
    layoutMobile = isMobile();
    const c = columnPositions(points, spots), st = stackLayout(points, spots);
    stack.x = st.x;
    lookHit.style.setProperty("--x1", st.x + "%");
    items.forEach((it, i) => {
      it.nd.style.setProperty("--x0", c[i].x + "%"); it.nd.style.setProperty("--y0", c[i].y + "%");
      it.nd.style.setProperty("--x1", st.x + "%");
    });
  };
  // Größen der Explosionszeichnung aus dem verfügbaren Platz: Kartenbreite, Maßstab auf Ebene 1, Lage und Größe des Looks im Stapel.
  W.size = () => {
    const H = net.clientHeight, Wd = net.clientWidth; if (!H || !Wd) return;
    const spacing = (stack.step ? stack.step / 100 : .5) * H;
    const w1 = Math.max(56, Math.min(spacing * 1.22 / .82, (isMobile() ? .55 : .3) * Wd / 1.65, 230));
    const w0 = isMobile() ? Math.min(56, Wd * .15) : Math.max(56, Math.min(Wd * .08, 112));
    net.style.setProperty("--w1", w1 + "px"); net.style.setProperty("--s0", (w0 / w1).toFixed(3));
    // Beim Hover richtet sich die Schicht an ihrem Platz auf und bleibt im sichtbaren Bereich.
    const scale = Math.max(1.15, Math.min(1.5, 2.8 * spacing / (w1 * 4 / 3))), cardH = w1 * scale * 4 / 3;
    net.style.setProperty("--ps", scale.toFixed(3));
    items.forEach((it, i) => {
      const y = stack.y[i] / 100 * H, centre = Math.max(cardH / 2 + 8, Math.min(H - cardH / 2 - 8, y));
      it.nd.style.setProperty("--py", (centre - y) + "px");
    });
    net.style.setProperty("--hy", ((stack.y.look - 50) / 100 * H) + "px");
    net.style.setProperty("--hx", ((stack.x - 50) / 100 * Wd) + "px");
    const lw = Math.min(w1 * 1.3, Wd * (isMobile() ? .62 : .42) / 1.65);
    net.style.setProperty("--hsc", (lw / (wrap.offsetWidth || 1)).toFixed(3));
    const lps = Math.max(1, Math.min(1.35, 2.8 * spacing / (lw * 4 / 3))), lookH = lw * lps * 4 / 3, lookY = stack.y.look / 100 * H;
    net.style.setProperty("--lw", lw + "px"); net.style.setProperty("--lps", lps.toFixed(3));
    net.style.setProperty("--lpy", (Math.max(lookH / 2 + 8, Math.min(H - lookH / 2 - 8, lookY)) - lookY) + "px");
  };
  new ResizeObserver(() => { W.relayout(); W.size(); kick(); }).observe(net);
  return root;
}

/* ----- Kamera: 0 Look, 1 Netzwerk, 2 Piece ----- */
function camHud() {
  if (!W) return;
  const p = W.sel != null ? T.points[W.sel] : null;
  hud(
    W.cam === 0 ? "Layer 1 / 3 &nbsp;·&nbsp; the look and its hidden network" : W.cam === 1 ? "Layer 2 / 3 &nbsp;·&nbsp; the network of pieces" : (p ? "<b>" + p.ref + "</b> &nbsp; " + coord(p) : ""),
    W.cam === 0 ? "esc index &nbsp;·&nbsp; click a hotspot or the look" : W.cam === 1 ? "esc look &nbsp;·&nbsp; click a node or a satellite" : "esc network &nbsp;·&nbsp; ← → pieces"
  );
}
function camera(cam, sel, snap) {
  if (!W) return;
  const root = W.root;
  root.classList.toggle("snap", !!snap);
  W.cam = cam; root.dataset.cam = cam;
  if (cam === 2 && sel != null) { W.sel = sel; fillPanel(T.points[sel]); }
  W.items.forEach((it, i) => { const on = cam === 2 && i === W.sel; it.nd.classList.toggle("sel", on); it.g.classList.toggle("sel", on); });
  [...W.steps.children].forEach(b => b.classList.toggle("on", +b.dataset.c === cam));
  W.cap.style.visibility = cam === 0 ? "visible" : "hidden";
  W.resetHover();
  if (cam !== 0) { W.preview = null; stopDemo(); W.light(-1, false); } else startDemo();
  crumbs(); camHud(); updateBar(); kick(snap ? 80 : 1500);
  if (snap) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("snap")));
}
/* ----- Handy: Vorschau per Tippen, Leiste unten, kurzes Vorführen der Stränge ----- */
function preview(i) {
  if (!W) return;
  W.demoDone = true; stopDemo();
  W.preview = i;
  W.light(i == null ? -1 : i, i != null);
  updateBar();
}
function updateBar() {
  if (!W) return;
  const { bBack, bPrev, txt, bNext, bGo } = W.bar;
  const set = (button, label, onclick) => { button.hidden = !label; if (label) button.textContent = label; button.onclick = onclick || null; button.disabled = false; };
  const label = p => esc(p.name);
  set(bPrev); set(bNext);
  if (W.cam === 0 && W.preview != null) {
    const p = T.points[W.preview];
    set(bBack, "✕", () => preview(null)); txt.innerHTML = label(p); set(bGo, "Open →", () => go("#p/" + p.id));
  } else if (W.cam === 0) {
    set(bBack, "← Pieces", () => go("#"));
    txt.textContent = T.points.length ? "Tap a dot on the look" : "No pieces yet";
    set(bGo);
  } else if (W.cam === 1) {
    set(bBack, "← Index", () => { location.href = "/"; }); txt.textContent = T.points.length ? "Tap a piece to open it" : "No pieces yet"; set(bGo, "Look", () => go("#look"));
  } else {
    const prev = T.points[W.sel - 1], next = T.points[W.sel + 1];
    set(bBack, "← Pieces", () => go("#"));
    set(bPrev, "‹", () => prev && go("#p/" + prev.id)); bPrev.disabled = !prev;
    set(bNext, "›", () => next && go("#p/" + next.id)); bNext.disabled = !next;
    txt.innerHTML = W.sel != null ? label(T.points[W.sel]) : ""; set(bGo);
  }
}
// Ohne Hover sieht man das Netz hinter dem Foto nicht: am Handy leuchten die Stränge reihum auf, bis man tippt.
function startDemo() {
  stopDemo();
  if (!W || !isTouch() || W.cam !== 0 || W.demoDone || !W.items.length) return;
  let k = 0;
  W.demo = setInterval(() => {
    if (W.preview != null) return;
    W.light(k++ % W.items.length, true);
    setTimeout(() => { if (W.demo && W.preview == null) W.light(-1, false); }, 1300);
  }, 2300);
}
function stopDemo() { if (W && W.demo) { clearInterval(W.demo); W.demo = null; } }

function crumbs() {
  const c = document.getElementById("crumbs"); c.innerHTML = "";
  const add = (text, href, current) => { if (c.children.length) c.append(el("span", "", "/")); const a = el(href ? "a" : "span", current ? "cur" : "", text); if (href) a.href = href; c.append(a); };
  add("Index", "/");
  add(T.n ? "L" + pad(T.n) : T.code, "#", W.cam === 1);
  if (W.cam === 0) add("Look", null, true);
  if (W.cam === 2 && W.sel != null) add(esc(T.points[W.sel].name), null, true);
}

/* ----- Stränge folgen den Elementen, solange etwas in Bewegung ist ----- */
function kick(ms = 1400) { until = Math.max(until, performance.now() + ms); if (!raf) raf = requestAnimationFrame(loop); }
function loop() { raf = 0; tick(); if (performance.now() < until) raf = requestAnimationFrame(loop); }
function tick() {
  if (!W || !W.net.isConnected) return;
  const nr = W.net.getBoundingClientRect();
  W.strands.setAttribute("viewBox", "0 0 " + nr.width + " " + nr.height);
  const centre = node => { const r = node.getBoundingClientRect(); return [r.left + r.width / 2 - nr.left, r.top + r.height / 2 - nr.top]; };
  W.items.forEach(it => {
    const [sx, sy] = centre(it.hs), [ex, ey] = centre(it.th), dx = ex - sx, dy = ey - sy;
    const d = "M" + sx + "," + sy + " C" + (Math.abs(dx) >= Math.abs(dy)
      ? (sx + dx * .5) + "," + sy + " " + (ex - dx * .5) + "," + ey
      : sx + "," + (sy + dy * .5) + " " + ex + "," + (ey - dy * .5)) + " " + ex + "," + ey;
    it.base.setAttribute("d", d); it.pulse.setAttribute("d", d);
  });
  W.links.forEach(link => {
    const [ax, ay] = centre(W.items[link.a].th), [bx, by] = centre(W.items[link.b].th);
    const cx = (ax + bx) / 2 * .6 + nr.width / 2 * .4, cy = (ay + by) / 2 * .6 + nr.height / 2 * .4;
    link.path.setAttribute("d", "M" + ax + "," + ay + " Q" + cx + "," + cy + " " + bx + "," + by);
  });
}
