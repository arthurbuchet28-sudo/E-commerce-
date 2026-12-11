/*
 * Vérifie l'intégrité des fichiers de questions.
 * Utilisation : node tests/verifier-questions.cjs
 */
"use strict";
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const racine = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(racine, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="(questions\/[^"]+)"/g)].map((m) => m[1]);

const contexte = { window: {} };
vm.createContext(contexte);
for (const s of scripts) {
  let code = fs.readFileSync(path.join(racine, s), "utf8");
  // Les fichiers utilisent la variable globale QUIZ (= window.QUIZ dans le navigateur)
  if (s !== "questions/films.js") code = "var QUIZ = window.QUIZ;\n" + code;
  vm.runInContext(code, contexte, { filename: s });
}

const Q = contexte.window.QUIZ;
const erreurs = [];
const vues = new Map();
let total = 0;

for (const film of Q.films) {
  for (const niveau of Q.niveaux) {
    const liste = (Q.questions[film.id] || {})[niveau.id] || [];
    if (liste.length < 15) erreurs.push(`Film ${film.id} / ${niveau.id} : seulement ${liste.length} questions`);
    liste.forEach((q, i) => {
      total++;
      const ou = `Film ${film.id} / ${niveau.id} / n°${i + 1}`;
      for (const champ of ["question", "reponse", "explication"]) {
        if (typeof q[champ] !== "string" || !q[champ].trim()) erreurs.push(`${ou} : champ « ${champ} » manquant`);
      }
      if (!Array.isArray(q.leurres) || q.leurres.length !== 3) erreurs.push(`${ou} : il faut exactement 3 leurres`);
      else {
        const choix = [q.reponse, ...q.leurres].map((c) => String(c).trim().toLowerCase());
        if (new Set(choix).size !== 4) erreurs.push(`${ou} : choix en double`);
        if (q.leurres.some((l) => typeof l !== "string" || !l.trim())) erreurs.push(`${ou} : leurre vide`);
      }
      const cle = (q.question || "").trim().toLowerCase();
      if (vues.has(cle)) erreurs.push(`${ou} : question en double avec ${vues.get(cle)}`);
      vues.set(cle, ou);
      if (/ou plutôt|non :/i.test(q.question)) erreurs.push(`${ou} : formulation suspecte`);
    });
  }
}

const extras = Object.keys(Q.questions).filter((id) => !Q.films.some((f) => String(f.id) === id));
if (extras.length) erreurs.push("Questions pour des films inconnus : " + extras.join(", "));

for (const film of Q.films) {
  const parNiveau = Q.niveaux.map((n) => `${n.id} ${((Q.questions[film.id] || {})[n.id] || []).length}`).join(" · ");
  console.log(`Film ${film.id} (${film.court}) : ${parNiveau}`);
}
console.log(`Total : ${total} questions`);

if (erreurs.length) {
  console.error("\n✗ " + erreurs.length + " problème(s) :\n - " + erreurs.join("\n - "));
  process.exit(1);
}
console.log("✓ Données valides");
