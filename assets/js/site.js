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

  /* Vapour cloud illustration: diffusion around a droplet, drawn as wrapped interferogram phase */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FRAG = `precision highp float;
uniform vec2 size,drop;uniform float t,g,scale;
void main(){
  vec2 p=(gl_FragCoord.xy-drop*size)/(size.y*scale);
  float dance=(1.-g)*.035*(sin(t*1.7)+.6*sin(t*2.9+1.));
  float y=max(p.y,0.);
  vec2 q=vec2(p.x*mix(1.,.36,g),(y-dance*smoothstep(0.,1.2,y))*mix(1.,2.5,g));
  float R=.2,r=max(length(q),R);
  float reach=1.9+.12*sin(t*.35);
  float c=R/r*exp(-pow(r/reach,2.));
  float ph=c*11.;
  float w=clamp(11.*(R/(r*r)+2.*r*R/(r*reach*reach))*length(vec2(mix(1.,.36,g),mix(1.,2.5,g)))/(size.y*scale)*.9,.0001,.5);
  float f=fract(ph);
  f=f<1.-w?f/(1.-w):(1.-f)/w;
  vec3 base=vec3(.082,.251,.722),lo=vec3(.045,.16,.5),hi=vec3(.80,.87,1.);
  float a=smoothstep(.035,.30,c);
  vec3 col=mix(base,mix(lo,hi,f*f*(.35+.65*a)),a);
  float px=1.5/(size.y*scale);
  float cap=length(vec2(p.x,p.y+.13))-.238;
  vec3 liquid=mix(vec3(1.,.36,.12),vec3(1.,.62,.42),smoothstep(-.02,.12,p.y-p.x*.25));
  col=mix(liquid,col,smoothstep(-px,px,cap));
  col=mix(col,vec3(.047,.165,.502),smoothstep(px,-px,p.y));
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
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "a");
    const loc = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(pr, n);
    const U = { size: u("size"), drop: u("drop"), t: u("t"), g: u("g"), scale: u("scale") };
    const state = { g: +canvas.dataset.g || 0, now: +canvas.dataset.g || 0, on: false, raf: 0 };
    const draw = ms => {
      const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      state.now = still ? state.g : state.now + (state.g - state.now) * .06;
      const home = canvas.dataset.view === "home", slim = canvas.clientWidth < 900;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.size, w, h);
      gl.uniform2f(U.drop, home ? (slim ? .5 : .7) : .5, home ? (slim ? .17 : .16) : .1);
      gl.uniform1f(U.scale, home ? (slim ? .3 : .55) : .62);
      gl.uniform1f(U.t, still ? 0 : ms / 1000);
      gl.uniform1f(U.g, state.now);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = ms => { draw(ms); state.raf = state.on ? requestAnimationFrame(loop) : 0; };
    const kick = () => { if (still) requestAnimationFrame(draw); else if (state.on && !state.raf) state.raf = requestAnimationFrame(loop); };
    const seen = new IntersectionObserver(es => { state.on = es[es.length - 1].isIntersecting; kick(); });
    seen.observe(canvas);
    const sized = new ResizeObserver(() => requestAnimationFrame(draw));
    sized.observe(canvas);
    return v => { state.g = v; kick(); };
  };

  for (const canvas of document.querySelectorAll(".fringe")) {
    const set = field(canvas);
    const box = canvas.closest("[data-field]");
    if (!set || !box) continue;
    const btns = [...box.querySelectorAll("[data-set]")];
    for (const b of btns) b.addEventListener("click", () => {
      set(+b.dataset.set);
      for (const o of btns) o.setAttribute("aria-pressed", o === b);
    });
    const range = box.querySelector("input[type=range]"), out = box.querySelector("output");
    if (range) {
      const show = () => {
        const v = +range.value / 100;
        set(v);
        out.textContent = v === 0 ? "0 g: vapour spreads evenly in all directions"
          : v === 1 ? "1 g: heavy vapour sinks and spreads along the plate"
          : v.toFixed(2) + " g: the cloud flattens as gravity grows";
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
