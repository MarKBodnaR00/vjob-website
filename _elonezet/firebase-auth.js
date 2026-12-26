// ELŐNÉZET: a Firebase bejelentkezés helyi utánzata. A beírt jelszót nem tárolja és nem küldi sehová.
import { belep, bentVan, kilep, figyelBelepes } from "./szolgaltatas.js";
export function getAuth() { return { elonezet: true }; }
export function onAuthStateChanged(_auth, fn) { figyelBelepes(fn); setTimeout(() => fn(bentVan()), 60); return () => {}; }
export async function signInWithEmailAndPassword(_auth, email) { return { user: await belep(email) }; }
export async function signOut() { kilep(); }
