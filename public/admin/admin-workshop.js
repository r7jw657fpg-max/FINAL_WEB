// Admin: Werkstatt eines Punkts — eine geordnete Folge von Bildern mit Kommentar (Slot 1, 2, 3 …).
// Genau in dieser Reihenfolge erscheinen sie auf der Website.

function buildWorkshopEditor(point) {
  const wrap = h("div", {});
  const base = "/api/points/" + point.id + "/workshop";
  let entries = [];

  async function move(index, delta) {
    if (!moveInArray(entries, index, delta)) return;
    render();
    await api(base + "/order", { method: "PUT", body: JSON.stringify({ ids: entries.map(e => e.id) }) });
    setStatus("Saved.");
  }

  function slot(entry, index) {
    const caption = h("textarea", { value: entry.caption || "", placeholder: "Comment for this image", style: "min-height:64px" });
    caption.addEventListener("change", async () => {
      entry.caption = caption.value;
      await api("/api/workshop/" + entry.id, { method: "PUT", body: JSON.stringify({ caption: entry.caption }) });
      setStatus("Saved.");
    });
    const button = (text, label, onclick, disabled) => h("button", { class: "btn small", type: "button", "aria-label": label, title: label, disabled, onclick }, text);
    return h("div", { class: "row slot" },
      h("div", { class: "slot-img" }, h("img", { src: entry.image_url, alt: "" })),
      h("div", { class: "grow" }, h("div", { class: "row-meta" }, "Slot " + (index + 1)), caption),
      h("div", { class: "slot-actions" },
        button("↑", "Move up", () => move(index, -1), index === 0),
        button("↓", "Move down", () => move(index, 1), index === entries.length - 1),
        button("×", "Remove", async () => {
          if (!confirm("Remove slot " + (index + 1) + "?")) return;
          await api("/api/workshop/" + entry.id, { method: "DELETE" });
          entries = entries.filter(e => e.id !== entry.id);
          render();
        })));
  }

  function render() {
    wrap.replaceChildren(
      h("div", { class: "section-title" }, h("span", { class: "label" }, "Workshop")),
      h("p", { class: "hint" }, "Each image gets its own slot with a comment. The website shows them in this order. You can select several images at once."),
      ...entries.map(slot),
      h("label", { class: "field" }, h("span", { class: "label" }, "Add images (new slots at the end)"), h("input", {
        type: "file", accept: "image/*", multiple: true,
        onchange: async (event) => {
          await uploadFiles(event.target.files, async (url) => {
            const created = await api(base, { method: "POST", body: JSON.stringify({ image_url: url }) });
            entries.push({ id: created.id, image_url: url, caption: "" });
          });
          render();
        },
      })));
  }

  api(base)
    .then(all => { entries = all; render(); })
    .catch(error => { console.error(error); wrap.innerText = "Could not load."; });
  return wrap;
}
