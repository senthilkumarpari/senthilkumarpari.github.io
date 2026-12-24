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
