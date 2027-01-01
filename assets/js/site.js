/* Google Analytics 4 measurement ID. Empty means no tracking. */
const GA4_ID = "G-DZGZHSYVD8";
/* Ask visitors before Analytics loads. Set to false to remove the banner and always load Analytics. */
const ASK_CONSENT = true;

{
  const loadAnalytics = () => {
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA4_ID);
    document.head.append(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA4_ID);
  };

  /* Visitor's choice: "yes", "no" or null when not asked yet */
  const KEY = "analytics-consent";
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = v => { try { localStorage.setItem(KEY, v); } catch { /* storage blocked: ask again next time */ } };
  let running = false;
  const start = () => { if (!running) { running = true; loadAnalytics(); } };
  const clearCookies = () => {
    for (const c of document.cookie.split("; ")) {
      const name = c.split("=")[0];
      if (!name.startsWith("_ga")) continue;
      for (const d of ["", "; domain=" + location.hostname]) document.cookie = name + "=; path=/; max-age=0" + d;
    }
  };

  const ask = () => {
    if (document.querySelector(".consent")) return;
    const box = document.createElement("section");
    box.className = "consent";
    box.setAttribute("aria-label", "Cookie choice");
    box.innerHTML = `<p>May this site use Google Analytics cookies to count visits? It works the same if you decline.</p>
      <div><button type="button" data-v="no">Decline</button><button type="button" data-v="yes">Accept</button></div>`;
    box.addEventListener("click", e => {
      const v = e.target.dataset.v;
      if (!v) return;
      save(v);
      box.remove();
      if (v === "yes") start();
      else { clearCookies(); if (running) location.reload(); }
    });
    document.body.append(box);
  };

  if (GA4_ID && !ASK_CONSENT) start();
  if (GA4_ID && ASK_CONSENT) {
    const choice = read();
    if (choice === "yes") start();
    else if (choice !== "no") ask();
    const links = document.querySelector(".end .links");
    if (links) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "choice"; b.textContent = "Cookie settings";
      b.addEventListener("click", ask);
      links.append(b);
    }
  }

  /* Phone menu */
  const menu = document.querySelector(".menu"), nav = document.querySelector(".nav");
  if (menu && nav) {
    const set = open => { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", open); };
    menu.addEventListener("click", () => set(!nav.classList.contains("open")));
    document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
  }

  /* Vapour cloud illustration, drawn as wrapped interferogram phase.
     Microgravity: a hemispherical cloud first, then a tall jet-like cloud (Marangoni jet).
     Electric field: a hemispherical cloud first, then a low cloud that spreads sideways.
     Both follow the ARLES interferograms. Ground: heavy vapour lies flat along the plate. */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PLAY = 11; /* seconds until the picture has settled */
  const FRAG = `precision highp float;
uniform vec2 size,drop;uniform float t,g,e,scale;
const float R=.2,PLAY=${PLAY}.;
float vapour(vec2 p){
  float x=abs(p.x),y=p.y,grow=1.-exp(-t*.55),dev=smoothstep(2.5,PLAY,t);
  float jet=dev*(1.-e)*exp(-14.*g),el=dev*e,w=.24+.62*y;
  float pull=1.+1.3*jet*exp(-x*x/(w*w))*smoothstep(-.12,.5,y);
  float h=.40-.07*smoothstep(.1,.5,x)+.2*smoothstep(.6,1.4,x);
  float push=1.+1.2*el*pow(min(y/h,2.2),4.);
  float r=max(length(vec2(x*(1.-.5*g),y*(1.+.7*g)*push/pull)),R);
  return R/r*exp(-pow((r-R)/(.25+1.25*grow),2.));
}
void main(){
  float px=1./(size.y*scale);
  vec2 p=(gl_FragCoord.xy-drop*size)*px;
  vec2 q=vec2(p.x,max(p.y,0.));
  float c=vapour(q);
  float w=clamp(5.2*length(vec2(vapour(q+vec2(px,0.))-c,vapour(q+vec2(0.,px))-c)),.0001,.5);
  float f=fract(c*5.2);
  f=f<1.-w?f/(1.-w):(1.-f)/w;
  vec3 base=vec3(.0235,.051,.141),lo=vec3(.012,.027,.085),hi=vec3(.80,.87,1.);
  float a=smoothstep(.035,.30,c)*(1.-smoothstep(1.05,1.5,p.y)); /* fade before the headline */
  vec3 col=mix(base,mix(lo,hi,f*f*(.35+.65*a)),a);
  px*=1.5;
  float cap=length(vec2(p.x,p.y+.13))-.238;
  vec3 liquid=mix(vec3(1.,.36,.12),vec3(1.,.62,.42),smoothstep(-.02,.12,p.y-p.x*.25));
  col=mix(liquid,col,smoothstep(-px,px,cap));
  col=mix(col,vec3(.012,.024,.075),smoothstep(px,-px,p.y));
  gl_FragColor=vec4(col,1.);
}`;

  const field = canvas => {
    const gl = canvas.getContext("webgl", { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n);
    const U = { size: u("size"), drop: u("drop"), t: u("t"), g: u("g"), e: u("e"), scale: u("scale") };
    const g0 = +canvas.dataset.g || 0;
    const state = { g: g0, now: g0, e: 0, t: still ? PLAY : 0, last: 0, on: false, raf: 0 };
    const draw = () => {
      const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.size, w, h);
      if (canvas.dataset.view === "home") {
        /* The plate sits just above the buttons, whatever their height */
        const slim = canvas.clientWidth < 900, box = canvas.getBoundingClientRect();
        const foot = canvas.parentElement.querySelector(".seg").getBoundingClientRect();
        const floor = (box.bottom - foot.top + 22) / box.height;
        gl.uniform2f(U.drop, slim ? .5 : .8, floor);
        gl.uniform1f(U.scale, (slim ? 195 : 325) / box.height);
      } else {
        gl.uniform2f(U.drop, .5, .1);
        gl.uniform1f(U.scale, .5);
      }
      gl.uniform1f(U.t, state.t);
      gl.uniform1f(U.g, state.now);
      gl.uniform1f(U.e, state.e);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const settled = () => state.t >= PLAY && Math.abs(state.g - state.now) < .002;
    const loop = ms => {
      const dt = state.last ? Math.min((ms - state.last) / 1000, .1) : 0;
      state.last = ms;
      state.t = Math.min(state.t + dt, PLAY);
      state.now += (state.g - state.now) * Math.min(1, dt * 4);
      if (settled()) state.now = state.g;
      draw();
      state.raf = state.on && !settled() ? requestAnimationFrame(loop) : 0;
      if (!state.raf) state.last = 0;
    };
    const kick = () => {
      if (still) { state.now = state.g; requestAnimationFrame(draw); }
      else if (state.on && !state.raf) state.raf = requestAnimationFrame(loop);
    };
    const seen = new IntersectionObserver(es => { state.on = es[es.length - 1].isIntersecting; kick(); });
    seen.observe(canvas);
    const sized = new ResizeObserver(() => requestAnimationFrame(draw));
    sized.observe(canvas);
    /* replay: start again from the young cloud */
    return (v, replay, e = 0) => {
      state.g = v; state.e = e;
      if (replay && !still) { state.t = 0; state.now = v; }
      kick();
    };
  };

  for (const canvas of document.querySelectorAll(".fringe")) {
    const set = field(canvas);
    const box = canvas.closest("[data-field]");
    if (!set || !box) continue;
    const btns = [...box.querySelectorAll("[data-set]")], note = box.querySelector("[data-note]");
    for (const b of btns) b.addEventListener("click", () => {
      set(+b.dataset.set, true, +b.dataset.e || 0);
      if (note) note.textContent = b.dataset.say;
      for (const o of btns) o.setAttribute("aria-pressed", o === b);
    });
    const range = box.querySelector("input[type=range]"), out = box.querySelector("output");
    if (range) {
      let before = +range.value / 100;
      const show = () => {
        const v = +range.value / 100;
        set(v, v === 0 && before > 0);
        before = v;
        out.textContent = v === 0 ? "0 g: a round cloud grows into a Marangoni jet"
          : v === 1 ? "1 g: heavy vapour sinks and spreads along the plate"
          : v.toFixed(2) + " g: buoyancy hides the jet and the cloud flattens";
        range.setAttribute("aria-valuetext", out.textContent);
      };
      range.addEventListener("input", show); show();
    }
  }

  /* Parabolic flight: aircraft, injection and vapour share one clock, in seconds */
  const flight = document.querySelector("[data-flight]");
  if (flight) {
    const UP = 2.6, STOP = 6.4, WET = 5.2, OUT = 11, END = 12.6;
    const $ = n => flight.querySelector("[data-" + n + "]");
    const part = { fade: $("fade"), rings: $("rings"), drop: $("drop"), front: $("front"), fill: $("fill"), plunger: $("plunger"), tip: $("tip"), plane: $("plane") };
    const word = part.tip.querySelector("text"), btn = document.querySelector("[data-flight-btn]");
    const ramp = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
    const rings = Array.from({ length: 9 }, () => part.rings.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path")));

    const place = t => {
      let x, y, dx, dy;
      if (t < UP) {
        const s = .3 + .7 * t / UP, r = 1 - s;
        x = 10 * r ** 3 + 270 * r * r * s + 390 * r * s * s + 170 * s ** 3;
        y = 556 * r ** 3 + 1668 * r * r * s + 1539 * r * s * s + 450 * s ** 3;
        dx = 240 * r * r + 240 * r * s + 120 * s * s; dy = -258 * r * s - 189 * s * s;
      } else {
        const s = .9 * ramp(UP, OUT, t);
        x = 170 + 280 * s; y = 450 - 440 * s * (1 - s);
        dx = 280; dy = -440 * (1 - 2 * s);
      }
      const l = Math.hypot(dx, dy);
      return [x + 26 * dy / l, y - 26 * dx / l, Math.atan2(dy, dx) * 180 / Math.PI];
    };

    const draw = t => {
      const [x, y, turn] = place(t);
      part.plane.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`);
      const push = 526 - 34 * ramp(UP, STOP, t);
      part.fill.setAttribute("d", `M386 92H${push.toFixed(1)}V128H386z`);
      part.plunger.setAttribute("transform", `translate(${push.toFixed(1)} 0)`);
      part.front.setAttribute("d", `M160 217V${(217 - 54 * ramp(UP, WET, t)).toFixed(1)}`);
      const a = 17 * Math.sqrt(ramp(WET, STOP, t));
      part.drop.setAttribute("d", `M${160 - a} 164A${a} ${a} 0 0 1 ${160 + a} 164z`);
      const front = t > WET + .3 ? 12 + 150 * (1 - Math.exp((WET + .3 - t) / 2.8)) : 0;
      rings.forEach((ring, k) => {
        const r0 = front * .74 ** k, wave = .085 * ramp(50, 120, r0);
        ring.style.opacity = ramp(17, 22, r0) * (1 - .45 * ramp(80, 160, r0));
        ring.setAttribute("stroke-width", 2 + 1.6 * ramp(20, 80, r0));
        let d = "";
        for (let i = 0; i <= 48; i++) {
          const q = Math.PI * i / 48, r = r0 * (1 + wave * (Math.sin(3 * q + .5 * t + k) + .6 * Math.sin(5 * q - .4 * t)));
          d += (i ? "L" : "M") + (160 + r * Math.cos(q)).toFixed(1) + " " + (164 - r * Math.sin(q)).toFixed(1);
        }
        ring.setAttribute("d", d);
      });
      part.fade.style.opacity = 1 - ramp(END - .6, END, t);
      const begin = t < STOP - 1;
      word.textContent = begin ? "Injection starts" : "Injection stops";
      const from = begin ? UP : STOP;
      part.tip.setAttribute("opacity", ramp(from, from + .3, t) * (1 - ramp(from + 2, from + 2.3, t)));
      part.tip.setAttribute("transform", `translate(${(push + 4 - 470).toFixed(1)} 0)`);
    };

    let t = still ? 10 : 0, last = 0, raf = 0, seen = false, play = !still;
    const loop = ms => {
      if (last) t = (t + Math.min((ms - last) / 1000, .1)) % END;
      last = ms;
      draw(t);
      raf = seen && play ? requestAnimationFrame(loop) : 0;
      if (!raf) last = 0;
    };
    const kick = () => { if (seen && play && !raf) raf = requestAnimationFrame(loop); };
    const label = () => { btn.textContent = play ? "Pause" : "Play"; btn.setAttribute("aria-label", btn.textContent + " animation"); };
    btn.hidden = false;
    btn.addEventListener("click", () => { play = !play; label(); kick(); });
    label(); draw(t);
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; kick(); }).observe(flight);
  }

  /* Electrolysis: play the bubble drawing again */
  const again = document.querySelector("[data-replay]");
  if (again && !still) {
    again.hidden = false;
    again.addEventListener("click", () => {
      for (const a of document.querySelector(".cell").getAnimations({ subtree: true })) { a.cancel(); a.play(); }
    });
  }

  /* Electrolysis: bubble film with its measured width */
  const film = document.querySelector(".shot video"), stop = document.querySelector("[data-film]");
  if (film && stop) {
    const plot = document.querySelector(".trace"), dot = plot.querySelector("circle"), w = JSON.parse(plot.dataset.w);
    let held = still;
    const label = () => { stop.textContent = film.paused ? "Play" : "Pause"; };
    const play = () => { film.play().catch(() => {}); };
    const tick = () => {
      const i = Math.min(w.length - 1, Math.floor(film.currentTime * 31.25));
      dot.setAttribute("cx", 58 + i * 570 / 328);
      dot.setAttribute("cy", 206 - w[i] / 371 * 170);
      if (!film.paused) requestAnimationFrame(tick);
    };
    film.controls = false;
    stop.hidden = false;
    film.addEventListener("play", () => { label(); tick(); });
    film.addEventListener("pause", label);
    film.addEventListener("seeked", tick);
    stop.addEventListener("click", () => { held = !film.paused; held ? film.pause() : play(); });
    new IntersectionObserver(e => { e[0].isIntersecting ? held || play() : film.pause(); }, { threshold: .3 }).observe(film);
    label();
  }

  /* Publications: search and topic filter */
  const find = document.querySelector("#find");
  if (find) {
    const items = [...document.querySelectorAll(".pub")], count = document.querySelector("#count");
    const btns = [...document.querySelectorAll("[data-topic]")];
    let topic = "all";
    const run = () => {
      const q = find.value.trim().toLowerCase();
      let n = 0;
      for (const li of items) {
        const ok = (topic === "all" || li.dataset.tags.split(" ").includes(topic)) && li.textContent.toLowerCase().includes(q);
        li.hidden = !ok; n += ok;
      }
      count.textContent = n ? n + (n === 1 ? " entry" : " entries") : "No entries match. Clear the search or choose All topics.";
    };
    find.addEventListener("input", run);
    for (const b of btns) b.addEventListener("click", () => {
      topic = b.dataset.topic;
      for (const o of btns) o.setAttribute("aria-pressed", o === b);
      run();
    });
    run();
  }
}
