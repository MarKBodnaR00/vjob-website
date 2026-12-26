// ELŐNÉZET: a lap tetején látható sárga sáv. Kitalált cégek és hibahelyzetek közt lehet vele váltani. Csak a helyi előnézet teszi be.
import { elonezet } from "./szolgaltatas.js";

if (new URLSearchParams(location.search).get("sav") !== "0") {
    const e = (tag, props, ...gy) => { const x = document.createElement(tag); Object.assign(x, props); x.append(...gy); return x; };
    const portal = location.pathname.includes("/business/");
    const ujra = (valtoztat) => { const u = new URL(location.href); valtoztat(u.searchParams); location.href = u.href; };
    const sav = e("aside", { className: "elonezet-sav" });
    sav.setAttribute("aria-label", "Előnézet");
    sav.append(e("style", { textContent: `
        .elonezet-sav { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 8px 20px; background: #FFD27A; color: #251800; font: 600 13px/1.4 system-ui, sans-serif; position: relative; z-index: 60; }
        .elonezet-sav a { color: inherit; } .elonezet-sav label { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
        .elonezet-sav select, .elonezet-sav button { font: inherit; font-weight: 500; color: #251800; background: #FFF3D9; border: 1px solid #7A5200; border-radius: 6px; padding: 5px 8px; min-height: 32px; max-width: 250px; }
        @media print { .elonezet-sav { display: none; } }` }));
    sav.append(e("span", { textContent: "Előnézet kitalált adatokkal. Nem kapcsolódik az élő szolgáltatáshoz." }));
    if (portal) {
        const ceg = e("select", { onchange: () => ujra((p) => { p.set("helyzet", ceg.value); p.set("bent", "1"); }) },
            ...Object.entries(elonezet.HELYZETEK).map(([k, v]) => e("option", { value: k, textContent: v.nev, selected: k === elonezet.helyzetNev })));
        const hiba = e("select", { onchange: () => elonezet.hiba(hiba.value === "" ? null : Number(hiba.value)) },
            e("option", { value: "", textContent: "nincs" }), ...elonezet.HIBAK.map((x, i) => e("option", { value: i, textContent: x[3] })));
        const erkezik = e("button", { type: "button", textContent: "Beérkezik egy átutalás", onclick: () => {
            const n = elonezet.nyitottak()[0];
            if (!n) { erkezik.textContent = "Nincs nyitott átutalás"; setTimeout(() => { erkezik.textContent = "Beérkezik egy átutalás"; }, 1800); return; }
            elonezet.beerkezett(n.kozlemeny); window.dispatchEvent(new CustomEvent("elonezet-frissit"));
            erkezik.textContent = `Beérkezett: ${n.pozicio}. Nyomja meg a Frissítés gombot.`; setTimeout(() => { erkezik.textContent = "Beérkezik egy átutalás"; }, 5000);
        } });
        sav.append(e("label", {}, "Cég", ceg), e("label", {}, "Következő hiba", hiba), erkezik);
    } else {
        const f = e("select", { onchange: () => ujra((p) => p.set("foglalt", f.value)) },
            ...[["12", "18 szabad hely"], ["27", "3 szabad hely"], ["30", "betelt"], ["nincs", "a szerver nem ad adatot"]].map(([v, t]) =>
                e("option", { value: v, textContent: t, selected: v === (new URLSearchParams(location.search).get("foglalt") || "12") })));
        sav.append(e("label", {}, "Alapító program", f));
    }
    document.body.prepend(sav);
}
