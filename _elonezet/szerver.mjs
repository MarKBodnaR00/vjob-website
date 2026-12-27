// VJob Business – helyi előnézet, leválasztva az élő szolgáltatásokról.
//
//   node _elonezet/szerver.mjs            →  http://127.0.0.1:8124/csomagok.html
//
// Az oldal valódi fájljait szolgálja ki, de a kiadott HTML-ben a Firebase webcímeit a helyi utánzatokra cseréli, és olyan
// biztonsági fejlécet (CSP) ad mellé, amely minden külső kapcsolatot tilt. A lemezen lévő fájlokhoz nem nyúl.
// Csak a saját gépről érhető el (127.0.0.1). Nem kell hozzá telepíteni semmit.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GYOKER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIPUS = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
    + "font-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'self'; base-uri 'none'";
const FIREBASE = /https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-(?:app|auth|functions))\.js/g;

/** Egy kérésre adott válasz: { allapot, tipus, torzs }. A tesztek is ezt használják (szerver indítása nélkül). */
export function valasz(utvonal, { sav = true, gyoker = GYOKER } = {}) {
    let ut;
    try { ut = decodeURIComponent(utvonal.split(/[?#]/)[0]); } catch (e) { return { allapot: 400, tipus: TIPUS[".txt"], torzs: "Hibás cím" }; }
    let fajl = path.resolve(gyoker, "." + ut);
    const rel = path.relative(gyoker, fajl);
    // A rejtett mappák (.git, .claude) és a repón kívüli fájlok nem kérhetők le.
    if (rel.startsWith("..") || path.isAbsolute(rel) || rel.split(path.sep).some((r) => r.startsWith("."))) return { allapot: 404, tipus: TIPUS[".txt"], torzs: "Nincs ilyen oldal" };
    if (fs.existsSync(fajl) && fs.statSync(fajl).isDirectory()) {
        if (!ut.endsWith("/")) return { allapot: 301, hova: ut + "/", tipus: TIPUS[".txt"], torzs: "" };
        fajl = path.join(fajl, "index.html");
    }
    // Az előnézet saját fájljai mindig innen jönnek, akkor is, ha a kiszolgált oldal egy régebbi másolat.
    if (rel.split(path.sep)[0] === "_elonezet") fajl = path.resolve(GYOKER, rel);
    if (!fs.existsSync(fajl)) return { allapot: 404, tipus: TIPUS[".txt"], torzs: "Nincs ilyen oldal" };
    const tipus = TIPUS[path.extname(fajl).toLowerCase()] || "application/octet-stream";
    if (!fajl.endsWith(".html")) return { allapot: 200, tipus, torzs: fs.readFileSync(fajl) };
    let html = fs.readFileSync(fajl, "utf8").replace(FIREBASE, "/_elonezet/$1.js");
    if (sav) html = html.replace("</body>", '<script type="module" src="/_elonezet/sav.js"></script>\n</body>');
    return { allapot: 200, tipus, torzs: html };
}

export const fejlec = (v) => ({ "content-type": v.tipus, "cache-control": "no-store", "content-security-policy": CSP, "referrer-policy": "no-referrer", ...(v.hova ? { location: v.hova } : {}) });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const port = Number(process.env.PORT) || 8124;
    http.createServer((ker, val) => {
        const v = valasz(ker.url || "/");
        val.writeHead(v.allapot, fejlec(v));
        val.end(ker.method === "HEAD" ? undefined : v.torzs);
    }).listen(port, "127.0.0.1", () => {
        console.log(`VJob Business előnézet (kitalált adatokkal): http://127.0.0.1:${port}/csomagok.html  ·  portál: http://127.0.0.1:${port}/business/`);
    });
}
