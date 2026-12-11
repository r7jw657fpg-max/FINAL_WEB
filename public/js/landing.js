// Landing Page: kleines Logo, ein Satz zum Projekt, darunter alle Looks als Line-up nebeneinander.
// Hover öffnet eine Spalte; am Handy wischt man von Look zu Look. Der ganze Text steht hinter "About".
// Kein Suchfeld: die NFC-Chips führen direkt auf die Seite des Stücks (/trace/<look>?point=<piece>).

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

/* ===== Line-up ===== */
function splitTitle(title) {
  const match = title.replace(/\s+/g, " ").trim().match(/^(TRCE-\d+)[-\s]+(.+)$/i);
  return match ? { code: match[1].toUpperCase(), name: match[2].replace(/-/g, " ") } : { code: "", name: title };
}

// Freisteller (transparenter Hintergrund) werden auf die Figur beschnitten und stehen ohne Rahmen auf dem Papier.
function fitCutout(frame, img) {
  try {
    const w = 300, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
    const probe = document.createElement("canvas"); probe.width = w; probe.height = h;
    const ctx = probe.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data, alpha = (x, y) => data[(y * w + x) * 4 + 3];
    if (alpha(0, 0) > 20 || alpha(w - 1, 0) > 20) return; // normales Foto
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (alpha(x, y) <= 20) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return;
    const k = img.naturalWidth / w, out = document.createElement("canvas");
    out.width = Math.round((x1 - x0 + 1) * k); out.height = Math.round((y1 - y0 + 1) * k);
    out.getContext("2d").drawImage(img, x0 * k, y0 * k, out.width, out.height, 0, 0, out.width, out.height);
    out.toBlob(blob => { if (blob) { img.src = URL.createObjectURL(blob); frame.classList.add("cut"); } });
  } catch (e) { /* fremde Quelle oder kein Canvas: bleibt ein normales Foto */ }
}

function buildLook(trace, index) {
  const link = document.createElement("a");
  link.className = "look";
  link.href = "/trace/" + encodeURIComponent(trace.id);
  const parts = splitTitle(trace.title);
  link.setAttribute("aria-label", (parts.code ? parts.code + " " : "") + parts.name);

  const number = document.createElement("div");
  number.className = "look-no";
  number.textContent = String(index + 1).padStart(2, "0");

  const frame = document.createElement("div");
  frame.className = "look-frame";
  if (trace.look_image_url) {
    const img = document.createElement("img");
    img.decoding = "async";
    img.alt = "";
    img.draggable = false;
    img.addEventListener("load", () => fitCutout(frame, img), { once: true });
    img.src = trace.look_image_url;
    frame.append(img);
  } else {
    frame.classList.add("no-image");
    frame.textContent = "Coming soon";
  }

  const caption = document.createElement("div");
  caption.className = "look-cap";
  caption.innerHTML = "<span></span><span></span>";
  caption.children[0].textContent = parts.code || "LOOK";
  caption.children[1].textContent = parts.name;
  link.append(number, frame, caption);
  return link;
}

// Absätze des Intro-Texts; eine Zeile, die nur den Projektnamen wiederholt, entfällt.
function introParagraphs(intro) {
  return (intro || "").split(/\n+/).map(t => t.trim()).filter(t => t && t.toUpperCase() !== "TRACES");
}
function setupAbout(paragraphs) {
  const dialog = document.getElementById("about"), button = document.getElementById("aboutBtn");
  document.getElementById("lead").textContent = paragraphs[0] || "";
  document.getElementById("aboutText").replaceChildren(...paragraphs.map(text => {
    const p = document.createElement("p"); p.textContent = text; return p;
  }));
  button.hidden = !paragraphs.length;
  button.addEventListener("click", () => dialog.showModal());
  // Klick neben das Fenster schliesst es.
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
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

  setupAbout(introParagraphs(settings.intro));
  document.getElementById("looks").replaceChildren(...traces.map(buildLook));
  document.getElementById("empty").hidden = traces.length > 0;
  document.getElementById("lookCount").textContent = "/" + String(traces.length).padStart(2, "0") + " looks";
}

initLanding().catch(error => {
  console.error(error);
  document.getElementById("splash").remove();
  document.documentElement.classList.remove("splash-open");
});
