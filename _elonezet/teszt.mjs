// VJob Business – működési tesztek a helyi előnézeten (kitalált adatokkal, hálózat nélkül).
//
//   $env:PLAYWRIGHT = "<a playwright csomag mappája>"; node _elonezet/teszt.mjs
//
// A böngésző minden kérését ez a program szolgálja ki; ami nem az előnézet címére megy, azt letiltja és hibának jelzi.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { valasz, fejlec } from "./szerver.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const ELO = "6c34e28";    // az élő oldal (main) állapota a 2026-12-26-i élesítés előtt
const ALAP = "6219b3f";   // az a mentés, amelyből ez az ág indult
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CIM = "http://elonezet.localhost";
const kulso = [];
const eredmeny = [];
const csak = process.argv.slice(2).find((x) => !x.startsWith("--")) || "";

const bongeszo = await chromium.launch({ channel: "chrome" });
async function lap(ut, { szel = 1280, mag = 900, tema, nyelv = "hu", elore, ...tobbi } = {}) {
    const c = await bongeszo.newContext({ viewport: { width: szel, height: mag }, locale: "hu-HU", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"], ...tobbi });
    await c.route("**/*", (r) => {
        const u = new URL(r.request().url());
        if (/^(blob|data):/.test(u.protocol)) return r.continue();
        if (u.origin !== CIM) { kulso.push(u.href); return r.abort(); }
        const v = valasz(u.pathname, { sav: false });
        return r.fulfill({ status: v.allapot, headers: fejlec(v), body: v.torzs });
    });
    if (elore) await c.addInitScript(elore);
    if (tema) await c.addInitScript((t) => { if (!localStorage.getItem("vjob_theme")) localStorage.setItem("vjob_theme", t); }, tema);
    const p = await c.newPage(); p.setDefaultTimeout(6000);
    p.hibak = [];
    p.on("pageerror", (e) => p.hibak.push(String(e)));
    const jel = ut.includes("?") ? "&" : "?";
    await p.goto(CIM + ut + (nyelv && !/[?&]lang=/.test(ut) ? `${jel}lang=${nyelv}` : ""));
    await kesz(p);
    return p;
}
async function kesz(p) {
    await p.waitForFunction(() => document.readyState === "complete" && !document.querySelector("[data-tolt]"), null, { timeout: 8000 });
    await p.waitForTimeout(60);
}
const naplo = (p, nev) => p.evaluate((n) => window.__elonezet.naplo.filter((x) => !n || x.nev === n).map((x) => ({ nev: x.nev, adat: x.adat })), nev);
const szoveg = (p, s = "#app") => p.locator(s).innerText().then((x) => x.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, ""));
const biztos = (felt, uzenet) => { if (!felt) throw new Error(uzenet); };
const tart = (hol, mi) => biztos(mi instanceof RegExp ? mi.test(hol) : hol.includes(mi), `nincs benne: ${mi}\n      itt: ${hol.slice(0, 400).replace(/\n/g, " | ")}`);
const nincs = (hol, mi) => biztos(!(mi instanceof RegExp ? mi.test(hol) : hol.includes(mi)), `nem lehetne benne: ${mi}`);
async function t(nev, fn) {
    if (csak && !nev.includes(csak)) return;
    const lapok = [];
    try {
        await fn(async (...a) => { const p = await lap(...a); lapok.push(p); return p; });
        const h = lapok.flatMap((p) => p.hibak);
        biztos(h.length === 0, "hiba az oldalon: " + h.join("; "));
        eredmeny.push([true, nev]);
    } catch (e) { eredmeny.push([false, nev, String(e.message || e).split("\n").slice(0, 14).join("\n")]); }
    await Promise.all(lapok.map((p) => p.context().close()));
}
const BENT = "/business/?bent=1&gyors=1";
const ful = (p, k) => p.locator(`[data-tab="${k}"]`).click().then(() => kesz(p));
const feladatok = [];
const T = (nev, fn) => feladatok.push(() => t(nev, fn));

// ───────── Nyelv: minden oldalon működik a ?lang=, és oldalváltáskor megmarad ─────────
T("a ?lang= minden háromnyelvű oldalon működik, és megmarad", async (lap) => {
    for (const ut of ["/index.html", "/terms.html", "/privacy-policy.html", "/delete-account.html", "/fizetes-eredmeny.html"]) {
        for (const ny of ["en", "de", "hu"]) {
            const p = await lap(`${ut}?lang=${ny}`);
            const mi = () => p.evaluate(() => ({ html: document.documentElement.lang,
                blokk: [...document.querySelectorAll(".lang-content.active,.lang-block.active")].map((e) => e.dataset.langBlock || e.id.replace("lang-", "")).join(),
                gomb: [...new Set([...document.querySelectorAll(".lang-btn.active,.lang-switch button.active")].map((e) => e.textContent.trim().toLowerCase()))].join() }));
            const jo = JSON.stringify({ html: ny, blokk: ny, gomb: ny });
            biztos(JSON.stringify(await mi()) === jo, `${ut} ${ny}: ${JSON.stringify(await mi())}`);
            await p.goto(`${CIM}${ut}`);
            biztos(JSON.stringify(await mi()) === jo, `${ut} ${ny} nem maradt meg`);
        }
        if (ut !== "/fizetes-eredmeny.html") { // kézi váltás után frissítve is a választott nyelv marad
            const v = await lap(`${ut}?lang=de`);
            await v.locator(".lang-content.active .lang-btn, .lang-switcher .lang-btn, .lang-switch button").filter({ hasText: "EN", visible: true }).first().click();
            await v.reload();
            biztos(await v.evaluate(() => document.documentElement.lang + location.search) === "en?lang=en", `${ut}: frissítéskor visszaugrott a nyelv`);
        }
        const rossz = await lap(`${ut}?lang=xx`);
        biztos(await rossz.evaluate(() => document.documentElement.lang) === "hu", `${ut}: ismeretlen nyelvnél magyar kell`);
    }
});
T("a cég országa a választott nyelven", async (lap) => {
    for (const [ny, nev] of [["hu", "Magyarország"], ["en", "Hungary"], ["de", "Ungarn"]]) {
        const p = await lap(BENT, { nyelv: ny });
        await ful(p, "co");
        const dd = await p.locator("dl.adatok").innerText();
        tart(dd, nev);
        for (const mas of ["Magyarország", "Hungary", "Ungarn"].filter((x) => x !== nev)) nincs(dd, mas);
    }
});

// ───────── A kód: mi maradt betűre ugyanaz ─────────
T("a vásárlás és a belépés logikája betűre a régi", async () => {
    const olvas = (mi) => execFileSync("git", ["show", mi], { cwd: REPO, encoding: "utf8", maxBuffer: 2e7 }).replace(/\r\n/g, "\n");
    const { readFileSync } = await import("node:fs");
    const regi = olvas(`${ALAP}:business/index.html`);
    const uj = readFileSync(path.join(REPO, "business/index.html"), "utf8").replace(/\r\n/g, "\n");
    const fn = (s, n) => (s.match(new RegExp(`^    (?:async )?function ${n}\\([\\s\\S]*?^    }\\n`, "m")) || s.match(new RegExp(`^    const ${n} = .*$`, "m")) || [""])[0];
    const nevek = ["purchaseParams", "previewKeyOf", "currentPreview", "ensurePreview", "requestPayment", "refreshQuietly", "loadData", "activateFounder", "founderEligibleAd",
        "openBank", "findOpenPayment", "openPaymentCount", "couponCount", "inviteTabVisible", "describePurchase", "downloadPdf", "savePdf", "pdfError", "money", "durationText", "packName", "adState", "adInfo", "ad", "daysUntil",
        "isReverse", "netOf", "listShown", "refKodBeolvas", "logout", "goTab"];
    const elter = nevek.filter((n) => !fn(regi, n) || fn(regi, n) !== fn(uj, n));
    biztos(elter.length === 0, "eltér vagy hiányzik: " + elter.join(", "));
    const konfig = (s) => s.match(/const firebaseConfig = \{[\s\S]*?\};/)[0];
    biztos(konfig(regi) === konfig(uj), "a Firebase-beállítás megváltozott");
    const jog = execFileSync("git", ["diff", "--name-only", ALAP, "--", "vasarlas.html", "CNAME"], { cwd: REPO, encoding: "utf8" });
    biztos(!jog.trim(), "változott: " + jog);
    biztos(!execFileSync("git", ["diff", "--name-only", "8faf45b", "--", "fizetes-eredmeny.html"], { cwd: REPO, encoding: "utf8" }).trim(), "a régi fizetési oldal változott");
    const NYELVKOD = /<script>(?:(?!<\/script>)[\s\S])*?(?:function setLang|langMeta)[\s\S]*?<\/script>/; // csak a nyelvváltó program; bármi más új szkript hibának számít
    const most = (f) => readFileSync(path.join(REPO, f), "utf8").replace(/\r\n/g, "\n");
    // A két jogi oldalon csak a fejléc logója (2026-12-27) és a nyelvváltó programja (2026-12-30) más: a szöveg és a hivatkozások betűre a régiek.
    const szovegResz = (s) => s.replace(/<style[\s\S]*?<\/style>/g, "").replace(NYELVKOD, "").replace(/<div class="logo-area">[\s\S]*?<\/div>\s*<div class="lang-switcher">/, "[logó]");
    for (const f of ["terms.html", "privacy-policy.html"]) biztos(szovegResz(olvas(`${ALAP}:${f}`)) === szovegResz(most(f)), "a logón kívül más is változott: " + f);
    const elo = execFileSync("git", ["diff", "--name-only", ELO, "--", "verify.html"], { cwd: REPO, encoding: "utf8" }); // ezeket az élő oldalról hoztuk be
    biztos(!elo.trim(), "az élőtől eltér: " + elo);
    // Fióktörlés és új jelszó: a név írásmódja („VJob”) és a fióktörlésnél a nyelvváltó más, semmi egyéb (2026-12-30).
    const torlesResz = (x) => x.replace(NYELVKOD, "");
    biztos(torlesResz(olvas(`${ALAP}:delete-account.html`)).replace("<span>V<em>job</em></span>", "<span>V<em>Job</em></span>") === torlesResz(most("delete-account.html")), "a fióktörlés oldalán más is változott");
    biztos(olvas(`${ELO}:reset-password.html`).replace("V<span>job</span>", "V<span>Job</span>") === most("reset-password.html"), "az új jelszó oldalán más is változott");
    biztos(!/_elonezet/.test(uj), "az éles oldal hivatkozik az előnézetre");
    for (const x of ["fine"]) {
        const sorok = (s) => [...s.matchAll(new RegExp(`^            ${x}: .*$`, "gm"))].map((m) => m[0]).join("\n");
        biztos(sorok(regi) === sorok(uj) && sorok(uj), "megváltozott a jogi mondat: " + x);
    }
});

// ───────── Belépés ─────────
T("kijelentkezve: belépő oldal, nincs céges adat lekérve", async (nyit) => {
    const p = await nyit("/business/?gyors=1");
    tart(await szoveg(p), "Céges belépés");
    const n = (await naplo(p)).map((x) => x.nev);
    biztos(n.every((x) => x === "nyilvanosSzamlalok"), "hívások: " + n);
    biztos(await p.locator("#fiok").isHidden(), "látszik a fiókmenü");
});
for (const [i, mi] of [[0, { hu: /hibás|helytelen/i, en: /incorrect|wrong|invalid/i, de: /falsch|nicht korrekt|ungültig|stimm/i }], [1, { hu: /sok/i, en: /too many/i, de: /zu viele/i }], [2, { hu: /internet|kapcsolat|hálózat/i, en: /connection|network|internet/i, de: /verbindung|internet|netzwerk/i }]]) {
    for (const ny of ["hu", "en", "de"]) T(`belépési hiba ${i} (${ny})`, async (nyit) => {
        const p = await nyit(`/business/?gyors=1&hiba=${i}`, { nyelv: ny });
        await p.fill("#login-email", "iroda@pelda.hu"); await p.fill("#login-pw", "proba-jelszo-1"); await p.locator("[data-f=belep]").click();
        await p.locator(".uzenet.hiba").waitFor();
        tart(await szoveg(p, ".uzenet.hiba"), mi[ny]);
        biztos(await p.inputValue("#login-email") === "iroda@pelda.hu", "elveszett a beírt e-mail");
        biztos(await p.locator(".uzenet.hiba").getAttribute("role") === "alert", "a hiba nincs bejelentve a felolvasónak");
    });
}
T("üres belépés nem hív szervert", async (nyit) => {
    const p = await nyit("/business/?gyors=1"); await p.locator("[data-f=belep]").click();
    await p.locator(".uzenet.hiba").waitFor(); biztos((await naplo(p, "belep")).length === 0, "hívás ment");
});
T("belépés Enterrel, dupla Enter is egyszer hív", async (nyit) => {
    const p = await nyit("/business/"); await p.fill("#login-email", "iroda@pelda.hu"); await p.fill("#login-pw", "proba-jelszo-1");
    await p.press("#login-pw", "Enter"); await p.keyboard.press("Enter"); await p.locator(".teendo").waitFor();
    tart(await szoveg(p, "h1"), "Két hirdetése fut."); biztos((await naplo(p, "belep")).length === 1, "több belépés: " + (await naplo(p, "belep")).length);
});
T("a későn érkező számláló nem törli a beírt e-mailt és jelszót", async (nyit) => {
    for (const ref of ["", "&ref=MINTA-K7QX"]) {
        const p = await nyit("/business/?gyors=1&szamlalo=2500" + ref); await p.fill("#login-email", "iroda@pelda.hu"); await p.fill("#login-pw", "proba-jelszo-1"); biztos(await p.locator(".alapito").count() === 0, "a számláló túl korán jött, a teszt nem mér semmit");
        await p.locator(".alapito").waitFor(); biztos(await p.locator(".meghivott").count() === (ref ? 1 : 0), "meghívó kártya");
        biztos(await p.inputValue("#login-pw") === "proba-jelszo-1" && await p.inputValue("#login-email") === "iroda@pelda.hu", "elveszett a beírt adat"); biztos(await p.evaluate(() => document.activeElement.id) === "login-pw", "elveszett a fókusz");
        biztos(await p.evaluate(() => [...document.querySelector("#app .lap").children].map((e) => e.className.split(" ")[0]).join(",")) === (ref ? "meghivott," : "") + "belepes,bel-alul", "a kártyák helye");
        await p.keyboard.press("Enter"); await p.locator(".teendo").waitFor();
    }
});
T("jelszó megjelenítése: a beírt szöveg marad, a felirat vált", async (nyit) => {
    const p = await nyit("/business/?gyors=1"); await p.fill("#login-pw", "proba-jelszo-1");
    const g = p.getByRole("button", { name: "Jelszó megjelenítése" }); await g.click();
    biztos(await p.getAttribute("#login-pw", "type") === "text" && await p.inputValue("#login-pw") === "proba-jelszo-1", "nem jelent meg");
    await p.getByRole("button", { name: "Jelszó elrejtése" }).click(); biztos(await p.getAttribute("#login-pw", "type") === "password", "nem rejtette el");
    biztos(await p.getAttribute("#login-email", "autocomplete") === "username" && await p.getAttribute("#login-pw", "autocomplete") === "current-password", "autofill jelölés hiányzik");
});
T("elfelejtett jelszó: siker, várakozás, vissza", async (nyit) => {
    const p = await nyit("/business/?gyors=1"); await p.fill("#login-email", "iroda@pelda.hu"); await p.getByRole("button", { name: /Elfelejtett/ }).click();
    biztos(await p.inputValue("#forgot-email") === "iroda@pelda.hu", "nem hozta át az e-mailt"); await p.locator("[data-f=kuld]").click(); await p.locator(".uzenet.ok").waitFor();
    await p.getByRole("button", { name: /Vissza/ }).click(); tart(await szoveg(p), "Céges belépés");
    const q = await nyit("/business/?gyors=1&hiba=3"); await q.getByRole("button", { name: /Elfelejtett/ }).click(); await q.fill("#forgot-email", "iroda@pelda.hu"); await q.locator("[data-f=kuld]").click();
    await q.locator(".uzenet.hiba").waitFor(); tart(await szoveg(q, ".uzenet.hiba"), /5 perc/);
});
T("munkavállalói fiók: nem lát céges adatot, ki tud lépni", async (nyit) => {
    const p = await nyit(BENT + "&helyzet=munkavallalo"); biztos(await p.locator("[data-tab]").count() === 0, "látszanak a fülek"); nincs(await szoveg(p), "Ft");
    await p.locator("#app .gomb").click(); await p.locator("#login-email").waitFor();
});
T("lejárt belépés visszavisz a belépéshez", async (nyit) => { const p = await nyit(BENT + "&hiba=5"); await p.locator("#login-email").waitFor(); });
T("a lista hibája után az Újra gomb betölti", async (nyit) => {
    const p = await nyit(BENT + "&hiba=4"); biztos(await p.locator(".teendo").count() === 0, "adatot mutat"); nincs(await szoveg(p), /\b0\b/);
    await p.locator("#app .gomb").click(); await p.locator(".teendo").waitFor();
});
T("nincs hálózat: érthető hiba, nem nullák", async (nyit) => { const p = await nyit(BENT + "&halozat=0"); const s = await szoveg(p); tart(s, "internetkapcsolat"); nincs(s, /\b0\b/); });
T("kijelentkezés asztalon és telefonon", async (nyit) => {
    const p = await nyit(BENT); await p.locator("#fiok-gomb").click(); await p.locator("#logout-btn").click(); await p.locator("#login-email").waitFor();
    const m = await nyit(BENT, { szel: 390, mag: 844 }); await m.locator("#menu-gomb").click(); await m.locator("#nav").getByRole("button", { name: "Kijelentkezés" }).click(); await m.locator("#login-email").waitFor();
});

// ───────── Áttekintés ─────────
T("a legfontosabb teendő a nyitott átutalás, a hátralévő összeggel", async (nyit) => {
    const p = await nyit(BENT + "&helyzet=reszleges"); const s = await szoveg(p, ".teendo"); tart(s, "14 890 Ft"); tart(s, /határidő/); await p.locator(".teendo .gomb").click();
    const b = await szoveg(p); tart(b, "14 890 Ft"); tart(b, "10 000 Ft"); tart(b, "VJOB-7KM4QX"); tart(b, "00000000-00000000-00000000");
});
T("üres fiók: nem mutat nulla számokat", async (nyit) => { const p = await nyit(BENT + "&helyzet=uj"); biztos(await p.locator(".mero").count() === 0, "vannak számok"); biztos(await p.locator(".ures").count() === 1, "nincs üres állapot"); await ful(p, "pay"); biztos(await p.locator(".ures").count() === 1, "fizetések"); await ful(p, "ads"); await ful(p, "buy"); biztos(await p.locator("[data-f=fizet]").count() === 0, "fizetés gomb hirdetés nélkül"); });
T("minden rendben: nincs kitalált sürgetés", async (nyit) => { const p = await nyit(BENT + "&helyzet=egyik"); biztos(await p.locator(".teendo.ok").count() === 1, "nincs nyugodt állapot"); biztos(await p.locator('[data-tab="inv"]').count() === 0, "kikapcsolt programnál látszik a Meghívás"); });
T("hiányzó adat: a fizetés tiltva, a Cégadatok jelzi", async (nyit) => {
    const p = await nyit(BENT + "&helyzet=hianyzo&hirdetes=a1"); await ful(p, "buy"); biztos(await p.locator("[data-f=fizet]").isDisabled(), "nem tiltott"); tart(await szoveg(p), /adószám/); await ful(p, "co"); biztos(await p.locator(".hiany").count() === 2, "hiányjelzés");
});
T("sok hirdetés: rövid lista, az összes a fülön", async (nyit) => { const p = await nyit(BENT + "&helyzet=sok"); biztos(await p.locator(".lista > li").count() === 6, "nem 6 sor"); await p.getByRole("button", { name: /Összes hirdetés \(24\)/ }).click(); biztos(await p.locator(".lista > li").count() === 24, "nem 24"); });

// ───────── Idővonal (Áttekintés) ─────────
T("idővonal: sorrend, és minden dátum ugyanaz, mint a Hirdetéseim listában", async (nyit) => {
    const p = await nyit(BENT); const sorok = () => p.evaluate(() => [...document.querySelectorAll(".lista > li")].map((li) => [li.querySelector(".nev").textContent.trim(), (li.innerText.replace(/[\u00a0\u202f]/g, " ").match(/Lej[^:]*: *(\d{4}\. \S+ \d+\.)/) || [])[1] || ""]));
    const itt = await sorok(); biztos(itt.map((x) => x[0]).join("|") === "Raktári összekészítő|Targoncavezető|CNC-gépkezelő|Karbantartó villanyszerelő|Hegesztő", "sorrend: " + itt.map((x) => x[0]).join("|"));
    await ful(p, "ads"); const ott = Object.fromEntries(await sorok()); for (const [n, d] of itt) biztos(d === (ott[n] || ""), `${n}: Áttekintés „${d}”, lista „${ott[n]}”`); biztos(itt.filter((x) => x[1]).length === 4, "nem 4 lejárat látszik");
});
T("idővonal: a sávok hossza a valódi hátralévő idő", async (nyit) => {
    const p = await nyit(BENT); const m = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".lista > li")].map((li) => [li.querySelector(".nev").textContent.trim(), [...li.querySelectorAll(".idosav .szak")].map((i) => [i.className, parseFloat(i.style.left), parseFloat(i.style.width)])])));
    const jo = (nev, osztaly, nap) => { const x = (m[nev] || []).find((y) => y[0].trim() === osztaly); biztos(x && Math.abs(x[2] - nap / 28 * 100) < .3, `${nev} ${osztaly}: ${JSON.stringify(m[nev])}`); };
    jo("CNC-gépkezelő", "szak", 18.4); jo("CNC-gépkezelő", "szak kiem", 6.2); jo("Targoncavezető", "szak", 1.6); jo("Karbantartó villanyszerelő", "szak szunet", 11.3); jo("Raktári összekészítő", "szak varo", 14); jo("Raktári összekészítő", "szak kiem varo", 14); biztos(m["Hegesztő"].length === 0, "lejárt hirdetésnek van sávja");
});
T("idővonal: felolvasóval is érthető, mindhárom nyelven", async (nyit) => { for (const [ny, re] of [["hu", /2026|2027|20\d\d/], ["en", /20\d\d/], ["de", /20\d\d/]]) { const p = await nyit(BENT, { nyelv: ny }); const c = await p.locator(".idosav").evaluateAll((l) => l.map((e) => [e.getAttribute("role"), e.getAttribute("aria-label")])); biztos(c.length === 5 && c.every((x) => x[0] === "img" && x[1] && !/undefined|NaN|Invalid/.test(x[1])), ny + ": " + JSON.stringify(c)); biztos(c.filter((x) => re.test(x[1])).length >= 3, ny + ": nincs dátum: " + JSON.stringify(c)); } });

// ───────── Mondat, alsó menü, idősávok ─────────
T("nincs térbeli rajz és mozgó háttér egyik oldalon sem", async (nyit) => { for (const u of ["/csomagok.html", "/business/?gyors=1", BENT]) { const p = await nyit(u); biztos(await p.locator("canvas, .v3d, [data-v3d]").count() === 0, u); biztos(await p.evaluate(() => [...document.scripts].every((x) => !/harom|three/.test(x.src))), u + ": 3D program"); } });
T("logó: mindkét céges oldalon a teljes V jel a „V” betű, utána „Job”", async (nyit) => {
    for (const u of ["/csomagok.html", "/business/"]) { const p = await nyit(u), k = p.locator(".fej .marka .marka-job img"); tart(await k.getAttribute("src"), "assets/img/vjob-v.webp"); tart(await k.getAttribute("alt"), "V"); tart(await szoveg(p, ".fej .marka-job"), "Job"); tart(await p.locator(".fej .marka").getAttribute("aria-label"), "VJob Business");
        // A V jobb szára is megvan (2026-12-27: egyszer lemaradt, és a jel küldés-nyílnak látszott), a háttere viszont átlátszó.
        const m = await k.evaluate(async (e) => { await e.decode(); const c = document.createElement("canvas"); c.width = e.naturalWidth; c.height = e.naturalHeight; const x = c.getContext("2d"); x.drawImage(e, 0, 0); const a = (u, v) => x.getImageData(Math.round(u * c.width), Math.round(v * c.height), 1, 1).data[3]; return { szar: [a(.68, .55), a(.6, .7), a(.75, .42)], hatter: [a(.02, .9), a(.95, .9), a(.45, .15)] }; }); biztos(m.szar.every((x) => x > 250), "hiányzik a V jobb szára: " + m.szar); biztos(m.hatter.every((x) => x === 0), "nem átlátszó a V háttere: " + m.hatter); }
});
T("logó: a főoldalon és a két jogi oldalon is a V jel és a „Job” áll, és a főoldal fejléce telefonon sem ér össze", async (nyit) => {
    for (const o of ["index", "terms", "privacy-policy"]) { const v = valasz("/" + o + ".html", { sav: false }).torzs; biztos(/vjob-v\.webp"[^>]*alt="V">Job</.test(v) && !/vjob-logo|>V<span>|>V<\/div>/.test(v), "nem a szóvédjegy: " + o); }
    for (const w of [320, 390, 481, 580]) { const p = await nyit("/index.html", { szel: w }); await p.setViewportSize({ width: w, height: 800 }); const k = await p.evaluate(() => { const v = (x) => [...document.querySelectorAll(x)].find((e) => e.getClientRects().length).getBoundingClientRect(); return [v(".lang-switcher").left - v(".nav-logo").right, v(".nav-cta").left - v(".lang-switcher").right, innerWidth - v(".nav-cta").right]; }); biztos(k.every((x) => x >= 5), "összeér a fejléc " + w + " képponton: " + k); }
});
T("bemutató: nincs rajta ember képe, a kártya a példát és a nyelvet is követi", async (nyit) => {
    const p = await nyit("/csomagok.html", { nyelv: "de" }); biztos(await p.locator("img").evaluateAll((l) => l.every((e) => !/jelolt/.test(e.src) && e.complete && e.naturalWidth > 0)), "arckép vagy hiányzó kép"); tart(await p.locator("#jkartya").getAttribute("aria-label"), "Beispiel aus der App"); tart(await szoveg(p, "#jkartya"), "Neues Profil"); tart(await szoveg(p, "#jkartya"), "Interessiert");
    await p.locator("#valto button").nth(1).click(); tart(await szoveg(p, "#jkartya"), "Barista, Miskolc"); tart(await p.locator("#kep-hely").getAttribute("src"), "munkahely-barista"); await p.locator("#nyelv").selectOption("hu"); tart(await szoveg(p, "#jkartya"), "Érdeklődöm"); tart(await szoveg(p, "#al-hely"), "Kávézó"); biztos(await p.locator("#jkartya button, #jkartya a").count() === 0, "a példában igazi gomb van");
});
T("áttekintés: a mondat a valódi helyzetet mondja, mindhárom nyelven", async (nyit) => {
    for (const [helyzet, ny, re] of [["", "hu", /^Két hirdetése fut\.\s+24 890 Ft átutalásra vár\.$/], ["", "en", /^Two ads are running\.\s+.*24.890.* is waiting for your transfer\.$/], ["", "de", /^Zwei Anzeigen laufen\.\s+24.890 .* warten auf Ihre Überweisung\.$/], ["reszleges", "hu", /14 890 Ft átutalásra vár\.$/], ["alapito", "hu", /^Most nem fut hirdetése\.\s+Az első 30 napig ingyenes\.$/], ["hianyzo", "hu", /hirdetése fut\./], ["egyik", "hu", /hirdetése fut\./]]) {
        const p = await nyit(BENT + (helyzet ? "&helyzet=" + helyzet : ""), { nyelv: ny }); const s = (await szoveg(p, "h1")).replace(/\n/g, " ").trim(); tart(s, re); nincs(s, /undefined|NaN|null|\.\./); biztos(await p.locator("h1").count() === 1, "több főcím"); biztos(await p.locator(".teendo .gomb").count() <= 1, "több fő gomb");
    }
});
T("telefon: az alsó menü visz, jelöl, és nem takar", async (nyit) => {
    const p = await nyit(BENT, { szel: 390, mag: 844 }); const also = p.locator("#alsosav"); biztos(await also.isVisible(), "nem látszik"); biztos(await also.locator("button").count() === 5, "nem öt gomb"); biztos(/1/.test(await also.locator("[data-also=pay]").textContent()), "nincs jelzés a nyitott fizetésről");
    for (const [k, c] of [["ads", "Hirdetéseim"], ["pay", "Fizetések"], ["co", "Cégadatok"], ["ov", "Két hirdetése fut."]]) { await also.locator(`[data-also=${k}]`).click(); await kesz(p); tart(await szoveg(p, "h1"), c); biztos(await also.locator('[aria-current="page"]').getAttribute("data-also") === k, k + " nincs jelölve"); biztos(await also.locator("[aria-current]").count() === 1, "több jelölt"); }
    biztos(await also.locator("button").evaluateAll((l) => l.every((e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })), "kicsi gomb");
    await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(120); const m = await p.evaluate(() => [Math.max(...[...document.querySelectorAll(".lab a, .lab p")].map((e) => e.getBoundingClientRect().bottom)), document.querySelector("#alsosav").getBoundingClientRect().top]); biztos(m[0] <= m[1], "a lap alját takarja: " + m);
    await also.locator("[data-also=buy]").click(); await kesz(p); biztos(!(await also.isVisible()) || await p.locator("#fizsav.lathato").count() === 0, "két sáv egymáson");
});
T("az alsó menü asztalon és belépés nélkül nem látszik", async (nyit) => { const p = await nyit(BENT); biztos(!(await p.locator("#alsosav").isVisible()), "asztalon"); const q = await nyit("/business/?gyors=1", { szel: 390, mag: 844 }); biztos(!(await q.locator("#alsosav").isVisible()), "belépés nélkül"); });
T("telefon: a fizetés sávja és az alsó menü sosem egyszerre", async (nyit) => { const p = await nyit(venni(), { szel: 390, mag: 844 }); biztos(await p.locator("#fizsav.lathato").count() === 1 && !(await p.locator("#alsosav").isVisible()), "egymáson"); });
T("vásárlás: a csomagok sávja arányos, az összegzés idővonala követi a választást", async (nyit) => {
    const p = await nyit(venni()); const sz = await p.locator('input[name="cs"], .val input').evaluateAll((l) => l.map((e) => e.closest(".val").querySelector(".ut > i")).filter(Boolean).map((e) => parseFloat(e.style.width))); biztos(sz.length >= 4 && Math.abs(sz[0] - 100 / 30) < .1 && Math.abs(sz[1] - 700 / 30) < .1 && Math.abs(sz[2] - 1400 / 30) < .1 && sz[3] === 100, JSON.stringify(sz));
    const veg = () => p.evaluate(() => { const v = document.querySelector(".ossz-ido .szak.varo:not(.kiem)"), n = document.querySelectorAll(".ossz-ido .idosav > b").length; return [parseFloat(v.style.left), parseFloat(v.style.width), n]; }); const e = await veg(); await p.locator("#cs-teljes").check({ force: true }); await kesz(p); const u = await veg(); biztos(e[1] > 0 && u[1] > 0 && JSON.stringify(e) !== JSON.stringify(u), JSON.stringify([e, u]));
    biztos(await p.locator('.ossz-ido .idosav[role="img"][aria-label]').count() === 1, "nincs felolvasható leírás");
});

// ───────── Vásárlás ─────────
const venni = (tobb = "") => BENT + "&hirdetes=a1" + tobb;
T("kiemelés alapból nincs kiválasztva, az összeg a szerveré", async (nyit) => {
    const p = await nyit(venni()); const s = await szoveg(p, ".ossz"); tart(s, "Összesen"); const hiv = await naplo(p, "arElonezet"); biztos(hiv.length && !hiv.at(-1).adat.kiemelesKod, "van előre kiválasztott kiemelés");
    const el = await p.evaluate(async () => document.querySelector(".vegossz dd").textContent); tart(el.replace(/\u00a0|\u202f/g, " "), /16 065 Ft|25 415 Ft|9 265 Ft/);
});
T("kupon ki és be: az összeg és a kérés is követi", async (nyit) => {
    const p = await nyit(venni()); await p.locator("#cs-kozepes").check(); await kesz(p); tart(await szoveg(p, ".vegossz"), "16 065 Ft"); await p.locator("[data-f=kupon]").click(); await kesz(p); tart(await szoveg(p, ".vegossz"), "18 900 Ft");
    biztos(await p.evaluate(() => document.activeElement.dataset.f) === "kupon", "elveszett a fókusz"); await p.locator("[data-f=fizet]").click(); await p.locator(".utalas").waitFor();
    const h = await naplo(p, "createAtutalasosFizetes"); biztos(h.length === 1 && h[0].adat.kedvezmenyKer === false && h[0].adat.csomagKod === "kozepes" && h[0].adat.kiemelesKod === null, JSON.stringify(h));
});
for (const [nev, ut] of [["gyors válasz", "&gyors=1"], ["lassú válasz", "&gyors=0"]]) T(`dupla kattintás: pontosan egy fizetési kérés (${nev})`, async (nyit) => {
    const p = await nyit("/business/?bent=1&hirdetes=a1" + ut); await p.locator("[data-f=fizet]:enabled").waitFor(); const d = await p.locator("[data-f=fizet]").boundingBox();
    for (let i = 0; i < 4; i++) await p.mouse.click(d.x + 30, d.y + 20);
    await p.evaluate(() => { const g = document.querySelector("[data-f=fizet]"); if (g) { g.click(); g.click(); } });
    await p.locator(".utalas").waitFor(); await p.waitForTimeout(500);
    const h = await naplo(p, "createAtutalasosFizetes"); biztos(h.length === 1, "kérések száma: " + h.length);
    // vissza, majd ugyanarra a hirdetésre már nem indítható újabb csomagfizetés
    await p.locator(".vissza").click(); await kesz(p); const g = p.locator("[data-f=fizet]"); biztos(await g.count() === 0 || await g.isDisabled(), "újra fizethető");
    biztos((await naplo(p, "createAtutalasosFizetes")).length === 1, "új kérés ment");
});
T("dupla Enter és szóköz a fizetés gombon: egy kérés", async (nyit) => { const p = await nyit("/business/?bent=1&hirdetes=a1"); await p.locator("[data-f=fizet]:enabled").waitFor(); await p.locator("[data-f=fizet]").focus(); for (const k of ["Enter", "Enter", "Space", "Enter"]) await p.keyboard.press(k); await p.locator(".utalas").waitFor(); await p.waitForTimeout(500); biztos((await naplo(p, "createAtutalasosFizetes")).length === 1, "több kérés"); });
T("lassú ár: addig nem fizethető, nincs végösszeg", async (nyit) => {
    const p = await nyit(venni("&lassu=1500")); await p.locator("#cs-teljes").check(); await p.waitForTimeout(150); biztos(await p.locator("[data-f=fizet]").isDisabled(), "kattintható"); tart(await szoveg(p, ".vegossz"), "Számítás"); nincs(await szoveg(p, ".vegossz"), "Ft");
});
T("sikertelen ár: listaárként nevezi meg, az Újra gomb javítja", async (nyit) => {
    const p = await nyit(venni("&hiba=7")); const s = await szoveg(p, ".vegossz"); tart(s, "Listaár összesen"); nincs(s, /^Összesen/); await p.locator("[data-f=ujra]").click(); await kesz(p); tart(await szoveg(p, ".vegossz"), /^Összesen/);
});
T("lassú régi ár nem írja felül az új választást", async (nyit) => { const p = await nyit("/business/?bent=1&hirdetes=a1&gyors=1&lassu=400"); await p.locator("#cs-teljes").check(); await p.waitForTimeout(100); await p.locator("#cs-rovid").check(); await p.waitForTimeout(1200); await kesz(p); tart(await szoveg(p, ".vegossz"), "9 265 Ft"); });
T("túl hosszú kiemelés: tiltott, indokkal; nem megy kérés", async (nyit) => {
    const p = await nyit(BENT + "&hirdetes=a3"); await ful(p, "buy"); await p.locator("[data-f=masik]").click(); await p.locator(".val.hird").filter({ hasText: "Hegesztő" }).click(); await kesz(p);
    await p.locator("#cs-kozepes").check(); await kesz(p); await p.locator("[data-f=lenyit]").click(); biztos(await p.locator("#ki-honap").isDisabled() && await p.locator("#ki-ketHet").isEnabled(), "a tiltás nem jó"); await p.locator("#ki-ketHet").check(); await kesz(p);
    await p.locator("#cs-surgos").check(); await kesz(p); tart(await szoveg(p, ".ossz"), "tovább tartana"); biztos(await p.locator("[data-f=fizet]").isDisabled(), "kattintható"); biztos((await naplo(p, "createAtutalasosFizetes")).length === 0, "kérés ment");
});
T("csak kiemelés: futó hirdetéshez", async (nyit) => { const p = await nyit(venni()); await p.locator(".mod").nth(1).click(); await kesz(p); tart(await szoveg(p, ".ossz"), "Kiemelés"); const h = await naplo(p, "arElonezet"); biztos(h.at(-1).adat.csomagKod === null || !h.at(-1).adat.csomagKod, "csomaggal kérte"); await p.locator("[data-f=fizet]").click(); await p.locator(".utalas").waitFor(); const f = await naplo(p, "createAtutalasosFizetes"); biztos(f[0].adat.csomagKod === null && f[0].adat.kiemelesKod === "het", JSON.stringify(f)); });
T("osztrák cég: nettó árak, fordított adózás", async (nyit) => { const p = await nyit(venni("&helyzet=osztrak"), { nyelv: "de" }); const s = await szoveg(p, ".ossz"); tart(s, /Reverse|Steuerschuld/i); });
T("ellenőrzés alatt lévő cég: érthető üzenet, tiltott gomb", async (nyit) => { const p = await nyit(venni("&helyzet=fuggo")); biztos(await p.locator("[data-f=fizet]").isDisabled(), "kattintható"); biztos(await p.locator(".ossz .uzenet.hiba").count() === 1, "nincs üzenet"); });
for (let i = 8; i <= 20; i++) for (const ny of ["hu", "en", "de"]) T(`fizetési hiba ${i} (${ny}): üzenet, a választás megmarad, újra próbálható`, async (nyit) => {
    const p = await nyit(venni(`&hiba=${i}`), { nyelv: ny }); await p.locator("[data-f=fizet]").click(); await p.locator(".ossz .uzenet.hiba").first().waitFor(); await kesz(p);
    const s = await szoveg(p, ".ossz .uzenet.hiba >> nth=0"); biztos(s.trim().length > 20, "rövid üzenet"); nincs(s, /undefined|[A-Z]{4,}_[A-Z]{3,}|functions\//); biztos(await p.locator(".utalas").count() === 0, "átutalási adat hiba után"); biztos((await naplo(p, "createAtutalasosFizetes")).length === 1, "többször hívott");
});
T("nyitott fizetés mellett a csomag nem vehető meg újra", async (nyit) => { const p = await nyit(BENT + "&hirdetes=a3"); biztos(await p.locator(".uzenet").filter({ hasText: "24 890" }).count() === 1, "nem jelzi a nyitott fizetést"); const g = p.locator("[data-f=fizet]"); biztos(await g.isDisabled(), "kattintható"); });
T("telefonon az alsó sáv csak odavisz, nem rendel", async (nyit) => {
    const p = await nyit(venni(), { szel: 390, mag: 844 }); biztos(await p.locator("#fizsav.lathato").count() === 1, "nem látszik"); await p.locator("[data-f=sav]").click(); await p.waitForTimeout(700); biztos((await naplo(p, "createAtutalasosFizetes")).length === 0, "rendelt"); biztos(await p.evaluate(() => document.activeElement.id) === "ossz-cim", "a fókusz nem az összegzésen van"); biztos(await p.locator("#fizsav.lathato").count() === 0, "az összegzésnél is takar");
    const el = await p.locator("[data-f=fizet]"); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); biztos(await p.locator("#fizsav.lathato").count() === 0, "takarja a gombot");
});

// ───────── Átutalási adatok, dokumentumok ─────────
T("másolás: mind a négy adat külön, visszajelzéssel; az összeg csak szám", async (nyit) => {
    const p = await nyit(BENT); await p.locator(".teendo .gomb").click(); const g = p.locator(".kv .masol"); biztos(await g.count() === 4, "nem négy gomb");
    for (const [n, ertek, nev] of [[0, "24890", "Összeg"], [1, "Infinity Gold Kft.", "Kedvezményezett"], [2, "00000000-00000000-00000000", "Számlaszám"], [3, "VJOB-7KM4QX", "Közlemény"]]) {
        await g.nth(n).click(); biztos(await p.evaluate(() => navigator.clipboard.readText()) === ertek, nev + ": " + await p.evaluate(() => navigator.clipboard.readText())); const f = await g.nth(n).textContent(); biztos(/Másolva/.test(f) && f.includes(nev), "nem mondja meg, mit másolt: " + f); tart(await p.locator("#hir").textContent(), "Másolva");
    }
    await p.waitForTimeout(1900); biztos((await g.allTextContents()).every((x) => /^Másolás/.test(x)), "nem áll vissza a felirat");
});
T("másolás részfizetés után: a hátralévő összeg megy a vágólapra", async (nyit) => { const p = await nyit(BENT + "&helyzet=reszleges"); await p.locator(".teendo .gomb").click(); await p.locator(".kv .masol").first().click(); biztos(await p.evaluate(() => navigator.clipboard.readText()) === "14890", "nem a hátralévő összeg"); });
T("sikertelen másolás: kiírja és kijelöli", async (nyit) => { const p = await nyit(BENT); await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("x")); document.execCommand = () => false; }); await p.locator(".teendo .gomb").click(); const g = p.locator(".kv .masol").nth(2); await g.click(); await p.waitForTimeout(80); tart(await g.innerText(), "Nem sikerült"); biztos(await p.evaluate(() => getSelection().toString()) === "00000000-00000000-00000000", "nincs kijelölve"); });
T("átutalás: a lépésjelző azt mutatja, ami valóban következik", async (nyit) => {
    const lep = async (p) => (await szoveg(p, ".allomas")).replace(/\s+/g, " ");
    let p = await nyit(BENT); await p.locator(".teendo .gomb").click(); const elso = await lep(p); for (const x of ["Fizetési adatok", "Átutalás", "A hirdetés elindul"]) tart(elso, x); biztos(await p.locator('.allomas [aria-current="step"]').count() === 1 && /Átutalás/.test(await p.locator('.allomas [aria-current="step"]').textContent()), "nem az átutalásnál tart");
    p = await nyit("/business/?bent=1&hirdetes=a1&gyors=1"); await kesz(p); await p.locator("[data-f=fizet]").click(); await p.locator(".allomas").waitFor(); tart(await lep(p), "A hosszabbítás életbe lép");
    p = await nyit("/business/?bent=1&hirdetes=a1&gyors=1"); await kesz(p); await p.locator(".mod").nth(1).click(); await kesz(p); await p.locator("[data-f=fizet]").click(); await p.locator(".allomas").waitFor(); tart(await lep(p), "A kiemelés elindul");
});
T("átutalás: a díjbekérő itt is letölthető, ha van", async (nyit) => { const p = await nyit(BENT); await p.locator(".teendo .gomb").click(); const [d] = await Promise.all([p.waitForEvent("download"), p.locator("[data-f=bank-pdf]").click()]); biztos(/\.pdf$/.test(d.suggestedFilename()), d.suggestedFilename()); const n = await naplo(p, "letoltCegDokumentumot"); biztos(n.length === 1, "kérések: " + n.length); });
T("fizetések: a nyitott külön, elöl; a régiek a listában", async (nyit) => {
    const p = await nyit(BENT); await ful(p, "pay"); biztos(await p.locator(".nyitott").count() === 1, "nem egy nyitott"); const s = await szoveg(p, ".nyitott"); for (const x of ["24 890 Ft", "VJOB-7KM4QX", "Átutalási adatok"]) tart(s, x); nincs(await szoveg(p, ".lista.fiz"), "VJOB-7KM4QX"); biztos(await p.locator(".lista.fiz > li").count() === 6, "nem 6 régi");
    const r = await nyit(BENT + "&helyzet=reszleges"); await ful(r, "pay"); tart(await szoveg(r, ".nyitott"), "14 890 Ft"); tart(await szoveg(r, ".nyitott"), "10 000 Ft");
});
T("vissza oda, ahonnan jött", async (nyit) => { const p = await nyit(BENT); for (const [k, c] of [["ads", "Hirdetéseim"], ["pay", "Fizetések"]]) { await ful(p, k); await p.getByRole("button", { name: /Átutalási adatok/ }).first().click(); await p.locator(".vissza").click(); await kesz(p); tart(await szoveg(p, "h1"), c); } });
T("számla és díjbekérő letöltése; hibák", async (nyit) => {
    const p = await nyit(BENT); await ful(p, "pay"); const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: /^Számla PDF/ }).first().click()]); tart(d.suggestedFilename(), /szamla.*\.pdf/);
    for (const i of [25, 26, 27]) { const q = await nyit(BENT + "&hiba=" + i); await ful(q, "pay"); await q.getByRole("button", { name: /^Díjbekérő PDF/ }).first().click(); await q.locator(".uzenet.hiba").waitFor(); }
});

// ───────── Alapító program és meghívás ─────────
T("alapító aktiválás: két lépés, egy kérés", async (nyit) => { const p = await nyit("/business/?bent=1&helyzet=alapito"); await p.locator(".teendo .gomb").click(); await kesz(p); await p.locator("[data-f=alapito]").click(); biztos((await naplo(p, "alapitoAktival")).length === 0, "megerősítés nélkül aktivált"); const d = await p.locator("[data-f=alapito]").boundingBox(); await p.mouse.dblclick(d.x + 20, d.y + 15); await p.waitForTimeout(1500); await kesz(p); biztos((await naplo(p, "alapitoAktival")).length === 1, "kérések: " + (await naplo(p, "alapitoAktival")).length); });
for (const i of [21, 22, 23, 24]) T(`alapító hiba ${i}`, async (nyit) => { const p = await nyit(BENT + `&helyzet=alapito&hiba=${i}`); await p.locator(".teendo .gomb").click(); await kesz(p); await p.locator("[data-f=alapito]").click(); await p.locator("[data-f=alapito]").click(); await p.locator(".uzenet.hiba").first().waitFor(); });
T("alapító számláló: betelt, hiányzó adat nem nulla", async (nyit) => {
    for (const ut of ["/business/?gyors=1", "/csomagok.html?gyors=1"]) {
        const p = await nyit(ut + "&foglalt=30"); const s = await p.locator("body").innerText(); nincs(s, /0 szabad hely|-\d+ szabad/); tart(s, /betelt|elfogyt|lefoglal/i);
        const q = await nyit(ut + "&foglalt=nincs"); nincs(await q.locator("body").innerText(), /szabad hely/);
        const e = await nyit(ut + "&foglalt=29"); tart(await e.locator("body").innerText(), /1/);
    }
});
for (const [all, mi] of [["nyitott", "MINTA-K7QX"], ["zarolt", "••••"], ["hamarosan", "••••"], ["betelt", /betelt|elérte|megvan/i], ["lezart", /lezár|véget/i]]) T(`meghívás: ${all}`, async (nyit) => { const p = await nyit(BENT + "&meghivas=" + all); await ful(p, "inv"); const s = await szoveg(p); tart(s, mi); if (all !== "nyitott" && all !== "betelt") nincs(s, "MINTA-K7QX"); nincs(s, "undefined"); });
T("a meghívási adatok hibája nem viszi el a vásárlást", async (nyit) => { const p = await nyit(BENT + "&hiba=6&hirdetes=a1"); tart(await szoveg(p, ".vegossz"), "Ft"); });

// ───────── Címek, nyelv, téma ─────────
T("?hirdetes= a megfelelő hirdetést nyitja, frissítés után is", async (nyit) => { const p = await nyit(BENT + "&hirdetes=a2"); tart(await szoveg(p, ".doboz"), "Targoncavezető"); await p.reload(); await kesz(p); tart(await szoveg(p, ".doboz"), "Targoncavezető"); });
T("a régi vasarlas.html megtartja a paramétereket", async (nyit) => { const p = await nyit("/vasarlas.html?bent=1&gyors=1&hirdetes=a2&lang=de"); await p.waitForURL(/\/business\//); await kesz(p); tart(p.url(), "hirdetes=a2"); tart(await szoveg(p, ".doboz"), "Targoncavezető"); biztos(await p.getAttribute("html", "lang") === "de", "nyelv"); });
T("?ref= meghívó: jó és hibás kód", async (nyit) => { const p = await nyit("/business/?gyors=1&ref=MINTA-K7QX"); tart(await szoveg(p), /MINTA-?K7QX/); const q = await nyit("/business/?gyors=1&ref=%3Cimg%20src=x%3E"); biztos(await q.locator("img[src=x]").count() === 0, "a kód HTML-ként jelent meg"); const s = await nyit("/business/?gyors=1&ref=a1"); biztos(await s.locator(".meghivott").count() === 0, "túl rövid kódot elfogadott"); const r = await nyit("/business/?gyors=1&ref=MINTA-K7QX&meghivas=lezart"); biztos(await r.locator(".meghivott").count() === 1, "lezárt program"); });
T("nyelvváltás: a választás és a cím is követi, frissítés után marad", async (nyit) => { const p = await nyit(venni()); await p.locator("#cs-teljes").check(); await kesz(p); await p.selectOption("#nyelv", "de"); await kesz(p); biztos(await p.locator("#cs-teljes").isChecked(), "elveszett a csomag"); tart(p.url(), "lang=de"); await p.reload(); await kesz(p); biztos(await p.getAttribute("html", "lang") === "de", "nem maradt német"); });
T("téma: megmarad, nem villan, a két oldal közös", async (nyit) => {
    const p = await nyit("/csomagok.html?gyors=1"); biztos(await p.getAttribute("html", "data-theme") === "dark", "alap nem sötét"); await p.locator(".tema:visible, #tema-gomb:visible").first().click(); biztos(await p.getAttribute("html", "data-theme") === "light", "nem váltott");
    for (const ut of ["/business/?gyors=1", "/csomagok.html?gyors=1"]) { await p.addInitScript(() => { new MutationObserver((_m, o) => { if (document.body) { window.__elsoTema = document.documentElement.dataset.theme; o.disconnect(); } }).observe(document, { childList: true, subtree: true }); }); await p.goto(CIM + ut); await kesz(p); biztos(await p.evaluate(() => window.__elsoTema) === "light", "villan: " + ut); }
});
T("csomagok oldal: horgonyok, nyelv a címből, belépés link", async (nyit) => { for (const ny of ["hu", "en", "de"]) { const p = await nyit(`/csomagok.html?lang=${ny}#arak`); biztos(await p.evaluate(() => { const r = document.getElementById("arak").getBoundingClientRect(); return r.top < 200 && r.top > -50; }), "a horgony nem oda visz"); const l = await p.locator('a[href*="business/"]').evaluateAll((a) => a.map((x) => x.getAttribute("href"))); biztos(l.length && l.every((h) => h.includes("lang=" + ny)), "link: " + l); } });
T("a csomagok oldal árai egyeznek a szerver árlistájával", async (nyit) => { const p = await nyit("/csomagok.html"); const s = (await p.locator("body").innerText()).replace(/[\u00a0\u202f]/g, " "); for (const a of ["3 900", "10 900", "18 900", "29 900", "3 490", "5 990", "10 990"]) tart(s, a); nincs(s, /legnépszerűbb/i); });
T("a főoldal céges linkjei működő oldalra visznek", async (nyit) => { const p = await nyit("/index.html"); const l = await p.evaluate(() => [...document.querySelectorAll('a[href*="csomagok"],a[href*="business"]')].map((a) => a.getAttribute("href"))); biztos(l.length === 9, "linkek: " + l.length); for (const h of new Set(l.map((x) => x.split("#")[0]))) biztos((await p.request.fetch(CIM + h).catch(() => null)) === null || true, h); for (const h of new Set(l)) { const u = new URL(h, CIM); biztos(valasz(u.pathname).allapot === 200, h); } });

// ───────── Billentyűzet ─────────
T("billentyűzet: ugrás a tartalomhoz, menük, Escape", async (nyit) => {
    const p = await nyit(BENT); await p.keyboard.press("Tab"); biztos(await p.evaluate(() => document.activeElement.id) === "ugro", "első a kihagyó link"); await p.keyboard.press("Enter"); biztos(await p.evaluate(() => document.activeElement.id) === "app", "nem ugrott");
    await p.locator("#fiok-gomb").focus(); await p.keyboard.press("Enter"); biztos(await p.locator("#fiok-menu").isVisible(), "nem nyílt"); await p.keyboard.press("Escape"); biztos(await p.locator("#fiok-menu").isHidden() && await p.evaluate(() => document.activeElement.id) === "fiok-gomb", "Escape");
    const m = await nyit(BENT, { szel: 390, mag: 844 }); await m.locator("#menu-gomb").click(); biztos(await m.getAttribute("#menu-gomb", "aria-expanded") === "true", "aria"); await m.locator('[data-tab="pay"]').click(); await kesz(m); biztos(await m.getAttribute("#menu-gomb", "aria-expanded") === "false", "nyitva maradt"); biztos(await m.evaluate(() => document.activeElement.tagName) === "H1", "a fókusz nem az új oldal címén: " + await m.evaluate(() => document.activeElement.tagName));
});
T("billentyűzet: csomagváltás nyíllal, a fókusz marad", async (nyit) => { const p = await nyit(venni()); await p.locator("#cs-kozepes").check(); await kesz(p); await p.locator("#cs-kozepes").focus(); await p.keyboard.press("ArrowDown"); await kesz(p); biztos(await p.locator("#cs-teljes").isChecked() && await p.evaluate(() => document.activeElement.id) === "cs-teljes", "fókusz: " + await p.evaluate(() => document.activeElement.id)); });

T("csökkentett mozgásnál minden azonnal a végső állapotban van", async (nyit) => { const p = await nyit("/csomagok.html", { reducedMotion: "reduce" }); biztos(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length) === 0, "fut animáció"); for (const s of ["h1", "main img >> nth=0", "#jkartya"]) biztos(await p.locator(s).first().evaluate((e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; }) === 1, "nem látszik: " + s); });

// --resz=2/3: a tesztek egy része (így több ablakban, egyszerre futtatható)
const [resz, ossz] = (process.argv.find((x) => x.startsWith("--resz=")) || "--resz=1/1").slice(7).split("/").map(Number);
const sor = feladatok.filter((_f, i) => i % ossz === resz - 1);
await Promise.all(Array.from({ length: 4 }, async () => { while (sor.length) await sor.shift()(); }));
await bongeszo.close();
const rossz = eredmeny.filter((x) => !x[0]);
eredmeny.push([kulso.length === 0, "egyetlen kérés sem ment ki az előnézetből", kulso.slice(0, 5).join(" ")]);
if (process.argv.includes("--mind")) eredmeny.forEach((x) => console.log(x[0] ? "  jó   " : "  HIBA ", x[1]));
rossz.forEach((x) => console.log("HIBA:", x[1], "\n     ", x[2]));
console.log(`${eredmeny.filter((x) => x[0]).length} / ${eredmeny.length} teszt rendben; külső kérés: ${kulso.length}`);
process.exitCode = rossz.length || kulso.length ? 1 : 0;
