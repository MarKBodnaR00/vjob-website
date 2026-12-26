/* VJob – a térbeli V-jel (WebGL2, külső könyvtár nélkül).
   Használat: <div data-v3d><img src="…/v3d.webp" alt=""></div> – a kép a tartalék, ez látszik azonnal.
   A kép helyére csak akkor kerül az élő 3D, ha a gép tényleg tudja: van WebGL2 és videókártya, nincs kérve kevesebb mozgás,
   nincs adattakarékos mód. Ha a rajzolás lassú, marad a kép. Magától nem mozog: betöltéskor egyszer körbefordul, utána csak az
   egérre, telefonon a görgetésre és a „fordul” eseményre mozdul. Nyugalomban nem rajzol, így nem meríti az akkumulátort.
   Az előkészítés az oldal teljes betöltése után, kis részletekben történik, hogy közben az oldal ne akadjon meg. */

/* A jel körvonala a logó képéről (960 × 790 képpont): elöl a nyíl, mögötte a V. */
const ELOL = [[14, 60], [120, 212], [196, 312], [250, 356], [312, 372], [372, 354], [430, 316], [676, 131], [600, 42], [946, 12], [853, 312], [783, 244], [322, 598]];
const HATUL = [[14, 60], [236, 66], [268, 88], [424, 366], [452, 384], [482, 366], [540, 280], [700, 300], [476, 742], [434, 776], [392, 742]];

/** Előjeles távolság egy sokszögtől (belül negatív); ebből lesz a lekerekített, vastag forma. */
function tavolsag(p, x, y) {
    let d = Infinity, bent = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const ex = p[j][0] - p[i][0], ey = p[j][1] - p[i][1], wx = x - p[i][0], wy = y - p[i][1];
        const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        if ((p[i][1] > y) !== (p[j][1] > y) && x < (ex * (y - p[i][1])) / ey + p[i][0]) bent = !bent;
    }
    return (bent ? -1 : 1) * Math.sqrt(d);
}
const SZ = 256, M = 224; // a távolságtérkép mérete; a [-1,5; 1,5] × [-1,3; 1,3] tartományt fedi
function* terkepEpito() {
    const at = (p) => p.map(([x, y]) => [(x - 480) / 400, (395 - y) / 400]);
    const e = at(ELOL), h = at(HATUL), ki = new Float32Array(SZ * M * 2);
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < SZ; i++) {
        const x = ((i + .5) / SZ - .5) * 3, y = ((j + .5) / M - .5) * 2.6;
        ki[k++] = tavolsag(e, x, y); ki[k++] = tavolsag(h, x, y);
        if (i === SZ - 1) yield;
    }
    // enyhe elmosás: ettől lesznek a sarkok gömbölyűek
    const be = new Float32Array(Math.max(SZ, M));
    for (let kor = 0; kor < 3; kor++) for (const [lep, sor, hossz, db] of [[2, SZ * 2, SZ, M], [SZ * 2, 2, M, SZ]]) for (let cs = 0; cs < 2; cs++) for (let s = 0; s < db; s++) {
        const o = s * sor + cs;
        for (let i = 0; i < hossz; i++) be[i] = ki[o + i * lep];
        for (let i = 0; i < hossz; i++) { let ossz = 0; for (let j = -3; j <= 3; j++) ossz += be[Math.max(0, Math.min(hossz - 1, i + j))]; ki[o + i * lep] = ossz / 7; }
        yield;
    }
    return ki;
}
function terkep() { const g = terkepEpito(); for (;;) { const k = g.next(); if (k.done) return k.value; } }
const varj = (ezred) => new Promise((k) => setTimeout(k, ezred));
/** Ugyanaz, legfeljebb 6 ezredmásodperces részletekben; ha közben már nem kell (kell() hamis), abbahagyja. */
async function terkepReszletben(kell) {
    const g = terkepEpito();
    while (kell()) {
        const eddig = performance.now() + 6;
        do { const k = g.next(); if (k.done) return k.value; } while (performance.now() < eddig);
        await varj(0);
    }
    return null;
}

const CSUCS = "#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }";
export const KEP = `#version 300 es
precision highp float;
uniform vec2 uMeret; uniform mat3 uForg; uniform sampler2D uTerkep; uniform float uSima;
out vec4 ki;
float lekerek(float d, float z, float fel, float r) { vec2 w = vec2(d + r, abs(z) - fel + r); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }
float forma(vec3 p) {
    vec2 h = p.xy / vec2(3., 2.6) + .5; vec2 s = texture(uTerkep, h).rg; vec2 k = clamp(h, 0., 1.);
    s += length((h - k) * vec2(3., 2.6));
    float hajlit = .13 + .30 * smoothstep(-.35, 1.25, p.x) - .20 * smoothstep(-.35, -1.15, p.x);
    float e = lekerek(s.r - .02, p.z - hajlit, .085 + .06 * smoothstep(.01, -.20, s.r), .084);
    float b = lekerek(s.g - .024, p.z + .15, .085 + .06 * smoothstep(.01, -.20, s.g), .084);
    float q = clamp(.5 + .5 * (b - e) / .035, 0., 1.);
    return mix(b, e, q) - .035 * q * (1. - q);
}
vec3 normal(vec3 p) { vec2 e = vec2(.012, -.012); return normalize(e.xyy * forma(p + e.xyy) + e.yyx * forma(p + e.yyx) + e.yxy * forma(p + e.yxy) + e.xxx * forma(p + e.xxx)); }
float folt(vec3 r, vec3 i, float a, float b) { return smoothstep(a, b, dot(r, normalize(i))); }
vec3 kornyezet(vec3 r) {
    vec3 c = mix(vec3(.05, .02, .16), vec3(.36, .20, .72), smoothstep(-.7, .9, r.y));
    c += vec3(1., .97, 1.) * 1.55 * folt(r, vec3(-.35, .85, .45), .62, .97);
    c += vec3(1., .42, .88) * 1.15 * folt(r, vec3(.95, .10, .45), .58, .98);
    c += vec3(.36, 1., .78) * 1.35 * folt(r, vec3(-.85, -.35, .35), .52, .97);
    c += vec3(.45, .72, 1.) * .75 * folt(r, vec3(.35, -.80, .45), .62, .97);
    return c;
}
void main() {
    vec2 uv = (gl_FragCoord.xy * 2. - uMeret) / uMeret.y;
    vec3 kam = vec3(0., .02, 6.2), ir = normalize(vec3(uv * .216, -1.));
    mat3 vissza = transpose(uForg); vec3 o = vissza * kam, d = vissza * ir;
    vec3 a = (-vec3(1.45, 1.25, .8) - o) / d, b = (vec3(1.45, 1.25, .8) - o) / d, mi = min(a, b), ma = max(a, b);
    float t = max(max(mi.x, mi.y), mi.z), veg = min(min(ma.x, ma.y), ma.z), kozel = 1., tk = t;
    ki = vec4(0.);
    if (veg < t) return;
    bool talalt = false;
    for (int i = 0; i < 72; i++) {
        float s = forma(o + d * t);
        if (s < kozel) { kozel = s; tk = t; }
        if (s < .0012) { talalt = true; break; }
        t += s * .82;
        if (t > veg) break;
    }
    float kepp = tk * .216 * 2. / uMeret.y, fed = talalt ? 1. : 1. - smoothstep(0., kepp * 1.25, kozel);
    if (fed <= 0.) return;
    vec3 p = o + d * (talalt ? t : tk), n = normal(p), nv = uForg * n, v = -ir;
    float szem = max(dot(nv, v), 0.), fres = .06 + .94 * pow(1. - szem, 4.);
    /* a logó színei: alul lila, a nyíl felé rózsaszín, a csúcsoknál majdnem fehér; fölötte gyöngyházfény */
    float fel = smoothstep(-.95, .95, p.y + .28 * p.x);
    vec3 alap = mix(vec3(.27, .10, .95), vec3(.90, .16, .90), fel);
    alap = mix(alap, vec3(1., .80, 1.), .75 * smoothstep(.62, 1.15, length(p.xy * vec2(.92, 1.)) * smoothstep(.1, .8, p.y)));
    vec3 szivarvany = .5 + .5 * cos(6.2832 * (vec3(.02, .36, .66) + .85 * szem + .22 * p.y - .16 * p.x));
    alap = mix(alap, alap * .55 + szivarvany * .62, .52 * (1. - .45 * szem));
    float arny = 1.; for (int i = 1; i <= 4; i++) { float l = .055 * float(i); arny -= (l - forma(p + n * l)) * 1.9 / float(i); }
    arny = clamp(arny, .18, 1.);
    vec3 feny = normalize(vec3(-.35, .85, .55)); vec3 fo = vissza * feny; float vet = 1.;
    for (int i = 0; i < 14; i++) { float l = .04 + .055 * float(i); vet = min(vet, .5 + 7. * forma(p + n * .02 + fo * l) / l); } vet = clamp(vet, 0., 1.);
    float szort = max(dot(nv, feny), 0.) * vet;
    vec3 c = alap * (.30 + .28 * (nv.y * .5 + .5) + .85 * szort) * arny;
    c += kornyezet(reflect(-v, nv)) * (fres * .9 + .30) * mix(.45, 1., vet) * arny;
    c += vec3(1., .96, 1.) * pow(max(dot(nv, normalize(feny + v)), 0.), 90.) * .9 * vet;
    c = pow(clamp(c / (1. + .16 * c), 0., 1.), vec3(.88));
    ki = vec4(c, 1.) * fed;
}`;

function elokeszit(vaszon, opc) {
    const gl = vaszon.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: !opc.barhol, preserveDrawingBuffer: !!opc.barhol });
    if (!gl) return null;
    const pr = gl.createProgram();
    for (const [fajta, forras] of [[gl.VERTEX_SHADER, CSUCS], [gl.FRAGMENT_SHADER, opc.kep || KEP]]) { const s = gl.createShader(fajta); gl.shaderSource(s, forras); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.bindAttribLocation(pr, 0, "a"); gl.linkProgram(pr);
    return { gl, pr };
}
function befejez({ gl, pr }, vaszon, opc, adat) {
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (opc.barhol) console.log(gl.getAttachedShaders(pr).map((s) => gl.getShaderInfoLog(s)).join("\n")); return null; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, SZ, M, 0, gl.RG, gl.FLOAT, adat);
    for (const [n, e] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, e);
    const u = (n) => gl.getUniformLocation(pr, n), uMeret = u("uMeret"), uForg = u("uForg"), pont = new Uint8Array(4);
    return {
        /** x: bólintás, y: fordulás (fok) */
        rajz(x, y) {
            const a = x * Math.PI / 180, b = y * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
            gl.viewport(0, 0, vaszon.width, vaszon.height); gl.uniform2f(uMeret, vaszon.width, vaszon.height);
            gl.uniformMatrix3fv(uForg, false, [cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        megvar() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pont); }, // bevárja a rajzolást, ezzel mérhető az ideje
        elveszett: () => gl.isContextLost(),
        vege() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
    };
}

/** A rajzoló: egy vászon, egy háromszög, a képpontokat az árnyaló számolja. Hibánál null. */
export function rajzolo(vaszon, opc = {}) { const e = elokeszit(vaszon, opc); return e && befejez(e, vaszon, opc, terkep()); }
/** Ugyanaz, az oldal megakasztása nélkül: az árnyalót a háttérben fordíttatja, ahol a böngésző ezt tudja. */
async function rajzoloReszletben(vaszon, kell) {
    const e = elokeszit(vaszon, {});
    if (!e) return null;
    const adat = await terkepReszletben(kell), par = e.gl.getExtension("KHR_parallel_shader_compile");
    while (par && kell() && !e.gl.isContextLost() && !e.gl.getProgramParameter(e.pr, par.COMPLETION_STATUS_KHR)) await varj(30);
    const r = kell() && !e.gl.isContextLost() ? befejez(e, vaszon, {}, adat) : null;
    if (!r) e.gl.getExtension("WEBGL_lose_context")?.loseContext();
    return r;
}

export const ALAP = { x: 6, y: 18 }; // a nyugalmi állás: ugyanez van a tartalék képen is

const nyugalom = async () => {
    if (document.readyState !== "complete") await new Promise((k) => addEventListener("load", k, { once: true }));
    await new Promise((k) => (window.requestIdleCallback ? requestIdleCallback(k, { timeout: 1500 }) : setTimeout(k, 200)));
};
const foglalt = new WeakSet();

/** Élő 3D egy [data-v3d] elembe. A visszaadott függvény leállítja. */
export function harom(hely, { nyito = true } = {}) {
    const kevesebb = matchMedia("(prefers-reduced-motion: reduce)");
    if (!hely || foglalt.has(hely) || kevesebb.matches || navigator.connection?.saveData) return () => {};
    foglalt.add(hely);
    let kell = true, leall = () => {};
    elo(hely, nyito, kevesebb, () => kell && hely.isConnected && !kevesebb.matches).then((l) => { if (!l) foglalt.delete(hely); else if (kell) leall = l; else l(); }).catch(() => foglalt.delete(hely)); // hibánál a kép marad
    return () => { kell = false; leall(); };
}
async function elo(hely, nyito, kevesebb, kell) {
    await nyugalom();
    if (!kell()) return null;
    const vaszon = document.createElement("canvas");
    vaszon.setAttribute("aria-hidden", "true");
    const r = await rajzoloReszletben(vaszon, kell);
    if (!r) return null;
    let elesseg = Math.min(devicePixelRatio || 1, 2), latszik = true, kesz = false, kep = 0, elozo = 0;
    const all = { ...ALAP }, seb = { x: 0, y: 0 }, cel = { ...ALAP };
    const meret = () => { const d = hely.getBoundingClientRect(); const w = Math.round(d.width * elesseg), m = Math.round(d.height * elesseg); if (w && (vaszon.width !== w || vaszon.height !== m)) { vaszon.width = w; vaszon.height = m; } return w; };
    // próbarajz: előbb egészen kicsiben; ha 24 ezredmásodpercnél lassabb, kisebb felbontás; ha úgy is az, marad a kép
    const mer = () => { r.rajz(all.x, all.y); r.megvar(); const t = performance.now(); r.rajz(all.x, all.y); r.megvar(); return performance.now() - t; };
    const nem = () => { r.vege(); return null; };
    vaszon.width = 60; vaszon.height = 50;
    if (mer() > 12) return nem();
    await varj(0);
    if (!kell() || !meret()) return nem();
    if (mer() > 24) { elesseg = 1; meret(); if (mer() > 24) return nem(); }
    const lep = (most) => {
        kep = 0;
        if (!hely.isConnected || r.elveszett()) return leall();
        const dt = Math.min(.032, (most - elozo) / 1000 || .016); elozo = most;
        let nyugodt = true;
        for (const k of ["x", "y"]) { seb[k] += ((cel[k] - all[k]) * 42 - seb[k] * 11) * dt; all[k] += seb[k] * dt; if (Math.abs(cel[k] - all[k]) > .03 || Math.abs(seb[k]) > .05) nyugodt = false; }
        r.rajz(all.x, all.y);
        if (!kesz) { kesz = true; hely.classList.add("elo"); }
        if (!nyugodt) indul();
    };
    const indul = () => { if (!kep && latszik) kep = requestAnimationFrame(lep); };
    const eger = (e) => { if (e.pointerType === "touch") return; const d = hely.getBoundingClientRect(); const x = (e.clientX - d.left - d.width / 2) / innerWidth, y = (e.clientY - d.top - d.height / 2) / innerHeight; const kor = Math.round((cel.y - ALAP.y) / 360) * 360; cel.y = ALAP.y + kor + Math.max(-1, Math.min(1, x * 1.4)) * 34; cel.x = ALAP.x + Math.max(-1, Math.min(1, y * 1.4)) * 20; indul(); };
    const gorget = () => { if (matchMedia("(hover: hover)").matches) return; const d = hely.getBoundingClientRect(); const s = Math.max(-1, Math.min(1, (d.top + d.height / 2 - innerHeight * .45) / innerHeight)); const kor = Math.round((cel.y - ALAP.y) / 360) * 360; cel.y = ALAP.y + kor + s * 30; cel.x = ALAP.x - s * 10; indul(); };
    const fordul = () => { cel.y += 360; indul(); };
    const figyelo = new IntersectionObserver((l) => { latszik = l[l.length - 1].isIntersecting; if (latszik) { elozo = 0; indul(); } });
    const atmeretez = new ResizeObserver(() => { if (meret()) { elozo = 0; indul(); } });
    const leall = () => { cancelAnimationFrame(kep); figyelo.disconnect(); atmeretez.disconnect(); removeEventListener("pointermove", eger); removeEventListener("scroll", gorget); hely.removeEventListener("fordul", fordul); hely.classList.remove("elo"); vaszon.remove(); foglalt.delete(hely); r.vege(); };
    hely.append(vaszon);
    if (nyito) cel.y += 360; // a nyitó mozdulat: a kép pontos helyzetéből indul, egyszer körbefordul
    figyelo.observe(hely); atmeretez.observe(hely);
    addEventListener("pointermove", eger, { passive: true }); addEventListener("scroll", gorget, { passive: true }); hely.addEventListener("fordul", fordul);
    kevesebb.addEventListener("change", () => kevesebb.matches && leall(), { once: true });
    indul();
    return leall;
}

// a sima oldalakon (csomagok.html) magától elindul; a portál a belépő képernyő kirajzolása után hívja
for (const e of document.querySelectorAll("[data-v3d]")) harom(e);
