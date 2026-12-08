// Inquiry form endpoint. Paste your form service URL here (e.g. https://formspree.io/f/xxxxxxx).
// Until it is set, the form explains that it is not connected yet instead of pretending to send.
const FORM_ENDPOINT = "";

(() => {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onView = (el, cb, opts = { threshold: 0.35 }) => {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver((entries) => entries.forEach((e) => cb(e.isIntersecting, e)), opts).observe(el);
  };

  /* Header takes the tone of the section beneath it */
  const head = document.querySelector(".site-head");
  const toned = [...document.querySelectorAll("main [data-tone], .site-foot[data-tone]")];
  if (head && toned.length) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = head.offsetHeight / 2;
      let tone = "dark";
      for (const s of toned) {
        const r = s.getBoundingClientRect();
        if (r.top <= y && r.bottom > y) { tone = s.dataset.tone; break; }
      }
      if (head.dataset.tone !== tone) head.dataset.tone = tone;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* Mobile menu */
  const menu = document.querySelector(".menu");
  if (menu) {
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) menu.removeAttribute("open"); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.open) { menu.removeAttribute("open"); menu.querySelector("summary").focus(); }
    });
    document.addEventListener("click", (e) => { if (menu.open && !menu.contains(e.target)) menu.removeAttribute("open"); });
  }

  /* Before/after slider, with a one-time nudge that invites dragging */
  document.querySelectorAll(".cmp").forEach((cmp) => {
    const range = cmp.querySelector(".cmp-range");
    if (!range) return;
    const set = () => {
      const v = +range.value;
      cmp.style.setProperty("--pos", `${v}%`);
      cmp.dataset.side = v > 50 ? "old" : "new";
    };
    const vis = cmp.closest(".hero-vis");
    let turns = 0;
    const turn = () => { if (vis) vis.style.setProperty("--plus-turns", ++turns); };
    let touched = false, dragging = false;
    const touch = () => { touched = true; cmp.classList.add("is-touched"); };
    range.addEventListener("input", () => { touch(); set(); if (!dragging) { dragging = true; turn(); } });
    range.addEventListener("pointerdown", () => { touch(); dragging = true; turn(); });
    ["pointerup", "pointercancel", "change", "blur"].forEach((ev) => range.addEventListener(ev, () => { dragging = false; }));
    set();
    if (still.matches) return;
    let played = false;
    onView(cmp, (inView) => {
      if (!inView || played || touched) return;
      played = true;
      setTimeout(turn, 300);
      const keys = [[0, 50], [450, 28], [1100, 72], [1700, 50]];
      const t0 = performance.now() + 700;
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => {
        if (touched) return;
        const t = now - t0;
        if (t < 0) { requestAnimationFrame(step); return; }
        let i = keys.findIndex((k) => k[0] > t);
        if (i === -1) { range.value = 50; set(); return; }
        const [ta, va] = keys[i - 1], [tb, vb] = keys[i];
        range.value = va + (vb - va) * ease((t - ta) / (tb - ta));
        set();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
  });

  /* Automation demo: scenario tabs and a run simulation */
  const auto = document.querySelector(".auto");
  if (auto) {
    const L = JSON.parse(auto.dataset.labels);
    const tabs = [...auto.querySelectorAll('[role="tab"]')];
    const runBtn = auto.querySelector(".auto-run");
    const runLabel = runBtn.querySelector("span");
    const statusT = auto.querySelector(".auto-status-t");
    let token = 0, timers = [], loop = null, visible = false, userRan = false;

    const panel = () => auto.querySelector(".auto-panel:not([hidden])");
    const svgOf = (p) => [...p.querySelectorAll("svg.flow")].find((s) => s.getBoundingClientRect().width > 0);
    const wait = (ms) => new Promise((res) => { const id = setTimeout(res, ms); timers.push(id); });
    const setState = (s, text) => { auto.dataset.state = s; statusT.textContent = text; };

    const reset = (p) => {
      p.querySelectorAll(".fn").forEach((n) => n.classList.remove("is-run", "is-done"));
      p.querySelectorAll(".fl-wire").forEach((w) => w.classList.remove("is-live"));
      p.querySelectorAll(".fl-pulse, .fl-pulse-ring").forEach((d) => d.remove());
      p.querySelectorAll(".auto-log li").forEach((li) => { li.classList.remove("is-on", "is-ok"); li.querySelector(".lg-t").textContent = "+0.0 s"; });
    };
    const stop = () => { token++; timers.forEach(clearTimeout); timers = []; clearTimeout(loop); };

    const pulse = (svg, wire, dur, my) => new Promise((res) => {
      const NS = "http://www.w3.org/2000/svg";
      const dot = document.createElementNS(NS, "circle");
      dot.setAttribute("r", "6"); dot.setAttribute("class", "fl-pulse");
      const ring = document.createElementNS(NS, "circle");
      ring.setAttribute("r", "11"); ring.setAttribute("class", "fl-pulse-ring");
      svg.append(ring, dot);
      const len = wire.getTotalLength();
      const t0 = performance.now();
      let ended = false;
      const end = () => { if (ended) return; ended = true; dot.remove(); ring.remove(); res(); };
      timers.push(setTimeout(end, dur + 120)); // frames can be throttled (background tab); never stall the run
      const frame = (now) => {
        if (ended) return;
        if (my !== token) return end();
        const k = Math.min(1, (now - t0) / dur);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const pt = wire.getPointAtLength(len * e);
        dot.setAttribute("cx", pt.x); dot.setAttribute("cy", pt.y);
        ring.setAttribute("cx", pt.x); ring.setAttribute("cy", pt.y);
        if (k < 1) requestAnimationFrame(frame); else end();
      };
      requestAnimationFrame(frame);
    });

    const run = async () => {
      stop();
      const my = token;
      const p = panel();
      const svg = svgOf(p);
      reset(p);
      setState("running", L.running);
      runBtn.disabled = true;
      const fast = still.matches;
      const nodes = (step) => svg ? [...svg.querySelectorAll(`.fn[data-step="${step}"]`)] : [];
      const logs = [...p.querySelectorAll(".auto-log li")];
      const t0 = performance.now();
      const stamp = (i) => {
        const li = logs[i]; if (!li) return;
        li.querySelector(".lg-t").textContent = `+${((performance.now() - t0) / 1000).toFixed(1)} s`;
        li.classList.add("is-on");
      };
      const done = (i) => logs[i] && logs[i].classList.add("is-ok");
      for (let step = 0; step < 3; step++) {
        nodes(step).forEach((n) => n.classList.add("is-run"));
        stamp(step);
        await wait(fast ? 60 : 650); if (my !== token) return;
        nodes(step).forEach((n) => { n.classList.remove("is-run"); n.classList.add("is-done"); });
        done(step);
        const wires = svg ? [...svg.querySelectorAll(`.fl-wire[data-from="${step}"]`)] : [];
        wires.forEach((w) => w.classList.add("is-live"));
        if (!fast && svg) await Promise.all(wires.map((w) => pulse(svg, w, step === 2 ? 900 : 650, my)));
        if (my !== token) return;
      }
      const acts = nodes(3);
      for (let j = 0; j < acts.length; j++) {
        acts[j].classList.add("is-run"); stamp(3 + j);
        await wait(fast ? 40 : 260); if (my !== token) return;
      }
      await wait(fast ? 40 : 450); if (my !== token) return;
      for (let j = 0; j < acts.length; j++) {
        acts[j].classList.remove("is-run"); acts[j].classList.add("is-done"); done(3 + j);
        await wait(fast ? 20 : 160); if (my !== token) return;
      }
      setState("done", L.done.replace("{n}", logs.length));
      runBtn.disabled = false;
      runLabel.textContent = L.again;
      if (!fast && !userRan && visible) loop = setTimeout(() => { if (visible && !userRan) run(); }, 4500);
    };

    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        auto.querySelector(`#${t.getAttribute("aria-controls")}`).hidden = !on;
      });
      if (focus) tab.focus();
      stop();
      reset(panel());
      runBtn.disabled = false;
      runLabel.textContent = L.run;
      setState("idle", L.idle);
      if (!still.matches && visible) run();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
        if (e.key === "Home") { e.preventDefault(); select(tabs[0], true); }
        if (e.key === "End") { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
    runBtn.addEventListener("click", () => { userRan = true; run(); });
    setState("idle", L.idle);
    onView(auto.querySelector(".auto-demo"), (inView) => {
      visible = inView;
      if (inView && !still.matches && auto.dataset.state === "idle") run();
      if (!inView && !userRan) { stop(); }
    }, { threshold: 0.45 });
    window.addEventListener("resize", () => { if (auto.dataset.state === "running") run(); });
  }

  /* Process board: a path through the four stages, drawn as you scroll */
  const board = document.querySelector(".board");
  if (board) {
    const svg = board.querySelector(".board-path");
    const base = svg.querySelector(".bp-base"), draw = svg.querySelector(".bp-draw");
    const arts = [...board.querySelectorAll(".bd-art")];
    let len = 0;
    const layout = () => {
      const b = board.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${b.width} ${b.height}`);
      const narrow = window.innerWidth <= 960;
      const pts = arts.map((a) => {
        const r = a.getBoundingClientRect();
        return narrow ? [12, r.top - b.top + r.height / 2] : [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2];
      });
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const my = (y0 + y1) / 2;
        d += narrow ? ` L${x1} ${y1}` : ` C${x0} ${my + (y1 - y0) * 0.35} ${x1} ${my - (y1 - y0) * 0.35} ${x1} ${y1}`;
      }
      base.setAttribute("d", d); draw.setAttribute("d", d);
      len = draw.getTotalLength();
      draw.style.strokeDasharray = `${len} ${len}`;
      progress();
    };
    const progress = () => {
      if (still.matches) { draw.style.strokeDashoffset = 0; return; }
      const r = board.getBoundingClientRect();
      const vh = window.innerHeight;
      const k = Math.min(1, Math.max(0, (vh * 0.75 - r.top) / (r.height)));
      draw.style.strokeDashoffset = len * (1 - k);
    };
    let tk = false;
    window.addEventListener("scroll", () => { if (!tk) { tk = true; requestAnimationFrame(() => { tk = false; progress(); }); } }, { passive: true });
    window.addEventListener("resize", layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    window.addEventListener("load", layout);
    layout();
  }

  /* About: the portrait composition settles when it enters the view */
  const about = document.querySelector(".about");
  if (about) onView(about, (inView) => { if (inView) about.classList.add("is-in"); }, { threshold: 0.3 });

  /* Inquiry form */
  const form = document.querySelector("#inquiry-form");
  if (!form) return;
  const t = JSON.parse(form.dataset.messages);
  const status = form.querySelector(".form-status");
  const submit = form.querySelector("button[type=submit]");
  const submitLabel = submit.innerHTML;
  const fields = [...form.querySelectorAll("[data-validate]")];

  const check = (el) => {
    const msg = form.querySelector(`#${el.id}-error`);
    let error = "";
    if (el.validity.valueMissing) error = t.required;
    else if (el.validity.typeMismatch) error = t.email;
    el.setAttribute("aria-invalid", error ? "true" : "false");
    if (msg) msg.textContent = error;
    return !error;
  };
  fields.forEach((el) => {
    el.addEventListener("blur", () => { if (el.value) check(el); });
    el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") check(el); });
  });
  const show = (kind, text) => {
    status.hidden = false;
    status.className = `form-status is-${kind}`;
    status.textContent = text;
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const results = fields.map(check);
    const firstBad = fields[results.indexOf(false)];
    if (firstBad) { firstBad.focus(); return; }
    if (form.querySelector(".hp input").value) return;
    if (!FORM_ENDPOINT) { show("error", t.notConnected); return; }
    submit.disabled = true;
    submit.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${t.sending}`;
    status.hidden = true;
    try {
      const res = await fetch(FORM_ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      fields.forEach((el) => el.removeAttribute("aria-invalid"));
      show("ok", t.sent);
    } catch {
      show("error", t.failed);
    } finally {
      submit.disabled = false;
      submit.innerHTML = submitLabel;
    }
  });
})();
