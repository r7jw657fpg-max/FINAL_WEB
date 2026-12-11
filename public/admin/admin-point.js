// Admin: Editor für einen Punkt (Kategorie, Texte, Medien, Werkstatt).

function pointPayload(point) {
  return {
    category: point.category, title: point.title, text: point.text, item_comment: point.item_comment,
    lng: point.lng, lat: point.lat,
    material: point.material || "", composition: point.composition || "", condition: point.condition || "",
    found_on: point.found_on || "", status: point.status || "", zone: point.zone || "",
  };
}

// Speichert Änderungen; bei einem Fehler (z.B. zweites Keepsake) wird zurückgesetzt.
async function savePoint(point, patch) {
  const before = { ...point };
  Object.assign(point, patch);
  try {
    await api("/api/points/" + point.id, { method: "PUT", body: JSON.stringify(pointPayload(point)) });
    setStatus("Saved.");
    return true;
  } catch (error) {
    Object.assign(point, before);
    setStatus(error.message);
    alert(error.message);
    return false;
  }
}

// labels = true: nur die Etiketten-Scans (kind "label"), sonst alle übrigen Medien.
function buildMediaList(point, labels = false) {
  const holder = h("div");
  const mine = m => (m.kind === "label") === labels;

  async function persistOrder() {
    await api("/api/points/" + point.id + "/media/reorder", {
      method: "POST", body: JSON.stringify({ ids: point.media.map(m => m.id) }),
    });
  }

  function render() {
    const list = point.media.filter(mine);
    const rows = list.map((item, index) => {
      const caption = h("input", { type: "text", value: item.caption || "", placeholder: "Caption (optional)" });
      caption.addEventListener("change", async () => {
        item.caption = caption.value;
        await api("/api/media/" + item.id, { method: "PUT", body: JSON.stringify({ caption: item.caption }) });
        setStatus("Saved.");
      });
      const move = async (delta) => {
        if (!moveInArray(list, index, delta)) return;
        point.media = [...point.media.filter(m => !mine(m)), ...list];
        await persistOrder(); render();
      };
      return h("div", { class: "row" },
        h("div", { class: "thumb-box square" }, item.kind === "image" || item.kind === "label" ? h("img", { src: item.url, alt: "" }) : item.kind.toUpperCase()),
        h("div", { class: "grow" }, caption),
        h("button", { class: "icon-btn", disabled: index === 0, onclick: () => move(-1) }, "↑"),
        h("button", { class: "icon-btn", disabled: index === list.length - 1, onclick: () => move(1) }, "↓"),
        h("button", {
          class: "icon-btn",
          onclick: async () => {
            if (!confirm("Remove this media?")) return;
            await api("/api/media/" + item.id, { method: "DELETE" });
            point.media = point.media.filter(m => m.id !== item.id);
            render();
          },
        }, "×"));
    });

    holder.replaceChildren(
      ...rows,
      h("input", {
        type: "file", accept: labels ? "image/*" : "image/*,video/*,audio/*,.glb,.gltf", multiple: true,
        onchange: async (event) => {
          await uploadFiles(event.target.files, async (url, file) => {
            const kind = labels ? "label" : mediaKindFromFile(file);
            const created = await api("/api/points/" + point.id + "/media", {
              method: "POST", body: JSON.stringify({ kind, url }),
            });
            point.media.push({ id: created.id, point_id: point.id, kind, url, caption: "" });
          });
          render();
        },
      })
    );
  }
  render();
  return holder;
}

// Verlinkungen: ein Eintrag gilt für beide Punkte, die Begründung wird an beiden angezeigt.
function buildLinkEditor(point) {
  const holder = h("div");

  function otherPoint(link) { return app.trace.points.find(p => p.id === link.point_id); }
  // Den Link im lokalen Zustand beider Punkte nachführen.
  function forBothSides(link, fn) {
    [point, otherPoint(link)].forEach(p => { if (p) p.links.filter(l => l.id === link.id).forEach(fn); });
  }

  function render() {
    const linkedIds = point.links.map(l => l.point_id);
    const available = app.trace.points.filter(p => p.id !== point.id && !linkedIds.includes(p.id));

    const rows = point.links.map(link => {
      const other = otherPoint(link);
      const firstImage = other && other.media.find(m => m.kind === "image");
      const note = h("textarea", { value: link.note, placeholder: "Why are these two linked? (shown on both points)", style: "min-height:64px" });
      note.addEventListener("change", async () => {
        await api("/api/links/" + link.id, { method: "PUT", body: JSON.stringify({ note: note.value }) });
        forBothSides(link, l => { l.note = note.value; });
        setStatus("Saved.");
      });
      return h("div", { class: "row" },
        h("div", { class: "thumb-box square" }, firstImage ? h("img", { src: firstImage.url, alt: "" }) : (other ? CATEGORY_LABELS[other.category] : "?")),
        h("div", { class: "grow" },
          h("div", { class: "row-title" }, other ? (other.title || CATEGORY_LABELS[other.category]) : "Removed point"),
          note),
        h("button", {
          class: "icon-btn",
          onclick: async () => {
            if (!confirm("Remove this link?")) return;
            await api("/api/links/" + link.id, { method: "DELETE" });
            [point, other].forEach(p => { if (p) p.links = p.links.filter(l => l.id !== link.id); });
            render();
          },
        }, "×"));
    });

    const select = h("select", {},
      available.map(p => h("option", { value: p.id }, (p.title || "Untitled") + " — " + CATEGORY_LABELS[p.category])));
    const add = h("button", {
      class: "btn small",
      onclick: async () => {
        const created = await api("/api/points/" + point.id + "/links", {
          method: "POST", body: JSON.stringify({ target_id: select.value, note: "" }),
        });
        const other = app.trace.points.find(p => p.id === select.value);
        point.links.push({ id: created.id, point_id: other.id, note: "" });
        other.links.push({ id: created.id, point_id: point.id, note: "" });
        render();
      },
    }, "Link");

    holder.replaceChildren(
      ...rows,
      available.length
        ? h("div", { class: "row" }, h("div", { class: "grow" }, select), add)
        : h("p", { class: "hint" }, app.trace.points.length > 1 ? "All other points are already linked." : "Add more points to link them."));
  }
  render();
  return holder;
}

function showPoint(pointId) {
  const point = app.trace.points.find(p => p.id === pointId);
  AdminMap.select(pointId);
  AdminMap.flyTo(point.lng, point.lat);

  const sharedIn = point.shared_in || [];
  const commissionElsewhere = app.trace.points.some(p => p.category === "commission" && p.id !== point.id);
  const category = h("select", { disabled: point.shared }, // eingebundene Punkte ändert man nur in ihrem Ursprungs-Look
    Object.keys(CATEGORY_LABELS).map(key => h("option", {
      value: key, selected: key === point.category, disabled: key === "commission" && (commissionElsewhere || sharedIn.length > 0),
    }, CATEGORY_LABELS[key] + (key === "commission" ? " (start point, only one)" : ""))));
  category.addEventListener("change", async () => {
    if (await savePoint(point, { category: category.value })) { refreshTraceMap(); go(showPoint, pointId); }
    else category.value = point.category;
  });

  const title = h("input", { type: "text", value: point.title });
  title.addEventListener("change", () => savePoint(point, { title: title.value }));
  const text = h("textarea", { value: point.text, style: "min-height:120px" });
  text.addEventListener("change", () => savePoint(point, { text: text.value }));
  const comment = h("textarea", { value: point.item_comment });
  comment.addEventListener("change", () => savePoint(point, { item_comment: comment.value }));

  const specs = h("section", { class: "section" },
    h("div", { class: "section-title" }, h("span", { class: "label" }, "Hotspot")));

  // Körperzone: bestimmt, wo der Hotspot beim automatischen Platzieren auf dem Look-Foto landet.
  const zone = h("select", {},
    h("option", { value: "" }, "Automatic (from title)"),
    ...Object.entries(ZONE_LABELS).map(([value, label]) => h("option", { value, selected: point.zone === value }, label)));
  zone.addEventListener("change", () => savePoint(point, { zone: zone.value }));
  specs.append(field("Body zone (hotspot placement)", zone));

  const hasWorkshop = point.category === "lost_and_found" || point.category === "commission";
  return h("div", {},
    h("button", { class: "link-back", onclick: () => go(showTrace, app.trace.id) }, "← " + app.trace.title),
    h("div", { class: "view-head" }, h("h2", { class: "view-title" }, point.title || CATEGORY_LABELS[point.category])),
    point.shared ? h("p", { class: "hint" },
      "Shared from “" + (point.home_title || "another look") + "”. It is the same point there: all edits, and moving the marker, apply in every look that uses it.") : null,
    sharedIn.length ? h("p", { class: "hint" },
      "Also used in: " + sharedIn.map(s => s.title).join(", ") + ". Edits apply there too.") : null,
    h("section", { class: "section" },
      field("Type", category),
      field("Title", title),
      field("Sourcing process", text),
      h("div", { class: "coords" }, "Trace-ID (GPS number of the place where the piece was found or handed over): " + traceIdOf(point) + " — drag the marker on the map to move it; the ID changes with it.")),
    buildNfcLink(point),
    specs,
    h("section", { class: "section" },
      h("div", { class: "section-title" }, h("span", { class: "label" }, "Media (images, video, 3D .glb, audio)")),
      buildMediaList(point)),
    h("section", { class: "section" },
      h("div", { class: "section-title" }, h("span", { class: "label" }, "Label scans (original labels)")),
      h("p", { class: "hint" }, "Scans of the original care/brand labels. They appear in the piece's specification on the website."),
      buildMediaList(point, true)),
    h("section", { class: "section" },
      h("div", { class: "section-title" }, h("span", { class: "label" }, "Linked points")),
      h("p", { class: "hint" }, "E.g. a castoff used to repair or extend a keepsake. The link shows on both points."),
      buildLinkEditor(point)),
    hasWorkshop ? h("section", { class: "section" },
      field("Workshop comment", comment),
      buildWorkshopEditor(point)) : null,
    h("section", { class: "section" }, point.shared
      ? h("button", {
        class: "btn danger small",
        onclick: async () => {
          if (!confirm("Remove this point from this look? It stays in “" + (point.home_title || "its own look") + "”.")) return;
          await api("/api/traces/" + app.trace.id + "/shared/" + point.id, { method: "DELETE" });
          app.trace.points = app.trace.points.filter(p => p.id !== point.id);
          refreshTraceMap();
          go(showTrace, app.trace.id);
        },
      }, "Remove from this look")
      : h("button", {
        class: "btn danger small",
        onclick: async () => {
          const warning = sharedIn.length ? "\n\nIt is also used in: " + sharedIn.map(s => s.title).join(", ") + ". It will disappear there too." : "";
          if (!confirm("Delete this point with all its media?" + warning)) return;
          await api("/api/points/" + point.id, { method: "DELETE" });
          app.trace.points = app.trace.points.filter(p => p.id !== point.id);
          refreshTraceMap();
          go(showTrace, app.trace.id);
        },
      }, "Delete point"))
  );
}

/* ----- NFC-Link: diese Adresse kommt auf den Chip und öffnet direkt das Stück ----- */
const SITE_URL = "https://trces.ch";
function buildNfcLink(point) {
  const url = SITE_URL + "/trace/" + encodeURIComponent(point.trace_id || app.trace.id) + "?point=" + encodeURIComponent(point.id);
  const input = h("input", { type: "text", value: url, readonly: true, "aria-label": "NFC link" });
  input.addEventListener("focus", () => input.select());
  const button = h("button", { class: "btn small", type: "button" }, "Copy");
  button.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(url); button.textContent = "Copied"; }
    catch (e) { input.focus(); button.textContent = "Press ⌘C"; }
    setTimeout(() => { button.textContent = "Copy"; }, 1800);
  });
  return h("section", { class: "section" },
    h("div", { class: "section-title" }, h("span", { class: "label" }, "NFC link")),
    h("p", { class: "hint" }, "Write this address onto the chip. It opens this piece directly. The look must be set to visible."),
    h("div", { class: "nfc-row" }, input, button));
}
