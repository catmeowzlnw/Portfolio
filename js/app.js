const $ = (id) => document.getElementById(id);
const embedded = window.PORTFOLIO;
const BASE = JSON.stringify(embedded); /* ถ้าแก้ data.js ระบบจะใช้ข้อมูลจากไฟล์ใหม่ */
let data = structuredClone(embedded), editing = false, current = null, blobUrl = null;
function make(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
const btn = (cls, text, onclick) => make("button", { type: "button", className: cls, textContent: text, onclick });

/* บันทึกในเบราว์เซอร์ (IndexedDB) */
function store(mode, run) {
  return new Promise((ok, fail) => {
    const open = indexedDB.open("portfolio:" + location.pathname, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("s");
    open.onerror = () => fail(open.error);
    open.onsuccess = () => { const t = open.result.transaction("s", mode), r = run(t.objectStore("s")); t.oncomplete = () => { ok(r.result); open.result.close(); }; t.onerror = t.onabort = () => fail(t.error); };
  });
}
async function save() {
  render();
  try { await store("readwrite", (s) => s.put({ base: BASE, data }, "d")); }
  catch (e) { alert("บันทึกในเบราว์เซอร์ไม่สำเร็จ กรุณากด ดาวน์โหลด data.js เพื่อเก็บงานไว้"); }
}

function render() {
  document.documentElement.style.setProperty("--accent", data.accent);
  $("title").textContent = document.title = data.title;
  $("sub").textContent = data.sub;
  $("stars").hidden = !data.stars;
  $("grid").replaceChildren(...data.folders.map((f, i) => {
    const art = make("span", { className: "art" }, make("span", { className: "back" }), make("span", { className: "paper" }), make("span", { className: "paper" }), make("span", { className: "front", textContent: f.icon }));
    const b = make("button", { type: "button", className: "folder", onclick: () => openFolder(f) }, art, make("b", { textContent: f.name }), make("small", { textContent: f.items.length + " ผลงาน" }));
    b.onpointermove = (e) => { if (e.pointerType !== "mouse") return; const r = b.getBoundingClientRect(); b.style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 18}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * 14}deg) scale(1.05)`; };
    b.onpointerleave = () => b.style.transform = "";
    const card = make("div", { className: "card" }, b);
    card.style.setProperty("--tone", f.tone); card.style.animationDelay = i * .08 + "s";
    if (editing) card.append(make("div", { className: "tools" }, btn("btn", "แก้ไข", () => folderForm(f)), btn("btn", "ลบ", () => { if (confirm("ลบโฟลเดอร์ " + f.name + " ?")) { data.folders.splice(data.folders.indexOf(f), 1); save(); } })));
    return card;
  }));
  if ($("folderBox").open) fillFolder();
}

const kind = (src) => {
  if (/^data:image|\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(src)) return "img";
  if (/^data:video|\.(mp4|webm|mov)(\?|$)/i.test(src)) return "video";
  if (/^data:application\/pdf|\.pdf(\?|$)/i.test(src)) return "pdf";
  return "link";
};
function embedUrl(u) {
  let m = u.match(/docs\.google\.com\/(spreadsheets|document|presentation)\/d\/([\w-]+)/);
  if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview`;
  m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
  m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/))([\w-]+)/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}
async function showFile(item) {
  const type = kind(item.file);
  let src = item.file;
  if (src.startsWith("data:")) src = blobUrl = URL.createObjectURL(await (await fetch(src)).blob());
  const embed = embedUrl(src);
  const view = embed ? make("iframe", { src: embed, allowFullscreen: true })
    : type === "img" ? make("img", { src, alt: item.title })
    : type === "video" ? make("video", { src, controls: true, playsInline: true })
    : type === "pdf" ? make("iframe", { src })
    : make("p", { className: "empty", textContent: "กดลิงก์ด้านล่างเพื่อเปิดผลงาน" });
  $("fileTitle").textContent = item.title;
  $("viewer").replaceChildren(view, make("a", { className: "open-link", href: src, target: "_blank", rel: "noopener", textContent: "เปิดในแท็บใหม่ ↗" }));
  $("fileBox").showModal();
}
function openFolder(f) { current = f; fillFolder(); $("folderBox").showModal(); }
function fillFolder() {
  $("folderTitle").textContent = current.icon + " " + current.name;
  const cards = current.items.map((item) => {
    const type = kind(item.file);
    const thumb = make("span", { className: "thumb" }, type === "img" ? make("img", { src: item.file, alt: "" }) : { video: "🎬", pdf: "📕", link: "🔗" }[type]);
    const card = make("div", {}, make("button", { type: "button", className: "item", onclick: () => showFile(item) }, thumb, make("span", { textContent: item.title })));
    if (editing) card.append(make("div", { className: "tools" }, btn("btn", "ลบ", () => { if (confirm("ลบผลงาน " + item.title + " ?")) { current.items.splice(current.items.indexOf(item), 1); save(); } })));
    return card;
  });
  $("list").replaceChildren(...(cards.length ? cards : [make("p", { className: "empty", textContent: "✨ ยังไม่มีผลงานในโฟลเดอร์นี้" })]));
}

/* ฟอร์ม */
function showForm(title, fields, done) {
  $("formTitle").textContent = title;
  const inputs = {};
  const rows = fields.map(([key, text, props]) => { inputs[key] = make("input", props); return make("label", {}, text, inputs[key]); });
  $("form").replaceChildren(...rows, make("button", { className: "btn main", textContent: "บันทึก" }));
  $("form").onsubmit = async (e) => { e.preventDefault(); if (await done(inputs) !== false) { $("formBox").close(); save(); } };
  $("formBox").showModal();
}
function folderForm(f) {
  showForm(f ? "แก้ไขโฟลเดอร์" : "เพิ่มโฟลเดอร์", [
    ["name", "ชื่อโฟลเดอร์", { value: f?.name || "", required: true }],
    ["icon", "ไอคอน (อีโมจิ)", { value: f?.icon || "📁" }],
    ["tone", "สีโฟลเดอร์", { type: "color", value: f?.tone || "#06b6d4" }]
  ], (i) => { const v = { name: i.name.value, icon: i.icon.value, tone: i.tone.value }; f ? Object.assign(f, v) : data.folders.push({ ...v, items: [] }); });
}
$("addFolder").onclick = () => folderForm();
$("addItem").onclick = () => showForm("เพิ่มผลงาน", [
  ["title", "ชื่อผลงาน", { required: true }],
  ["upload", "เลือกไฟล์ (รูป / PDF / วิดีโอ)", { type: "file", accept: "image/*,application/pdf,video/*" }],
  ["link", "หรือวางลิงก์ / ชื่อไฟล์ในโฟลเดอร์ files", { placeholder: "https://... หรือ files/work.pdf" }]
], async (i) => {
  const file = i.upload.files[0]; let src = i.link.value.trim();
  if (file) {
    if (file.size > 15e6) { alert("ไฟล์เกิน 15 MB ให้อัปโหลดขึ้น Google Drive หรือ YouTube แล้ววางลิงก์แทน"); return false; }
    src = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
  } else if (!/^(https?:\/\/|files\/)/i.test(src)) { alert("กรุณาเลือกไฟล์ หรือวางลิงก์ที่ขึ้นต้นด้วย https:// หรือ files/"); return false; }
  current.items.push({ title: i.title.value, file: src });
});
$("settings").onclick = () => showForm("ปรับแต่งหน้าเว็บ", [
  ["title", "หัวข้อใหญ่", { value: data.title, required: true }],
  ["sub", "ข้อความใต้หัวข้อ", { value: data.sub }],
  ["accent", "สีธีม", { type: "color", value: data.accent }],
  ["stars", "เอฟเฟกต์ดาว", { type: "checkbox", checked: data.stars }]
], (i) => { Object.assign(data, { title: i.title.value, sub: i.sub.value, accent: i.accent.value, stars: i.stars.checked }); });
$("editBtn").onclick = () => {
  editing = !editing;
  document.querySelectorAll("[data-edit]").forEach((n) => n.hidden = !editing);
  $("editBtn").textContent = editing ? "✅ เสร็จสิ้น" : "✏️ โหมดแก้ไข";
  render();
};
$("export").onclick = () => {
  const text = "window.PORTFOLIO = " + JSON.stringify(data, null, 2) + ";\n";
  const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
  make("a", { href: url, download: "data.js" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
document.querySelectorAll("dialog").forEach((d) => d.querySelector("[data-close]").onclick = () => d.close());
$("fileBox").addEventListener("close", () => { $("viewer").replaceChildren(); if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = null; });
/* ปุ่มแก้ไขแสดงเมื่อเปิดจากเครื่อง หรือเติม #edit ท้ายลิงก์ */
const showDock = () => $("dock").hidden = !(location.protocol === "file:" || location.hash === "#edit");
addEventListener("hashchange", showDock); showDock();

/* ดาว */
const cv = $("stars"), cx = cv.getContext("2d");
let dots = [];
function size() { cv.width = innerWidth; cv.height = innerHeight; dots = Array.from({ length: Math.min(180, innerWidth / 7) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: Math.random() * 1.8 + .3, v: Math.random() * .3 + .05 })); }
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
function draw(t) { cx.clearRect(0, 0, cv.width, cv.height); for (const d of dots) { if (!still) d.y = (d.y - d.v + cv.height) % cv.height; cx.fillStyle = `rgba(255,255,255,${.45 + .4 * Math.sin(t / 700 + d.x)})`; cx.beginPath(); cx.arc(d.x, d.y, d.r, 0, 7); cx.fill(); } if (!still) requestAnimationFrame(draw); }
addEventListener("resize", () => { size(); if (still) draw(0); }); size(); draw(0);

render();
store("readonly", (s) => s.get("d")).then((s) => { if (s && s.base === BASE) { data = s.data; render(); } }).catch(() => {});
