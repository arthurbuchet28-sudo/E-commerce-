/*
 * Test de bout en bout dans Chromium (Playwright), en ouvrant index.html en file://
 * comme lors d'un double-clic sous Windows.
 * Utilisation : node tests/test-navigateur.cjs
 */
"use strict";
const path = require("path");
const { chromium } = require("playwright");

const URL = "file://" + path.join(__dirname, "..", "index.html");
const NIVEAUX = ["facile", "moyen", "difficile", "expert"];
const SELECTIONS = [[1], [8], [3, 6], [1, 2, 3, 4, 5, 6, 7, 8]];
const NOMBRES = [10, 20, 30];

let echecs = 0;
let reussites = 0;
function verifier(condition, message) {
  if (condition) reussites++;
  else { echecs++; console.error("  ✗ " + message); }
}

async function regler(page, { films, niveau, melange, nombre }) {
  await page.click("#btn-aucun");
  for (const id of films) await page.click(`#grille-films label:has(input[value="${id}"])`);
  await page.click(`.carte-niveau--${niveau}`);
  await page.click(`#choix-nombre label:has(input[value="${nombre}"])`);
  const actuel = await page.isChecked("#opt-melange");
  if (actuel !== melange) await page.click(".interrupteur");
  verifier((await page.isChecked("#opt-melange")) === melange, "interrupteur mélange");
}

async function jouerPartie(page, cfg) {
  const nom = `${cfg.niveau} | films ${cfg.films.join(",")} | ${cfg.melange ? "mélangé" : "non mélangé"} | ${cfg.nombre} q.`;
  await regler(page, cfg);

  const dispo = await page.evaluate((c) =>
    c.films.reduce((t, id) => t + window.QUIZ.questions[id][c.niveau].length, 0), cfg);
  const attendu = Math.min(cfg.nombre, dispo);
  const avert = await page.textContent("#avertissement");
  verifier(dispo < cfg.nombre ? avert.includes(String(dispo)) : avert === "", `${nom} : message d'avertissement « ${avert} »`);

  await page.click("#btn-commencer");
  verifier(await page.isVisible("#ecran-quiz"), `${nom} : écran de quiz visible`);

  const avecMinuteur = cfg.niveau === "difficile" || cfg.niveau === "expert";
  verifier((await page.isVisible("#minuteur")) === avecMinuteur, `${nom} : minuteur affiché = ${avecMinuteur}`);
  if (avecMinuteur) {
    const s = parseInt(await page.textContent("#minuteur-texte"), 10);
    verifier(s === (cfg.niveau === "difficile" ? 20 : 10), `${nom} : durée du minuteur (${s} s)`);
  }
  verifier((await page.isVisible("#btn-indice")) === (cfg.niveau !== "expert"), `${nom} : bouton indice`);

  const films = await page.evaluate(() => window.__quiz.partie().questions.map((q) => q.film));
  verifier(films.length === attendu, `${nom} : ${films.length} questions au lieu de ${attendu}`);
  verifier(films.every((f) => cfg.films.includes(f)), `${nom} : question d'un film non choisi`);
  // Répartition équitable entre les films choisis
  const comptes = cfg.films.map((id) => films.filter((f) => f === id).length);
  verifier(Math.max(...comptes) - Math.min(...comptes) <= 1, `${nom} : répartition déséquilibrée ${comptes}`);
  if (!cfg.melange) {
    verifier(films.every((f, i) => i === 0 || films[i - 1] <= f), `${nom} : ordre de sortie non respecté`);
  }

  let score = 0;
  let utiliseIndice = false;
  for (let i = 0; i < attendu; i++) {
    const compteur = await page.textContent("#compteur");
    verifier(compteur === `Question ${i + 1} / ${attendu}`, `${nom} : compteur « ${compteur} »`);

    const etat = await page.evaluate(() => {
      const p = window.__quiz.partie();
      const q = p.questions[p.index];
      const boutons = [...document.querySelectorAll("#reponses .reponse")].map((b) => b.dataset.texte);
      return {
        film: q.film, reponse: q.reponse, boutons,
        bandeau: document.getElementById("bandeau-film").hidden ? null : document.getElementById("bandeau-film").textContent,
        etiquette: document.getElementById("etiquette-film").hidden ? null : document.getElementById("etiquette-film").textContent,
        court: window.QUIZ.films.find((f) => f.id === q.film).court,
        question: document.getElementById("texte-question").textContent
      };
    });
    verifier(etat.boutons.length === 4 && new Set(etat.boutons).size === 4, `${nom} : 4 choix distincts`);
    verifier(etat.boutons.includes(etat.reponse), `${nom} : la bonne réponse figure parmi les choix`);
    verifier(etat.question.length > 5, `${nom} : texte de question`);
    if (cfg.melange) {
      verifier(etat.bandeau === null && etat.etiquette && etat.etiquette.includes(etat.court), `${nom} : étiquette du film en mode mélangé`);
    } else {
      verifier(etat.bandeau === etat.court, `${nom} : bandeau « ${etat.bandeau} » ≠ « ${etat.court} »`);
    }

    // Une fois par partie (hors expert) : tester l'indice 50/50
    if (!utiliseIndice && cfg.niveau !== "expert") {
      utiliseIndice = true;
      await page.click("#btn-indice");
      const elim = await page.$$eval("#reponses .reponse--eliminee", (els) => els.map((e) => e.dataset.texte));
      verifier(elim.length === 2 && !elim.includes(etat.reponse), `${nom} : l'indice élimine 2 mauvaises réponses`);
      verifier(await page.isDisabled("#btn-indice"), `${nom} : un seul indice par question`);
    }

    // Alterne bonnes et mauvaises réponses
    async function cliquer(texte) {
      const index = etat.boutons.indexOf(texte);
      await page.locator("#reponses .reponse").nth(index).click();
    }
    let cible = etat.reponse;
    if (i % 3 === 2) {
      const actifs = await page.$$eval("#reponses .reponse:not(:disabled)", (els) => els.map((e) => e.dataset.texte));
      cible = actifs.find((t) => t !== etat.reponse);
    }
    await cliquer(cible);
    if (cible === etat.reponse) score++;

    const classes = await page.$$eval("#reponses .reponse", (els) => els.map((e) => e.className));
    const iBonne = etat.boutons.indexOf(etat.reponse);
    verifier(classes[iBonne].includes("reponse--correcte"), `${nom} : bonne réponse en vert`);
    if (cible !== etat.reponse) {
      verifier(classes[etat.boutons.indexOf(cible)].includes("reponse--fausse"), `${nom} : mauvaise réponse en rouge`);
    }
    verifier(await page.isVisible("#explication"), `${nom} : explication affichée`);
    verifier((await page.textContent("#texte-explication")).length > 5, `${nom} : texte d'explication`);
    verifier(parseInt(await page.textContent("#score-direct"), 10) === score, `${nom} : score en direct`);
    await page.click("#btn-suivant");
  }

  verifier(await page.isVisible("#ecran-fin"), `${nom} : écran de fin`);
  const scoreTxt = await page.textContent("#resultat-score");
  verifier(scoreTxt === `${score} / ${attendu}`, `${nom} : score final « ${scoreTxt} »`);
  const pct = Math.round(score / attendu * 100);
  verifier((await page.textContent("#resultat-pourcentage")) === `${pct} %`, `${nom} : pourcentage`);
  const nbErreurs = await page.$$eval("#liste-erreurs .erreur", (e) => e.length);
  verifier(nbErreurs === attendu - score, `${nom} : ${nbErreurs} erreurs listées au lieu de ${attendu - score}`);
  const record = await page.evaluate((n) => JSON.parse(localStorage.getItem("quizSorciers.meilleursScores") || "{}")[n], cfg.niveau);
  verifier(record && typeof record.pourcentage === "number", `${nom} : record enregistré`);

  // Retour à l'accueil pour la partie suivante
  await page.click("#btn-menu");
  verifier(await page.isVisible("#ecran-accueil"), `${nom} : retour à l'accueil`);
}

(async () => {
  const navigateur = await chromium.launch();
  // Animations réduites (prefers-reduced-motion) pour accélérer les ~2 000 clics
  const page = await navigateur.newPage({ reducedMotion: "reduce" });
  const erreursConsole = [];
  page.on("pageerror", (e) => erreursConsole.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") erreursConsole.push(m.text()); });
  page.on("dialog", (d) => { erreursConsole.push("boîte native inattendue : " + d.message()); d.dismiss(); });

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  // --- Toutes les combinaisons ---
  let n = 0;
  for (const niveau of NIVEAUX) for (const films of SELECTIONS) for (const melange of [false, true]) for (const nombre of NOMBRES) {
    await jouerPartie(page, { niveau, films, melange, nombre });
    n++;
    if (n % 12 === 0) console.log(`  … ${n} parties jouées, ${echecs} échec(s)`);
  }
  console.log(`${n} parties jouées (4 niveaux × 4 sélections × mélangé/non mélangé × 10/20/30).`);

  // --- Aucun film : bouton désactivé ---
  await page.click("#btn-aucun");
  verifier(await page.isDisabled("#btn-commencer"), "bouton désactivé sans film");

  // --- Minuteur expert : expiration = mauvaise réponse ---
  await regler(page, { films: [4], niveau: "expert", melange: true, nombre: 10 });
  await page.click("#btn-commencer");
  await page.waitForSelector("#explication:not([hidden])", { timeout: 13000 });
  verifier((await page.textContent("#verdict")).startsWith("Temps écoulé"), "expiration du minuteur expert");
  verifier((await page.$$("#reponses .reponse--correcte")).length === 1, "bonne réponse révélée après expiration");
  verifier((await page.textContent("#score-direct")) === "0", "pas de point après expiration");

  // --- Raccourcis clavier : touche 1 puis Entrée ---
  await page.keyboard.press("Enter");
  verifier((await page.textContent("#compteur")).startsWith("Question 2"), "Entrée passe à la question suivante");
  await page.keyboard.press("1");
  verifier(await page.isVisible("#explication"), "la touche 1 répond");

  // --- Quitter en cours de partie : Annuler garde la partie, Quitter revient à l'accueil ---
  await page.click("#btn-quitter");
  verifier(await page.isVisible("#confirmation"), "boîte de confirmation affichée");
  await page.click("#confirmation-non");
  verifier(await page.isVisible("#ecran-quiz") && !(await page.isVisible("#confirmation")), "Annuler garde la partie");
  await page.click("#btn-quitter");
  await page.click("#confirmation-oui");
  verifier(await page.isVisible("#ecran-accueil"), "bouton Quitter");

  // --- Rejouer garde les réglages ---
  await regler(page, { films: [2, 7], niveau: "moyen", melange: false, nombre: 10 });
  await page.click("#btn-commencer");
  for (let i = 0; i < 10; i++) { await page.locator("#reponses .reponse").first().click(); await page.click("#btn-suivant"); }
  await page.click("#btn-rejouer");
  const filmsRejoues = await page.evaluate(() => window.__quiz.partie().questions.map((q) => q.film));
  verifier(filmsRejoues.length === 10 && filmsRejoues.every((f) => f === 2 || f === 7), "Rejouer conserve les réglages");
  await page.click("#btn-quitter");
  await page.click("#confirmation-oui");

  // --- Tableau d'honneur sur l'accueil ---
  const records = await page.$$eval("#liste-records li", (els) => els.map((e) => e.textContent));
  verifier(records.length === 4 && records.every((r) => r.includes("%")), "tableau d'honneur des 4 niveaux");

  // --- Les réglages survivent au rechargement ---
  await page.reload();
  verifier(await page.isChecked('#grille-films input[value="2"]') && await page.isChecked('#grille-films input[value="7"]'), "réglages mémorisés après rechargement");

  // --- Captures d'écran (PC et mobile) ---
  const dossier = path.join(__dirname, "captures");
  require("fs").mkdirSync(dossier, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: path.join(dossier, "accueil-pc.png"), fullPage: true });
  await regler(page, { films: [3], niveau: "difficile", melange: false, nombre: 10 });
  await page.click("#btn-commencer");
  await page.screenshot({ path: path.join(dossier, "question-pc.png") });
  await page.locator("#reponses .reponse").first().click();
  await page.screenshot({ path: path.join(dossier, "reponse-pc.png") });
  await page.click("#btn-quitter");
  await page.click("#confirmation-oui");

  const mobile = await navigateur.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  mobile.on("pageerror", (e) => erreursConsole.push(e.message));
  await mobile.goto(URL);
  await mobile.screenshot({ path: path.join(dossier, "accueil-mobile.png"), fullPage: true });
  const debord = await mobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  verifier(!debord, "pas de défilement horizontal sur mobile");
  await mobile.click("#btn-commencer");
  await mobile.waitForTimeout(800); // laisse finir l'animation d'entrée
  await mobile.screenshot({ path: path.join(dossier, "question-mobile.png") });
  for (let i = 0; i < 10; i++) {
    await mobile.locator("#reponses .reponse").nth(i % 4).click();
    await mobile.click("#btn-suivant");
  }
  await mobile.waitForTimeout(800);
  await mobile.screenshot({ path: path.join(dossier, "fin-mobile.png"), fullPage: true });

  verifier(erreursConsole.length === 0, "erreurs JavaScript : " + erreursConsole.join(" | "));
  await navigateur.close();

  console.log(`\n${reussites} vérifications réussies, ${echecs} échec(s).`);
  process.exit(echecs ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
