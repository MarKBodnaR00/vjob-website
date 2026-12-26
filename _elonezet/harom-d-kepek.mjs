/* A térbeli állóképek elkészítése az assets/harom-d.js rajzolójával (nem része az oldalnak, csak ha a forma vagy a szín változik):
     $env:PLAYWRIGHT="<a playwright csomag mappája>"; node _elonezet/harom-d-kepek.mjs
   Kimenet: assets/img/v3d.webp (a V-jel tartalék képe) és assets/img/ido-1|7|14|30.webp (a csomagok időgyűrűi: a menta rész a 30 napból kifizetett idő). */
import fs from "fs"; import path from "path"; import { createRequire } from "module"; import { fileURLToPath } from "url";
const itt = path.dirname(fileURLToPath(import.meta.url)), gyoker = path.dirname(itt);
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext()).newPage();
p.on("console", (m) => console.log(m.text()));
await p.route("**/*", (r) => r.request().url().endsWith(".js") ? r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(gyoker + "/assets/harom-d.js", "utf8") }) : r.fulfill({ contentType: "text/html", body: "<!doctype html><title>3D</title>" }));
await p.goto("http://kepek.localhost/");
const kepek = await p.evaluate(async () => {
    const { rajzolo, KEP, ALAP } = await import("/harom-d.js");
    const csere = (s, a, b) => { if (!s.includes(a)) throw new Error("nincs meg: " + a.slice(0, 50)); return s.replace(a, () => b); };
    const forma = KEP.slice(KEP.indexOf("float forma(vec3 p) {"), KEP.indexOf("vec3 normal(vec3 p)"));
    const gyuru = (f) => { // időgyűrű: vastag menta ív a kifizetett időnek, vékony lila pálya a többinek
        let k = csere(KEP.replaceAll(".216", ".180"), forma, `
const float RESZ = ${f.toFixed(5)};
vec2 ketto(vec3 p) {
    float t = length(vec2(length(p.xy) - .80, p.z));
    float fel = 3.14159 * RESZ - ${f < 1 ? "min(.27, 3.14159 * RESZ)" : "0."}, k = fel + ${f < 1 ? "min(.27, 3.14159 * RESZ)" : "0."};
    vec2 e = vec2(p.x * cos(k) - p.y * sin(k), p.x * sin(k) + p.y * cos(k)); e.x = abs(e.x);
    float iv = ${f < 1 ? "atan(e.x, e.y) < fel ? t : length(vec3(e - .80 * vec2(sin(fel), cos(fel)), p.z))" : "t"};
    return vec2(iv - .235, t - .105);
}
float forma(vec3 p) { vec2 k = ketto(p); return min(k.x, k.y); }
`);
        k = csere(k, "vec3 alap = mix(vec3(.27, .10, .95), vec3(.90, .16, .90), fel);", "vec2 kt = ketto(p); bool ido = kt.x < kt.y; vec3 alap = ido ? mix(vec3(.02, .62, .56), vec3(.22, .98, .66), fel) : mix(vec3(.30, .20, .78), vec3(.62, .42, .95), fel);");
        const i = k.indexOf("    alap = mix(alap, vec3(1., .80, 1.)"), j = k.indexOf("\n", i); k = k.slice(0, i) + k.slice(j + 1);
        return csere(k, ".52 * (1. - .45 * szem)", ".30 * (1. - .45 * szem)");
    };
    // háromszoros méretben rajzol, és kicsinyít: így sima a széle
    const keszit = (opc, w, h, x, y) => { const v = document.createElement("canvas"); v.width = w * 3; v.height = h * 3; const r = rajzolo(v, { barhol: true, ...opc }); if (!r) throw new Error("nincs WebGL2"); r.rajz(x, y); r.megvar();
        let be = v; for (const n of [2, 1]) { const ki = document.createElement("canvas"); ki.width = w * n; ki.height = h * n; const c = ki.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(be, 0, 0, w * n, h * n); be = ki; }
        const d = be.toDataURL("image/webp", .9); r.vege(); return d; };
    const ki = { v3d: keszit({}, 720, 600, ALAP.x, ALAP.y) };
    for (const n of [1, 7, 14, 30]) ki["ido-" + n] = keszit({ kep: gyuru(n / 30) }, 192, 160, -24, -26);
    return ki;
});
await b.close();
for (const [n, d] of Object.entries(kepek)) { const f = `${gyoker}/assets/img/${n}.webp`; fs.writeFileSync(f, Buffer.from(d.split(",")[1], "base64")); console.log(n, fs.statSync(f).size, "bájt"); }
