// ELŐNÉZET: a hívható szerverfüggvények helyi utánzata (lásd szolgaltatas.js).
import { hiv } from "./szolgaltatas.js";
export function getFunctions() { return { elonezet: true }; }
export function httpsCallable(_f, nev) { return async (adat) => ({ data: await hiv(nev, adat) }); }
