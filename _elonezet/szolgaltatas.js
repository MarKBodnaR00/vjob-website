// ELŐNÉZET: kitalált adatok és a valódi szerverfüggvények helyi utánzata. NEM hív semmilyen hálózati címet.
// A válaszok alakja megegyezik az app repójában lévő functions/ válaszaival. Ez a mappa nem része az oldalnak: az aláhúzással
// kezdődő mappákat a GitHub Pages nem teszi közzé, és az oldal kódja sehol nem hivatkozik ide.
const NAP = 864e5;
const HATARIDO_NAP = 10;
const BANK = { bankNev: "Minta Bank", bankszamlaszam: "00000000-00000000-00000000" };
const CSOMAGOK = [{ kod: "surgos", ar: 3900, nap: 1 }, { kod: "rovid", ar: 10900, nap: 7 }, { kod: "kozepes", ar: 18900, nap: 14 }, { kod: "teljes", ar: 29900, nap: 30 }];
const KIEMELESEK = [{ kod: "het", ar: 3490, nap: 7 }, { kod: "ketHet", ar: 5990, nap: 14 }, { kod: "honap", ar: 10990, nap: 30 }];
const BEALL = { alapitoHelyek: 30, ingyenesNap: 30, kuponDb: 2, meghivottKuponDb: 1, kuponSzazalek: 15, kuponNap: 60, kuponMax: 10, meghivasFigyelmeztetesNap: 7, meghivottRendelesNap: 14 };
const kerekit = (x) => Math.round(x);
const most = () => Date.now();
const nap = (n) => most() + n * NAP;
const masol = (x) => JSON.parse(JSON.stringify(x));
const cs = (kod) => CSOMAGOK.find((x) => x.kod === kod);
const ki = (kod) => KIEMELESEK.find((x) => x.kod === kod);

function hiba(kod, tipus, reszletek) {
  return Object.assign(new Error(kod), { code: tipus || "functions/failed-precondition", details: reszletek });
}

// ---- kiinduló adatok helyzetenként ----
const CEG = { cegNev: "Minta Fémipari Kft.", adoszam: "00000000-0-00", kozossegiAdoszam: "", iranyitoszam: "0000", varos: "Mintaváros", cim: "Példa utca 1.", orszag: "Magyarország", kapcsolatiEmail: "iroda@pelda.hu" };
const h = (id, pozicio, helyszin, aktiv, lejar, kiemel, letrehozva, stat) => ({
  id, pozicio, helyszin, aktiv, lejaratMs: lejar === null ? 0 : nap(lejar), kiemelesLejaratMs: kiemel ? nap(kiemel) : 0, letrehozvaMs: nap(-letrehozva),
  megtekintes: stat[0], kedveles: stat[1], mentes: stat[2], nyitottFizetesek: [],
});
function fizetes(ad, kozlemeny, csomagKod, kiemelesKod, napja, statusz, befizetve) {
  const osszeg = (csomagKod ? cs(csomagKod).ar : 0) + (kiemelesKod ? ki(kiemelesKod).ar : 0);
  const netto = kerekit(osszeg / 1.27);
  const vasarlasTipus = csomagKod ? "alapcsomag" : "kiemeles";
  const lejarMs = nap(HATARIDO_NAP - napja);
  if (statusz === "varakozik" || statusz === "reszleges") {
    ad.nyitottFizetesek.push({ kozlemeny, vasarlasTipus, osszeg, befizetve: befizetve || 0, hatralevo: osszeg - (befizetve || 0), csomagKod: csomagKod || "", kiemelesKod: kiemelesKod || "", lejarMs, ...BANK, listaAr: osszeg, netto, afa: osszeg - netto, fordAdozas: false, kedvezmenySzazalek: 0, kedvezmenyOsszeg: 0 });
  }
  return { kozlemeny, hirdetesId: ad.id, pozicio: ad.pozicio, helyszin: ad.helyszin, vasarlasTipus, csomagKod: csomagKod || "", kiemelesKod: kiemelesKod || "", osszeg, listaAr: osszeg, kedvezmenySzazalek: 0, befizetve: statusz === "sikeres" ? osszeg : befizetve || 0, statusz, letrehozvaMs: nap(-napja), lejarMs, dijbekeroPdf: true, szamlaPdf: statusz === "sikeres" };
}
function alap() {
  const a = [
    h("a1", "CNC-gépkezelő", "Miskolc", true, 18.4, 6.2, 24, [412, 31, 12]),
    h("a2", "Targoncavezető", "Eger", true, 1.6, 0, 13, [268, 19, 7]),
    h("a3", "Raktári összekészítő", "Miskolc", false, null, 0, 3, [0, 0, 0]),
    h("a5", "Karbantartó villanyszerelő", "Tiszaújváros", false, 11.3, 0, 19, [96, 8, 3]),
    h("a4", "Hegesztő", "Kazincbarcika", false, -4, 0, 40, [355, 22, 9]),
  ];
  return {
    email: "iroda@pelda.hu", emailVerified: true, munkavallalo: false, ceg: masol(CEG), hianyzo: [], fordAdozas: false,
    hirdetesek: a,
    fizetesek: [
      fizetes(a[2], "VJOB-7KM4QX", "kozepes", "ketHet", 2.5, "varakozik"),
      fizetes(a[0], "VJOB-H3WD9R", "", "het", 0.8, "sikeres"),
      fizetes(a[0], "VJOB-B6TK2E", "teljes", "", 11.6, "sikeres"),
      fizetes(a[1], "VJOB-P8NC2T", "kozepes", "", 12.4, "sikeres"),
      fizetes(a[3], "VJOB-D5WH7M", "teljes", "", 18.7, "sikeres"),
      fizetes(a[4], "VJOB-Q4RV6Z", "teljes", "", 34, "sikeres"),
      fizetes(a[4], "VJOB-M9XA3J", "rovid", "", 38, "lejart"),
    ],
    kuponok: [{ szazalek: 15, lejarMs: nap(41), allapot: "elerheto", tipus: "meghivas" }, { szazalek: 15, lejarMs: nap(41), allapot: "elerheto", tipus: "meghivas" }],
    meghivottak: [{ sorszam: 1, allapot: "fizetett", ms: nap(-19), hataridoMs: 0 }, { sorszam: 2, allapot: "regisztralt", ms: nap(-4), hataridoMs: nap(10) }],
    meghivasAllapot: "nyitott", kuponFoglalt: 4, sajatMeghivas: null,
    alapito: { foglalt: 12, aktivalva: true, ingyenesVegeMs: 0, jogosult: false, ok: "FOUNDER_ALREADY_USED" },
  };
}
let meghivoEl = true, alapitoKi = false;
const HELYZETEK = {
  alap: { nev: "Működő cég, 5 hirdetés", ad: alap },
  uj: { nev: "Új cég, még nincs hirdetése", ad() { const s = alap(); s.hirdetesek = []; s.fizetesek = []; s.kuponok = []; s.meghivottak = []; s.meghivasAllapot = "zarolt"; s.kuponFoglalt = 0; s.alapito = { foglalt: 12, aktivalva: false, ingyenesVegeMs: 0, jogosult: true, ok: "" }; return s; } },
  alapito: { nev: "Alapító cég, ingyenes első hirdetés", ad() { const s = HELYZETEK.uj.ad(); s.hirdetesek = [h("a1", "CNC-gépkezelő", "Miskolc", false, null, 0, 0.2, [0, 0, 0])]; return s; } },
  meghivott: { nev: "Meghívóval érkezett cég", ad() { const s = HELYZETEK.alapito.ad(); s.alapito.jogosult = false; s.alapito.ok = "FOUNDER_SLOTS_FULL"; s.alapito.foglalt = 30; s.sajatMeghivas = { allapot: "regisztralt", hataridoMs: nap(9.4), rendelve: false }; return s; } },
  siet: { nev: "Meghívott cég, 2 nap van a határidőig", ad() { const s = HELYZETEK.meghivott.ad(); s.sajatMeghivas.hataridoMs = nap(1.4); return s; } },
  elkesett: { nev: "Meghívott cég, lejárt határidővel", ad() { const s = HELYZETEK.meghivott.ad(); s.sajatMeghivas = { allapot: "lejart", hataridoMs: nap(-2), rendelve: false }; return s; } },
  hianyzo: { nev: "Hiányzó számlázási adatok", ad() { const s = alap(); s.ceg.adoszam = ""; s.ceg.cim = ""; s.hianyzo = ["taxId", "szamlazasiCim"]; return s; } },
  email: { nev: "Nincs megerősítve az e-mail", ad() { const s = alap(); s.emailVerified = false; return s; } },
  fuggo: { nev: "A cég ellenőrzése még tart", ad() { const s = alap(); s.figyelmeztetes = "COMPANY_NOT_VERIFIED"; return s; } },
  osztrak: { nev: "Osztrák cég, fordított adózás", ad() { const s = alap(); s.fordAdozas = true; s.ceg = { cegNev: "Musterfirma GmbH", adoszam: "ATU00000000", kozossegiAdoszam: "ATU00000000", iranyitoszam: "0000", varos: "Musterstadt", cim: "Musterstraße 1", orszag: "Ausztria", kapcsolatiEmail: "buero@beispiel.example" }; s.email = "buero@beispiel.example"; s.fizetesek = s.fizetesek.map((f) => ({ ...f, osszeg: kerekit(f.osszeg / 1.27), listaAr: kerekit(f.listaAr / 1.27), befizetve: kerekit(f.befizetve / 1.27) })); s.hirdetesek.forEach((x) => x.nyitottFizetesek.forEach((n) => { n.osszeg = n.hatralevo = n.netto = n.listaAr = kerekit(n.osszeg / 1.27); n.afa = 0; n.fordAdozas = true; })); return s; } },
  reszleges: { nev: "Részben beérkezett átutalás", ad() { const s = alap(); const n = s.hirdetesek[2].nyitottFizetesek[0]; n.befizetve = 10000; n.hatralevo = n.osszeg - 10000; s.fizetesek[0].befizetve = 10000; s.fizetesek[0].statusz = "reszleges"; return s; } },
  hosszu: { nev: "Hosszú cégnév és hosszú állásnevek", ad() { const s = alap(); s.ceg.cegNev = "Északkelet-magyarországi Minta Fémszerkezet-gyártó és Karbantartó Szolgáltató Korlátolt Felelősségű Társaság"; s.hirdetesek[0].pozicio = "Vezető minőségellenőr és folyamatos műszakos gépsorbeállító karbantartó"; s.hirdetesek[0].helyszin = "Hódmezővásárhelykutaspuszta"; s.fizetesek[1].osszeg = s.fizetesek[1].befizetve = 1234890; return s; } },
  egyik: { nev: "Minden rendben, nincs teendő", ad() { const s = alap(); s.hirdetesek = s.hirdetesek.slice(0, 1); s.fizetesek = s.fizetesek.filter((f) => f.hirdetesId === "a1"); s.kuponok = []; s.meghivasAllapot = "kikapcsolva"; s.meghivottak = []; return s; } },
  sok: { nev: "Sok hirdetés (24)", ad() { const s = alap(); const poz = ["Betanított munkás", "Lakatos", "Festő", "Gépbeállító", "Minőségellenőr", "Anyagmozgató"], hely = ["Miskolc", "Eger", "Ózd", "Szerencs"]; for (let i = 0; i < 19; i++) s.hirdetesek.push(h("s" + i, poz[i % 6], hely[i % 4], i % 5 !== 4, i % 5 === 4 ? -2 - i : 4 + i * 1.9, i % 4 === 1 ? 2.5 : 0, 20 + i, [40 + i * 17, 3 + i, 1 + (i % 6)])); return s; } },
  munkavallalo: { nev: "Munkavállalói fiók", ad() { const s = alap(); s.munkavallalo = true; return s; } },
};
// Egyszer bekövetkező hibák, a valódi szerver kódjaival: [hol, kód, típus, felirat, részletek]
const HIBAK = [
  ["belep", "auth/invalid-credential", "auth/invalid-credential", "Belépés: hibás e-mail vagy jelszó"],
  ["belep", "auth/too-many-requests", "auth/too-many-requests", "Belépés: túl sok próbálkozás"],
  ["belep", "auth/network-request-failed", "auth/network-request-failed", "Belépés: nincs internet"],
  ["kuldJelszoVisszaallitasEmail", "TOO_MANY_REQUESTS", "functions/resource-exhausted", "Jelszó-visszaállítás: várni kell", { varakozasMp: 300 }],
  ["listazCegHirdeteseit", "LIST_FAILED", "functions/internal", "Lista: nem tölthető be"],
  ["listazCegHirdeteseit", "NOT_AUTHENTICATED", "functions/unauthenticated", "Lista: lejárt a belépés"],
  ["programAdatok", "PROGRAM_ERROR", "functions/internal", "Meghívás: nem tölthető be"],
  ["arElonezet", "TEMPORARY_ERROR_TRY_AGAIN", "functions/unavailable", "Ár: nem számolható ki"],
  ["createAtutalasosFizetes", "EMAIL_NOT_VERIFIED", "", "Fizetés: nincs megerősítve az e-mail"],
  ["createAtutalasosFizetes", "COMPANY_NOT_VERIFIED", "", "Fizetés: a cég ellenőrzése még tart"],
  ["createAtutalasosFizetes", "BILLING_DETAILS_MISSING", "", "Fizetés: hiányzó számlázási adat"],
  ["createAtutalasosFizetes", "PAYMENT_ALREADY_OPEN", "", "Fizetés: már van nyitott fizetés"],
  ["createAtutalasosFizetes", "TOO_MANY_OPEN_PAYMENTS", "", "Fizetés: 10 nyitott fizetés"],
  ["createAtutalasosFizetes", "TOO_MANY_PAYMENT_REQUESTS", "functions/resource-exhausted", "Fizetés: napi 15 kérés elfogyott"],
  ["createAtutalasosFizetes", "HIGHLIGHT_LONGER_THAN_AD", "", "Fizetés: túl hosszú kiemelés"],
  ["createAtutalasosFizetes", "HIGHLIGHT_NEEDS_ACTIVE_AD", "", "Fizetés: kiemelés nem futó hirdetéshez"],
  ["createAtutalasosFizetes", "DISCOUNT_NOT_AVAILABLE", "", "Fizetés: elfogyott a kedvezmény"],
  ["createAtutalasosFizetes", "AD_REMOVED", "", "Fizetés: eltávolított hirdetés"],
  ["createAtutalasosFizetes", "TEMPORARY_ERROR_TRY_AGAIN", "functions/unavailable", "Fizetés: átmeneti hiba"],
  ["createAtutalasosFizetes", "PAYMENT_START_FAILED", "functions/internal", "Fizetés: nem indult el"],
  ["createAtutalasosFizetes", "deadline-exceeded", "functions/deadline-exceeded", "Fizetés: nem válaszol a szerver"],
  ["alapitoAktival", "FOUNDER_SLOTS_FULL", "", "Alapító: betelt"],
  ["alapitoAktival", "FOUNDER_PROGRAM_CLOSED", "", "Alapító: lezárult"],
  ["alapitoAktival", "FOUNDER_ALREADY_USED", "", "Alapító: már felhasznált"],
  ["alapitoAktival", "FOUNDER_AD_NOT_ELIGIBLE", "", "Alapító: ez a hirdetés nem jogosult"],
  ["letoltCegDokumentumot", "DOCUMENT_NOT_AVAILABLE", "functions/not-found", "PDF: nem érhető el"],
  ["letoltCegDokumentumot", "DOCUMENT_UNAVAILABLE", "functions/unavailable", "PDF: most nem sikerült"],
  ["letoltCegDokumentumot", "TOO_MANY_DOWNLOADS", "functions/resource-exhausted", "PDF: túl sok letöltés"],
];

let D = alap();
let lassuSzamlalo = 0;   // ennyivel később érkezik a belépő oldal számlálója (&szamlalo=<ms>)
let lassu = 0;           // ennyi ezredmásodperccel később válaszol az árelőnézet (lassú hálózat)
let halozatNincs = false; // minden hívás hálózati hibával tér vissza
let kovetkezoHiba = null;
let kesleltetes = 380;

// ---- az app repó functions/arSzamitas.js számolása (a mintában ez játssza a szervert) ----
function szamol(tetelek, ford, szazalek) {
  const huLista = tetelek.reduce((s, t) => s + t.osszeg, 0);
  const huVeg = szazalek ? Math.floor((huLista * (100 - szazalek) + 50) / 100) : huLista;
  if (!ford) {
    const sorok = tetelek.map((t) => ({ ...t }));
    const kedvezmeny = szazalek ? { szazalek, osszeg: huLista - huVeg } : null;
    if (kedvezmeny) sorok.push({ nev: `Kedvezmény – ${szazalek}%`, osszeg: -kedvezmeny.osszeg, kedvezmeny: true });
    const netto = kerekit(huVeg / 1.27);
    return { sorok, osszeg: huVeg, netto, afa: huVeg - netto, afaSzazalek: 27, fordAdozas: false, listaAr: huLista, huBrutto: huVeg, kedvezmeny };
  }
  const euVeg = kerekit(huVeg / 1.27);
  const sorok = tetelek.map((t) => ({ ...t, osszeg: kerekit(t.osszeg / 1.27) }));
  const euLista = sorok.reduce((s, t) => s + t.osszeg, 0);
  let kedvezmeny = null;
  if (szazalek) { kedvezmeny = { szazalek, osszeg: euLista - euVeg }; sorok.push({ nev: `Kedvezmény – ${szazalek}%`, osszeg: -kedvezmeny.osszeg, kedvezmeny: true }); }
  else if (euLista !== euVeg) sorok[sorok.length - 1].osszeg += euVeg - euLista;
  return { sorok, osszeg: euVeg, netto: euVeg, afa: 0, afaSzazalek: 0, fordAdozas: true, listaAr: euVeg + (kedvezmeny ? kedvezmeny.osszeg : 0), huBrutto: huVeg, kedvezmeny };
}
const keres = (id) => { const x = D.hirdetesek.find((a) => a.id === id); if (!x) throw hiba("AD_NOT_FOUND", "functions/not-found"); return x; };
const elerhetoKupon = () => D.kuponok.filter((k) => k.allapot === "elerheto" && k.lejarMs > most()).sort((a, b) => a.lejarMs - b.lejarMs);
function vegek(ad, c, k) {
  const adVeg = Math.max(ad.lejaratMs, most()) + (c ? c.nap * NAP : 0);
  const kVeg = k ? Math.max(ad.kiemelesLejaratMs, most()) + k.nap * NAP : 0;
  return { adVeg, kVeg };
}
function kod() { const b = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 6; i++) s += b[Math.floor(Math.random() * b.length)]; return "VJOB-" + s; }

const FUGGVENYEK = {
  listazCegHirdeteseit() {
    if (D.munkavallalo) return { munkavallalo: true };
    return { munkavallalo: false, cegNev: D.ceg.cegNev, logoUrl: "", cegAdatok: D.ceg, hianyzoAdatok: D.hianyzo, hirdetesek: D.hirdetesek, fizetesek: D.fizetesek,
      arak: { csomagok: CSOMAGOK.map((x) => ({ ...x, netto: kerekit(x.ar / 1.27) })), kiemelesek: KIEMELESEK.map((x) => ({ ...x, netto: kerekit(x.ar / 1.27) })) }, fordAdozas: D.fordAdozas };
  },
  programAdatok() {
    const a = { osszes: 30, szabad: 30 - D.alapito.foglalt, ...D.alapito };
    return { munkavallalo: false, beallitasok: BEALL, meghivo: D.meghivasAllapot === "zarolt" || D.meghivasAllapot === "kikapcsolva" ? null : { kod: "MINTA-K7QX", link: "https://getvjob.app/business/?ref=MINTA-K7QX" },
      meghivas: { allapot: D.meghivasAllapot, nyitvaMs: 1, kezdetMs: D.meghivasAllapot === "hamarosan" ? nap(12) : null, vegeMs: D.meghivasAllapot === "lezart" ? nap(-3) : null, kuponMax: 10, kuponFoglalt: D.kuponFoglalt, kuponSzabad: 10 - D.kuponFoglalt },
      sajatMeghivas: D.sajatMeghivas, alapito: a, kuponok: D.kuponok, meghivottak: D.meghivottak };
  },
  nyilvanosSzamlalok() { const r = { meghivasAktiv: meghivoEl }; if (!alapitoKi) r.alapito = { osszes: 30, foglalt: D.alapito.foglalt, savLathato: true }; return r; },
  arElonezet({ hirdetesId, csomagKod, kiemelesKod }) {
    const ad = keres(hirdetesId), c = cs(csomagKod), k = ki(kiemelesKod);
    if (!c && !k) throw hiba("INVALID_PACKAGE", "functions/invalid-argument");
    if (!c && !ad.aktiv) throw hiba("HIGHLIGHT_NEEDS_ACTIVE_AD");
    // A szerver 2026-11-26 óta az árelőnézetnél is elutasítja a hirdetésnél tovább tartó kiemelést (kiemelesBelefer).
    if (k) { const v = vegek(ad, c, k); if (v.kVeg > v.adVeg) throw hiba("HIGHLIGHT_LONGER_THAN_AD"); }
    const hossz = ad.lejaratMs > 0;
    const t = [];
    if (c) t.push({ nev: hossz ? `VJob hirdetés hosszabbítása – ${c.nap} nap` : `VJob hirdetési csomag – ${c.nap} nap`, osszeg: c.ar });
    if (k) t.push({ nev: `VJob kiemelés – ${k.nap} nap`, osszeg: k.ar });
    const kup = elerhetoKupon();
    return { ar: szamol(t, D.fordAdozas, 0), arKedvezmennyel: kup.length ? szamol(t, D.fordAdozas, kup[0].szazalek) : null, kedvezmeny: kup.length ? { tipus: "meghivas", szazalek: kup[0].szazalek, lejarMs: kup[0].lejarMs } : null,
      elerhetoKedvezmenyDb: kup.length, fordAdozas: D.fordAdozas, hosszabbitas: hossz, vasarlasTipus: c ? "alapcsomag" : "kiemeles", figyelmeztetes: D.hianyzo.length ? "BILLING_DETAILS_MISSING" : D.figyelmeztetes || null };
  },
  createAtutalasosFizetes({ hirdetesId, csomagKod, kiemelesKod, kedvezmenyKer }) {
    const ad = keres(hirdetesId), c = cs(csomagKod), k = ki(kiemelesKod);
    if (!D.emailVerified) throw hiba("EMAIL_NOT_VERIFIED");
    if (D.hianyzo.length) throw hiba("BILLING_DETAILS_MISSING");
    if (ad.nyitottFizetesek.length) throw hiba("PAYMENT_ALREADY_OPEN");
    if (!c && !(ad.aktiv && ad.lejaratMs > most())) throw hiba("HIGHLIGHT_NEEDS_ACTIVE_AD");
    if (k) { const v = vegek(ad, c, k); if (v.kVeg > v.adVeg) throw hiba("HIGHLIGHT_LONGER_THAN_AD"); }
    const el = FUGGVENYEK.arElonezet({ hirdetesId, csomagKod, kiemelesKod });
    const kup = kedvezmenyKer ? elerhetoKupon()[0] : null;
    if (kedvezmenyKer && !kup) throw hiba("DISCOUNT_NOT_AVAILABLE");
    const ar = kup ? el.arKedvezmennyel : el.ar;
    const kozlemeny = kod(), lejarMs = nap(HATARIDO_NAP);
    if (kup) { kup.allapot = "foglalt"; kup.kozlemeny = kozlemeny; }
    ad.nyitottFizetesek.push({ kozlemeny, vasarlasTipus: el.vasarlasTipus, osszeg: ar.osszeg, befizetve: 0, hatralevo: ar.osszeg, csomagKod: csomagKod || "", kiemelesKod: kiemelesKod || "", lejarMs, ...BANK, listaAr: ar.listaAr, netto: ar.netto, afa: ar.afa, fordAdozas: ar.fordAdozas, kedvezmenySzazalek: ar.kedvezmeny ? ar.kedvezmeny.szazalek : 0, kedvezmenyOsszeg: ar.kedvezmeny ? ar.kedvezmeny.osszeg : 0 });
    D.fizetesek.unshift({ kozlemeny, hirdetesId, pozicio: ad.pozicio, helyszin: ad.helyszin, vasarlasTipus: el.vasarlasTipus, csomagKod: csomagKod || "", kiemelesKod: kiemelesKod || "", osszeg: ar.osszeg, listaAr: ar.listaAr, kedvezmenySzazalek: ar.kedvezmeny ? ar.kedvezmeny.szazalek : 0, befizetve: 0, statusz: "varakozik", letrehozvaMs: most(), lejarMs, dijbekeroPdf: true, szamlaPdf: false });
    if (D.sajatMeghivas) D.sajatMeghivas.rendelve = true;
    return { ...BANK, osszeg: ar.osszeg, kozlemeny, szamlaszam: "MINTA-1", lejar: lejarMs, netto: ar.netto, afa: ar.afa, listaAr: ar.listaAr, fordAdozas: ar.fordAdozas, kedvezmeny: ar.kedvezmeny };
  },
  alapitoAktival({ hirdetesId }) {
    const ad = keres(hirdetesId);
    if (!D.emailVerified) throw hiba("EMAIL_NOT_VERIFIED");
    if (!D.alapito.jogosult) throw hiba(D.alapito.ok || "FOUNDER_ALREADY_USED");
    if (ad.lejaratMs) throw hiba("FOUNDER_AD_NOT_ELIGIBLE");
    ad.aktiv = true; ad.lejaratMs = nap(BEALL.ingyenesNap);
    D.alapito = { foglalt: D.alapito.foglalt + 1, aktivalva: true, ingyenesVegeMs: ad.lejaratMs, jogosult: false, ok: "FOUNDER_ALREADY_USED" };
    return { lejaratMs: ad.lejaratMs, sorszam: D.alapito.foglalt, szabadMaradt: 30 - D.alapito.foglalt, ingyenesNap: BEALL.ingyenesNap };
  },
  letoltCegDokumentumot({ kozlemeny, tipus }) {
    const sor = `MINTA - nem valodi dokumentum (${tipus === "szamla" ? "szamla" : "dijbekero"}, ${kozlemeny})`;
    const o = [], reszek = ["%PDF-1.4\n"]; const ad2 = (s) => { o.push(reszek.join("").length); reszek.push(s); };
    const tartalom = `BT /F1 18 Tf 60 760 Td (${sor}) Tj ET`;
    ad2("1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n"); ad2("2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n");
    ad2("3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n");
    ad2(`4 0 obj<</Length ${tartalom.length}>>stream\n${tartalom}\nendstream endobj\n`); ad2("5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n");
    const x = reszek.join("").length;
    reszek.push(`xref\n0 6\n0000000000 65535 f \n${o.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return { fajlnev: `MINTA-${tipus}-${kozlemeny}.pdf`, pdfBase64: btoa(reszek.join("")) };
  },
  kuldJelszoVisszaallitasEmail() { return { ok: true }; },
  kuldVerifikaciasEmailCallable() { return { ok: true }; },
};

const naplo = [];         // a tesztek ebből látják, melyik függvényt hányszor és mivel hívta az oldal
const varj = (ms) => new Promise((r) => setTimeout(r, ms));
export async function hiv(nev, adat) {
  naplo.push({ nev, adat: masol(adat || {}), ms: Date.now() });
  await varj(kesleltetes + (nev === "arElonezet" ? lassu : nev === "nyilvanosSzamlalok" ? lassuSzamlalo : 0));
  if (!FUGGVENYEK[nev]) throw hiba("not-found", "functions/not-found");
  if (halozatNincs) throw hiba("internal", "functions/unavailable");
  if (kovetkezoHiba && kovetkezoHiba[0] === nev) {
    const [, k, tipus, , reszletek] = kovetkezoHiba; kovetkezoHiba = null;
    throw hiba(k, tipus || undefined, reszletek);
  }
  return masol(FUGGVENYEK[nev](adat || {}));
}


// ── Bejelentkezés (a lap frissítését is túléli, de csak ezen a böngészőlapon) ──
const TAR = "vjob_elonezet_bent";
let figyelo = () => {};
const tarolt = () => { try { return sessionStorage.getItem(TAR) === "1"; } catch (e) { return false; } };
const jegyez = (v) => { try { v ? sessionStorage.setItem(TAR, "1") : sessionStorage.removeItem(TAR); } catch (e) { /* nem baj */ } };
export function figyelBelepes(fn) { figyelo = fn; }
export function bentVan() { return tarolt() ? { email: D.email, emailVerified: D.emailVerified } : null; }
export async function belep() {
  naplo.push({ nev: "belep", ms: Date.now() });
  await varj(kesleltetes);
  if (halozatNincs) throw hiba("auth/network-request-failed", "auth/network-request-failed");
  if (kovetkezoHiba && kovetkezoHiba[0] === "belep") { const k = kovetkezoHiba; kovetkezoHiba = null; throw hiba(k[1], k[2]); }
  jegyez(true); const u = bentVan(); setTimeout(() => figyelo(u), 0); return u;
}
export function kilep() { jegyez(false); setTimeout(() => figyelo(null), 0); }

// ── Kapcsolók az előnézeti sávhoz és a tesztekhez ──
/** „Beérkezett az átutalás”: azt mutatja, amit élesben a szerver tesz magától. */
function beerkezett(kozlemeny) {
  const ad = D.hirdetesek.find((a) => a.nyitottFizetesek.some((n) => n.kozlemeny === kozlemeny)); if (!ad) return;
  const n = ad.nyitottFizetesek.find((x) => x.kozlemeny === kozlemeny), v = vegek(ad, cs(n.csomagKod), ki(n.kiemelesKod));
  if (n.csomagKod) { ad.lejaratMs = v.adVeg; ad.aktiv = true; }
  if (n.kiemelesKod) ad.kiemelesLejaratMs = v.kVeg;
  ad.nyitottFizetesek = ad.nyitottFizetesek.filter((x) => x !== n);
  const f = D.fizetesek.find((x) => x.kozlemeny === kozlemeny); f.statusz = "sikeres"; f.befizetve = f.osszeg; f.szamlaPdf = true;
  D.kuponok.forEach((k) => { if (k.kozlemeny === kozlemeny) k.allapot = "felhasznalva"; });
  if (D.meghivasAllapot === "zarolt" && n.csomagKod) D.meghivasAllapot = "nyitott";
}
export const elonezet = {
  HELYZETEK, HIBAK, naplo, beerkezett, bent: tarolt,
  helyzet(nev) { D = (HELYZETEK[nev] || HELYZETEK.alap).ad(); kovetkezoHiba = null; },
  meghivas(allapot) { D.meghivasAllapot = allapot === "betelt" ? "nyitott" : allapot; D.kuponFoglalt = allapot === "betelt" ? 10 : allapot === "zarolt" ? 0 : 4; },
  meghivoProgram(el) { meghivoEl = el; },
  hiba(i) { kovetkezoHiba = i === null ? null : HIBAK[i]; },
  belepve(v) { jegyez(v); },
  gyors() { kesleltetes = 0; }, lassuAr(ms) { lassu = ms; }, halozat(van) { halozatNincs = !van; }, alapitoFoglalt(n) { D.alapito.foglalt = n; }, alapitoNincs() { alapitoKi = true; },
  nyitottak: () => D.hirdetesek.flatMap((a) => a.nyitottFizetesek.map((n) => ({ kozlemeny: n.kozlemeny, pozicio: a.pozicio }))),
};

// ── Kapcsolók a címből: ?helyzet=…  &bent=1  &gyors=1  &hiba=<sorszám>  &foglalt=<alapító helyek>  &lassu=<ms>  &szamlalo=<ms>  &halozat=0 ──
const q = new URLSearchParams(location.search);
const jegy = (k) => { try { const v = q.get(k); if (v !== null) sessionStorage.setItem("vjob_elonezet_" + k, v); return sessionStorage.getItem("vjob_elonezet_" + k); } catch (e) { return q.get(k); } };
elonezet.helyzetNev = HELYZETEK[jegy("helyzet")] ? jegy("helyzet") : "alap";
elonezet.helyzet(elonezet.helyzetNev);
if (q.has("bent")) jegyez(q.get("bent") === "1");
if (jegy("gyors") === "1") elonezet.gyors();
if (q.has("hiba")) elonezet.hiba(Number(q.get("hiba")));
if (q.has("szamlalo")) lassuSzamlalo = Number(q.get("szamlalo"));
if (q.has("lassu")) elonezet.lassuAr(Number(q.get("lassu")));
if (q.get("halozat") === "0") elonezet.halozat(false);
if (q.has("foglalt")) { if (q.get("foglalt") === "nincs") elonezet.alapitoNincs(); else elonezet.alapitoFoglalt(Number(q.get("foglalt"))); }
if (q.has("meghivas")) { elonezet.meghivas(q.get("meghivas")); elonezet.meghivoProgram(!["lezart", "kikapcsolva"].includes(q.get("meghivas"))); }
window.__elonezet = elonezet;
