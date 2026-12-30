const base = new URL(".", document.currentScript.src);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const saver = navigator.connection?.saveData;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// เปิดฉากเมื่อเห็นเกินครึ่งและหยุดอยู่สักครู่ ข้ามฉากที่ปัดผ่านเร็ว ๆ
if (!calm && "IntersectionObserver" in window) {
  const timers = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const {target, intersectionRatio} of entries) {
      clearTimeout(timers.get(target));
      timers.delete(target);
      if (intersectionRatio >= .6) {
        timers.set(target, setTimeout(() => {
          timers.delete(target);
          target.classList.add("playing");
          observer.unobserve(target);
        }, 110));
      }
    }
  }, {threshold: .6});
  for (const scene of $$(".fx")) {
    if (scene.closest(".home")) {
      scene.classList.add("ready");
      observer.observe(scene);
    }
    scene.addEventListener("animationend", () => {
      if (!scene.getAnimations({subtree:true}).some(a => a.playState === "running"))
        scene.classList.add("done");
    });
  }
}

// มาจากหน้าอื่นให้ถึงจุดนั้นทันที หลังเปิดหน้าเสร็จแล้วค่อยเลื่อนแบบนุ่ม
addEventListener("load", () => setTimeout(() => document.documentElement.classList.add("go"), 300));
{ const c = document.querySelector(".jump [aria-current]"); if (c) c.parentNode.scrollLeft = c.offsetLeft - (innerWidth - c.offsetWidth) / 2; }   // จอแคบ: เลื่อนแถบมาที่หมวดที่เปิดอยู่

// ปุ่มและตัวเลขตามตำแหน่งที่เลื่อนจริง ทั้งการปัดและการใช้แป้นพิมพ์
for (const strip of $$(".gallery-strip")) {
  const track = strip.querySelector(".reel-list");
  const controls = strip.querySelector(".pager");
  const [previous, next] = $$("button", controls);
  const counter = controls.querySelector("output");
  const frames = [...track.children];
  let current = 0;
  function updatePosition() {
    controls.hidden = track.scrollWidth <= track.clientWidth + 1;
    const distances = frames.map(frame => Math.abs(frame.offsetLeft - frames[0].offsetLeft - track.scrollLeft));
    current = distances.indexOf(Math.min(...distances));
    const position = String(current + 1).padStart(2, "0");
    const total = String(frames.length).padStart(2, "0");
    const text = position + " / " + total;
    if (counter.textContent !== text) counter.textContent = text;
    previous.disabled = current === 0;
    next.disabled = current === frames.length - 1;
  }
  function move(step) {
    const target = frames[current + step];
    if (target) track.scrollTo({left: target.offsetLeft - frames[0].offsetLeft, behavior: calm ? "instant" : "smooth"});
  }
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  track.addEventListener("scroll", updatePosition, {passive: true});
  new ResizeObserver(updatePosition).observe(track);
  updatePosition();
}

// ตัวอย่างเงียบ: ค้างเมาส์แล้วเล่น เล่นทีละอัน งานที่มีหลายคลิปจะสลับคลิปให้
let live = null;
function stop() {
  if (!live) return;
  const { el, vid, bar, label, text } = live;
  live = null;
  el.classList.remove("near");
  label.textContent = text;
  bar.remove();
  vid.classList.remove("on");
  setTimeout(() => { vid.removeAttribute("src"); vid.load(); vid.remove(); }, 450);
}
function preview(el) {
  if (live?.el === el || calm || saver || document.querySelector("dialog[open]")) return;
  stop();
  const names = el.dataset.loop.split(",");
  const vid = Object.assign(document.createElement("video"), { muted: true, playsInline: true, loop: names.length === 1, className: "loop" });
  vid.setAttribute("aria-hidden", "true");
  const bar = Object.assign(document.createElement("span"), { className: "bar" });
  const label = el.querySelector(".play span");
  const me = live = { el, vid, bar, label, text: label.textContent };
  let n = 0;
  const load = () => { vid.src = new URL(`vid/${names[n]}.mp4`, base); vid.play().catch(() => {}); };
  vid.onplaying = () => {
    if (live !== me) return;
    vid.classList.add("on");
    el.classList.add("near");
    if (!el.closest(".commercial, .way-trailer") && !el.classList.contains("set")) label.textContent = matchMedia("(hover:hover)").matches ? "คลิกเพื่อเปิดเสียง" : "แตะเพื่อเปิดเสียง";
    bar.style.setProperty("--d", `${vid.duration}s`);
    (el.querySelector(".cover") || el).append(bar);
  };
  vid.onended = () => { n = (n + 1) % names.length; bar.remove(); load(); };
  (el.querySelector(".cover") || el).append(vid);
  load();
}
const tiles = $$("[data-loop]");
if (matchMedia("(hover:hover)").matches) {
  let wait;
  tiles.forEach((el) => {
    el.addEventListener("pointerenter", () => { clearTimeout(wait); wait = setTimeout(preview, 320, el); });
    el.addEventListener("pointerleave", () => { clearTimeout(wait); if (live?.el === el) stop(); });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) preview(el); });
    el.addEventListener("blur", () => { if (live?.el === el) stop(); });
  });
} else {
  // จอสัมผัส: เล่นภาพที่อยู่กลางจอ
  const seen = new Set();
  const io = new IntersectionObserver((es) => es.forEach((x) => x.isIntersecting ? seen.add(x.target) : seen.delete(x.target)), { threshold: 0.7 });
  tiles.forEach((el) => io.observe(el));
  let t;
  const pick = () => {
    const off = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.top + r.height / 2 - innerHeight / 2, r.left + r.width / 2 - innerWidth / 2); };
    const best = [...seen].sort((a, b) => off(a) - off(b))[0];
    best ? preview(best) : stop();
  };
  addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(pick, 260); }, { passive: true, capture: true });
}
document.addEventListener("visibilitychange", () => document.hidden && stop());

// ปุ่มหยุดภาพเคลื่อนไหว
const bg = document.querySelector(".bg");
if (bg && !calm && !saver) {
  bg.muted = true;
  bg.src = bg.dataset.src;
  bg.onplaying = () => { bg.classList.add("on"); document.querySelector('[data-hold=".bg"]').hidden = false; };
  new IntersectionObserver(([x]) => x.isIntersecting && !bg.held ? bg.play().catch(() => {}) : bg.pause()).observe(bg);
}
$$("[data-hold]").forEach((b) => {
  const [a, z] = b.dataset.hold === ".bg" ? ["หยุดภาพ", "เล่นภาพ"] : ["หยุดเลื่อน", "เลื่อนต่อ"];
  b.addEventListener("click", () => {
    const t = document.querySelector(b.dataset.hold);
    t.held = !t.held;
    t.classList.toggle("held", t.held);
    b.textContent = t.held ? z : a;
    if (t === bg) t.held ? t.pause() : t.play();
  });
});

// จอดูคลิป: เล่นพร้อมเสียงในหน้าเดิม เลื่อนดูคลิปอื่นในกลุ่มเดียวกันได้
const box = document.createElement("dialog");
box.className = "theater";
box.setAttribute("aria-label", "ดูคลิป");
box.innerHTML = `<button class="x" type="button">ปิด</button><div class="view"></div><div class="info"><p><b></b><span></span></p><div><a target="_blank" rel="noopener"></a><button type="button" data-step="-1">ก่อนหน้า</button><button type="button" data-step="1">ถัดไป</button></div></div>`;
const view = box.querySelector(".view");
let from, list = [], at = 0;
function show(a) {
  const d = a.dataset, [w, h] = d.ratio.split("/");
  view.className = d.site === "Instagram" ? "view insta" : "view";
  view.style.setProperty("--r", w / h);
  view.replaceChildren();
  if (d.video) {
    const v = Object.assign(document.createElement("video"), { src: d.video, controls: true, autoplay: true, playsInline: true });
    view.append(v);
    v.play().catch(() => {});
  } else {
    const f = document.createElement("iframe");
    f.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.title = d.title;
    f.src = d.embed + (d.site === "Facebook" ? `&autoplay=true&width=${Math.round(view.clientWidth)}&height=${Math.round(view.clientHeight)}` : "");
    view.append(f);
  }
  const hint = ["Instagram", "Facebook"].includes(d.site) ? "กดเล่นในกรอบอีกครั้งเพื่อฟังเสียง" : "";
  box.querySelector("b").textContent = d.title;
  box.querySelector(".info span").textContent = [d.note, hint].filter(Boolean).join(", ");
  const link = box.querySelector(".info a");
  link.hidden = !d.site;
  link.href = a.href;
  link.textContent = `เปิดใน ${d.site}`;
  at = list.indexOf(a);
  $$("[data-step]", box).forEach((b) => { b.hidden = list.length < 2; b.disabled = !list[at + +b.dataset.step]; });
}
document.addEventListener("click", (ev) => {
  // ปุ่ม ดูวิดีโอ (data-first) เปิดคลิปแรกของกลุ่มเดียวกัน
  const a = ev.target.closest("[data-first]") ? ev.target.closest(".group")?.querySelector("a[data-embed],a[data-video]") : ev.target.closest("a[data-embed],a[data-video]");
  if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey || location.protocol === "file:") return;
  ev.preventDefault();
  stop();
  from = a;
  const group = a.closest(".group");
  list = group ? $$("a[data-embed],a[data-video]", group) : [a];
  const r = a.getBoundingClientRect();
  bg?.pause();
  if (!box.isConnected) document.body.append(box);
  document.documentElement.style.overflow = "hidden";
  box.showModal();
  show(a);
  if (!calm) {
    const v = view.getBoundingClientRect();
    view.animate([{ transform: `translate(${r.x + r.width / 2 - v.x - v.width / 2}px,${r.y + r.height / 2 - v.y - v.height / 2}px) scale(${r.width / v.width})`, opacity: 0.3 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
    box.animate([{ backgroundColor: "#05050500" }, {}], 320);
  }
});
box.addEventListener("click", (ev) => {
  const step = ev.target.dataset.step;
  if (step) show(list[at + +step]);
  else if (ev.target === box || ev.target.className === "x") box.close();
});
box.addEventListener("keydown", (ev) => {
  if (ev.target.tagName === "VIDEO") return;
  const n = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
  if (n && list[at + n]) show(list[at + n]);
});
box.addEventListener("close", () => {
  view.replaceChildren();
  document.documentElement.style.overflow = "";
  if (bg && !bg.held && bg.src) bg.play().catch(() => {});
  from?.focus({ preventScroll: true });
});

// ตัวเลขยอดไลก์นับขึ้นครั้งเดียวตอนเห็น
$$("[data-count]").forEach((el) => {
  if (calm) return;
  const end = +el.dataset.count;
  const io = new IntersectionObserver(([x]) => {
    if (!x.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    const tick = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 1400)); el.textContent = Math.round(end * (1 - (1 - k) ** 4)).toLocaleString("en-US"); if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, { threshold: 0.6 });
  io.observe(el);
});

// แผงผลงาน: ปิดเมื่อคลิกข้างนอก กด Esc หรือเลือกงานแล้ว
const panel = document.querySelector(".index");
document.addEventListener("click", (ev) => { if (panel.open && (!panel.contains(ev.target) || ev.target.closest(".panel a"))) panel.open = false; });
document.addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape" || !panel.open) return;
  panel.open = false;
  panel.querySelector("summary").focus();
});

// บนจอเล็กเปิดอ่านประวัติทีละหัวข้อ จอกว้างเห็นทุกคอลัมน์
const compactBio = matchMedia("(max-width:640px)");
for (const [index, section] of $$(".facts > div").entries()) {
  const heading = section.querySelector("h3");
  const button = document.createElement("button");
  const content = document.createElement("div");
  content.id = "bio-" + index;
  button.type = "button";
  button.setAttribute("aria-controls", content.id);
  while (heading.nextSibling) content.append(heading.nextSibling);
  section.append(content);
  let expanded = false;
  function renderBio() {
    content.hidden = compactBio.matches && !expanded;
    button.setAttribute("aria-expanded", String(expanded));
    if (compactBio.matches && !heading.contains(button)) {
      button.append(...heading.childNodes);
      heading.append(button);
    } else if (!compactBio.matches && heading.contains(button)) {
      button.replaceWith(...button.childNodes);
    }
  }
  button.onclick = () => { expanded = !expanded; renderBio(); };
  compactBio.addEventListener("change", renderBio);
  renderBio();
}

// แสดงผลงานที่ลิงก์กลับมาถึง แม้จะอยู่ในรายการที่ย่อไว้บนมือถือ
const wall = document.querySelector(".work-wall");
if (wall) {
  const toggle = document.querySelector(".wall-toggle");
  const rest = [...wall.children].slice(2);
  let expanded = false;
  function renderWall() {
    toggle.hidden = !compactBio.matches || !rest.length;
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.textContent = expanded ? "ย่อรายการ ↑" : "ดูอีก " + rest.length + " ผลงาน ↓";
    rest.forEach(item => item.hidden = !toggle.hidden && !expanded);
  }
  function followWork() {
    const item = document.getElementById(location.hash.slice(1));
    if (rest.includes(item)) {
      expanded = true;
      renderWall();
      item.scrollIntoView({behavior:"instant",block:"start"});
    } else renderWall();
  }
  toggle.onclick = () => {
    expanded = !expanded;
    renderWall();
    if (!expanded) wall.scrollIntoView({block:"start"});
  };
  compactBio.addEventListener("change", renderWall);
  addEventListener("hashchange", followWork);
  followWork();
}
for (const button of $$(".job-toggle")) {
  const body = document.getElementById(button.getAttribute("aria-controls"));
  let expanded = false;
  function renderJob() {
    button.hidden = !compactBio.matches;
    body.hidden = !button.hidden && !expanded;
    button.setAttribute("aria-expanded",String(expanded));
  }
  button.onclick = () => { expanded = !expanded; renderJob(); };
  compactBio.addEventListener("change",renderJob);
  renderJob();
}
