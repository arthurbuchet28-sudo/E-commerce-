/*
 * Logique du quiz : réglages, tirage des questions, déroulement, minuteur,
 * écran de fin et meilleurs scores (localStorage).
 */
(function () {
  "use strict";

  var DONNEES = window.QUIZ;
  var CLE_RECORDS = "quizSorciers.meilleursScores";
  var CLE_REGLAGES = "quizSorciers.reglages";
  var INDICES_PAR_PARTIE = 3;
  var CHIFFRES_ROMAINS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

  // ---------- Utilitaires ----------
  function $(id) { return document.getElementById(id); }

  function melanger(tableau) {
    var copie = tableau.slice();
    for (var i = copie.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copie[i]; copie[i] = copie[j]; copie[j] = tmp;
    }
    return copie;
  }

  function trouverFilm(id) {
    return DONNEES.films.filter(function (f) { return f.id === id; })[0];
  }

  function trouverNiveau(id) {
    return DONNEES.niveaux.filter(function (n) { return n.id === id; })[0];
  }

  function questionsDe(idFilm, niveau) {
    var parFilm = DONNEES.questions[idFilm] || {};
    return parFilm[niveau] || [];
  }

  function lireStockage(cle, defaut) {
    try {
      var brut = window.localStorage.getItem(cle);
      return brut ? JSON.parse(brut) : defaut;
    } catch (e) {
      return defaut; // localStorage indisponible ou données corrompues
    }
  }

  function ecrireStockage(cle, valeur) {
    try { window.localStorage.setItem(cle, JSON.stringify(valeur)); } catch (e) { /* ignoré */ }
  }

  // ---------- État ----------
  var reglages = {
    films: [1],
    melange: true,
    niveau: "facile",
    nombre: 10
  };

  var partie = null; // { questions, index, score, erreurs, indicesRestants, ... }
  var minuteur = { id: null, fin: 0, duree: 0 };

  // ---------- Boîte de confirmation (remplace window.confirm, bloqué dans certains cadres) ----------
  var actionConfirmee = null;
  function demanderConfirmation(message, libelle, siOui) {
    var boite = $("confirmation");
    $("confirmation-texte").textContent = message;
    $("confirmation-oui").textContent = libelle;
    actionConfirmee = siOui;
    if (typeof boite.showModal === "function") boite.showModal();
    else boite.setAttribute("open", "");
    $("confirmation-non").focus();
  }
  function fermerConfirmation(valider) {
    var boite = $("confirmation");
    var action = actionConfirmee;
    actionConfirmee = null;
    if (typeof boite.close === "function" && boite.open) boite.close();
    else boite.removeAttribute("open");
    if (valider && action) action();
  }

  // ---------- Écrans ----------
  function afficherEcran(id) {
    ["ecran-accueil", "ecran-quiz", "ecran-fin"].forEach(function (e) {
      $(e).classList.toggle("ecran--actif", e === id);
    });
    window.scrollTo(0, 0);
  }

  // ---------- Accueil ----------
  function construireAccueil() {
    var grille = $("grille-films");
    grille.innerHTML = "";
    DONNEES.films.forEach(function (film, i) {
      var label = document.createElement("label");
      label.className = "carte-film";
      label.innerHTML =
        '<input type="checkbox" value="' + film.id + '">' +
        '<span class="carte-film__num">' + CHIFFRES_ROMAINS[i] + '</span>' +
        '<span class="carte-film__titre"></span>' +
        '<span class="carte-film__annee">' + film.annee + '</span>';
      label.querySelector(".carte-film__titre").textContent = film.court;
      label.querySelector("input").addEventListener("change", lireFilmsCoches);
      grille.appendChild(label);
    });

    var niveaux = $("grille-niveaux");
    niveaux.innerHTML = "";
    DONNEES.niveaux.forEach(function (n) {
      var label = document.createElement("label");
      label.className = "carte-niveau carte-niveau--" + n.id;
      var details = [];
      details.push("4 choix");
      details.push(n.minuteur ? "⏳ " + n.minuteur + " s" : "sans minuteur");
      details.push(n.indices ? "indices 50/50" : "sans indice");
      label.innerHTML =
        '<input type="radio" name="niveau" value="' + n.id + '">' +
        '<span class="carte-niveau__nom"></span>' +
        '<span class="carte-niveau__desc"></span>' +
        '<span class="carte-niveau__details"></span>';
      label.querySelector(".carte-niveau__nom").textContent = n.nom;
      label.querySelector(".carte-niveau__desc").textContent = n.description;
      label.querySelector(".carte-niveau__details").textContent = details.join(" · ");
      label.querySelector("input").addEventListener("change", function () {
        reglages.niveau = n.id;
        rafraichirAccueil();
      });
      niveaux.appendChild(label);
    });

    Array.prototype.forEach.call(document.querySelectorAll('input[name="nombre"]'), function (r) {
      r.addEventListener("change", function () {
        reglages.nombre = parseInt(r.value, 10);
        rafraichirAccueil();
      });
    });

    $("opt-melange").addEventListener("change", function () {
      reglages.melange = this.checked;
      rafraichirAccueil();
    });

    $("btn-tous").addEventListener("click", function () {
      reglages.films = DONNEES.films.map(function (f) { return f.id; });
      rafraichirAccueil();
    });
    $("btn-aucun").addEventListener("click", function () {
      reglages.films = [];
      rafraichirAccueil();
    });

    $("btn-commencer").addEventListener("click", demarrerPartie);
    $("btn-effacer-records").addEventListener("click", function () {
      demanderConfirmation("Effacer tous les meilleurs scores ?", "Effacer", function () {
        ecrireStockage(CLE_RECORDS, {});
        afficherRecords();
      });
    });
  }

  function lireFilmsCoches() {
    reglages.films = Array.prototype.map.call(
      document.querySelectorAll("#grille-films input:checked"),
      function (c) { return parseInt(c.value, 10); }
    ).sort(function (a, b) { return a - b; });
    rafraichirAccueil();
  }

  function nombreDisponible() {
    return reglages.films.reduce(function (total, id) {
      return total + questionsDe(id, reglages.niveau).length;
    }, 0);
  }

  /** Met l'interface d'accueil en accord avec les réglages. */
  function rafraichirAccueil() {
    Array.prototype.forEach.call(document.querySelectorAll("#grille-films input"), function (c) {
      c.checked = reglages.films.indexOf(parseInt(c.value, 10)) !== -1;
      c.parentNode.classList.toggle("carte-film--choisie", c.checked);
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="niveau"]'), function (r) {
      r.checked = r.value === reglages.niveau;
      r.parentNode.classList.toggle("carte-niveau--choisie", r.checked);
    });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="nombre"]'), function (r) {
      r.checked = parseInt(r.value, 10) === reglages.nombre;
    });
    $("opt-melange").checked = reglages.melange;
    $("aide-melange").textContent = reglages.melange
      ? "Activé : les questions des films choisis sont tirées au hasard."
      : "Désactivé : film par film, dans l'ordre de sortie.";

    var avert = $("avertissement");
    var bouton = $("btn-commencer");
    if (reglages.films.length === 0) {
      avert.textContent = "Sélectionnez au moins un film pour commencer.";
      bouton.disabled = true;
    } else {
      var dispo = nombreDisponible();
      bouton.disabled = dispo === 0;
      if (dispo === 0) {
        avert.textContent = "Aucune question disponible pour ces réglages.";
      } else if (dispo < reglages.nombre) {
        avert.textContent = "Seulement " + dispo + " questions disponibles pour cette sélection : la partie en comptera " + dispo + ". Ajoutez des films pour en avoir plus.";
      } else {
        avert.textContent = "";
      }
    }
    ecrireStockage(CLE_REGLAGES, reglages);
  }

  function afficherRecords() {
    var records = lireStockage(CLE_RECORDS, {});
    var liste = $("liste-records");
    liste.innerHTML = "";
    DONNEES.niveaux.forEach(function (n) {
      var r = records[n.id];
      var li = document.createElement("li");
      li.className = "records__ligne records__ligne--" + n.id;
      var nom = document.createElement("span");
      nom.className = "records__niveau";
      nom.textContent = n.nom;
      var val = document.createElement("span");
      val.className = "records__valeur";
      if (r) {
        val.textContent = r.pourcentage + " % (" + r.score + "/" + r.total + ") · " + r.date;
      } else {
        val.textContent = "Aucun score pour l'instant";
        val.classList.add("records__valeur--vide");
      }
      li.appendChild(nom);
      li.appendChild(val);
      liste.appendChild(li);
    });
  }

  // ---------- Tirage des questions ----------
  /**
   * Répartit équitablement le nombre de questions entre les films choisis,
   * en tenant compte des questions disponibles pour chacun.
   */
  function repartir(idsFilms, niveau, total) {
    var restant = {};
    var parts = {};
    idsFilms.forEach(function (id) {
      restant[id] = questionsDe(id, niveau).length;
      parts[id] = 0;
    });
    var aDistribuer = total;
    // Ordre aléatoire pour que les « questions en trop » ne tombent pas toujours sur les premiers films
    var ordre = melanger(idsFilms);
    while (aDistribuer > 0) {
      var progres = false;
      for (var i = 0; i < ordre.length && aDistribuer > 0; i++) {
        var id = ordre[i];
        if (restant[id] > 0) {
          parts[id]++; restant[id]--; aDistribuer--; progres = true;
        }
      }
      if (!progres) break;
    }
    return parts;
  }

  function preparerQuestions() {
    var ids = reglages.films.slice().sort(function (a, b) { return a - b; });
    var total = Math.min(reglages.nombre, nombreDisponible());
    var parts = repartir(ids, reglages.niveau, total);
    var tirage = [];
    ids.forEach(function (id) {
      var choisies = melanger(questionsDe(id, reglages.niveau)).slice(0, parts[id]);
      choisies.forEach(function (q) {
        tirage.push({
          film: id,
          question: q.question,
          reponse: q.reponse,
          explication: q.explication,
          choix: melanger([q.reponse].concat(q.leurres))
        });
      });
    });
    return reglages.melange ? melanger(tirage) : tirage; // non mélangé : déjà dans l'ordre de sortie
  }

  // ---------- Déroulement ----------
  function demarrerPartie() {
    if (reglages.films.length === 0 || nombreDisponible() === 0) return;
    var niveau = trouverNiveau(reglages.niveau);
    partie = {
      niveau: niveau,
      questions: preparerQuestions(),
      index: 0,
      score: 0,
      erreurs: [],
      indicesRestants: niveau.indices ? INDICES_PAR_PARTIE : 0,
      repondu: false
    };
    $("pastille-niveau").textContent = niveau.nom;
    $("pastille-niveau").className = "pastille pastille--" + niveau.id;
    $("btn-indice").hidden = !niveau.indices;
    afficherEcran("ecran-quiz");
    afficherQuestion();
  }

  function afficherQuestion() {
    var q = partie.questions[partie.index];
    var total = partie.questions.length;
    var film = trouverFilm(q.film);
    partie.repondu = false;

    $("compteur").textContent = "Question " + (partie.index + 1) + " / " + total;
    $("progression").style.width = (partie.index / total * 100) + "%";
    $("score-direct").textContent = partie.score;

    // Titre du film : bandeau en mode « film par film », étiquette discrète en mode mélangé
    var bandeau = $("bandeau-film");
    var etiquette = $("etiquette-film");
    if (!reglages.melange) {
      var precedent = partie.index > 0 ? partie.questions[partie.index - 1].film : null;
      bandeau.hidden = false;
      if (precedent !== q.film) {
        bandeau.textContent = film.court;
        bandeau.classList.remove("bandeau-film--anim");
        void bandeau.offsetWidth; // relance l'animation
        bandeau.classList.add("bandeau-film--anim");
      }
      etiquette.textContent = "";
      etiquette.hidden = true;
    } else {
      bandeau.hidden = true;
      bandeau.textContent = "";
      etiquette.hidden = false;
      etiquette.textContent = "✦ " + film.court + " (" + film.annee + ")";
    }

    $("texte-question").textContent = q.question;

    var zone = $("reponses");
    zone.innerHTML = "";
    q.choix.forEach(function (texte, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "reponse";
      b.dataset.texte = texte;
      b.innerHTML = '<span class="reponse__lettre">' + "ABCD".charAt(i) + '</span><span class="reponse__texte"></span>';
      b.querySelector(".reponse__texte").textContent = texte;
      b.addEventListener("click", function () { repondre(texte); });
      zone.appendChild(b);
    });

    $("explication").hidden = true;
    majBoutonIndice();

    var carte = $("carte-question");
    carte.classList.remove("carte-question--entree");
    void carte.offsetWidth;
    carte.classList.add("carte-question--entree");

    demarrerMinuteur();
  }

  function majBoutonIndice() {
    var b = $("btn-indice");
    $("compte-indices").textContent = "(" + partie.indicesRestants + ")";
    b.disabled = partie.indicesRestants <= 0 || partie.repondu;
  }

  function utiliserIndice() {
    if (!partie || partie.repondu || partie.indicesRestants <= 0 || !partie.niveau.indices) return;
    var q = partie.questions[partie.index];
    var mauvais = Array.prototype.filter.call(document.querySelectorAll("#reponses .reponse"), function (b) {
      return b.dataset.texte !== q.reponse && !b.disabled;
    });
    melanger(mauvais).slice(0, 2).forEach(function (b) {
      b.disabled = true;
      b.classList.add("reponse--eliminee");
    });
    partie.indicesRestants--;
    $("btn-indice").disabled = true; // un seul indice par question
    $("compte-indices").textContent = "(" + partie.indicesRestants + ")";
  }

  /** texteChoisi === null signifie « temps écoulé ». */
  function repondre(texteChoisi) {
    if (!partie || partie.repondu) return;
    partie.repondu = true;
    arreterMinuteur();

    var q = partie.questions[partie.index];
    var correct = texteChoisi === q.reponse;
    if (correct) {
      partie.score++;
    } else {
      partie.erreurs.push({
        film: q.film,
        question: q.question,
        choisie: texteChoisi,
        reponse: q.reponse,
        explication: q.explication
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll("#reponses .reponse"), function (b) {
      b.disabled = true;
      if (b.dataset.texte === q.reponse) b.classList.add("reponse--correcte");
      else if (b.dataset.texte === texteChoisi) b.classList.add("reponse--fausse");
    });

    $("score-direct").textContent = partie.score;
    $("progression").style.width = ((partie.index + 1) / partie.questions.length * 100) + "%";

    var verdict = $("verdict");
    verdict.className = "explication__verdict " + (correct ? "explication__verdict--bon" : "explication__verdict--faux");
    verdict.textContent = correct ? "Bonne réponse !" : (texteChoisi === null ? "Temps écoulé ! " : "Raté… ") + "La réponse était : " + q.reponse + ".";
    $("texte-explication").textContent = q.explication;
    $("btn-suivant").textContent = partie.index + 1 < partie.questions.length ? "Question suivante" : "Voir le résultat";
    $("explication").hidden = false;
    majBoutonIndice();
    $("btn-suivant").focus({ preventScroll: true });
    $("explication").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function questionSuivante() {
    if (!partie || !partie.repondu) return;
    partie.index++;
    if (partie.index >= partie.questions.length) terminerPartie();
    else afficherQuestion();
  }

  // ---------- Minuteur ----------
  function demarrerMinuteur() {
    arreterMinuteur();
    var duree = partie.niveau.minuteur;
    var zone = $("minuteur");
    if (!duree) { zone.hidden = true; return; }
    zone.hidden = false;
    minuteur.duree = duree * 1000;
    minuteur.fin = Date.now() + minuteur.duree;
    majMinuteur();
    minuteur.id = window.setInterval(majMinuteur, 100);
  }

  function majMinuteur() {
    var restant = Math.max(0, minuteur.fin - Date.now());
    var ratio = restant / minuteur.duree;
    $("minuteur-remplissage").style.width = (ratio * 100) + "%";
    $("minuteur-texte").textContent = Math.ceil(restant / 1000) + " s";
    $("minuteur").classList.toggle("minuteur--urgent", restant <= 5000);
    if (restant <= 0) repondre(null);
  }

  function arreterMinuteur() {
    if (minuteur.id) window.clearInterval(minuteur.id);
    minuteur.id = null;
  }

  // ---------- Fin de partie ----------
  function messageResultat(pct) {
    if (pct === 100) return "Parfait ! Un vrai Grand Sorcier !";
    if (pct >= 80) return "Digne de Poudlard !";
    if (pct >= 60) return "Bel effort, jeune sorcier !";
    if (pct >= 40) return "Quelques révisions à la bibliothèque s'imposent…";
    return "Même un Moldu aurait pu faire mieux… Courage !";
  }

  function enregistrerRecord(score, total, pct) {
    var records = lireStockage(CLE_RECORDS, {});
    var actuel = records[partie.niveau.id];
    var meilleur = !actuel || pct > actuel.pourcentage || (pct === actuel.pourcentage && score > actuel.score);
    if (meilleur) {
      records[partie.niveau.id] = {
        score: score,
        total: total,
        pourcentage: pct,
        date: new Date().toLocaleDateString("fr-FR")
      };
      ecrireStockage(CLE_RECORDS, records);
    }
    return meilleur;
  }

  function terminerPartie() {
    arreterMinuteur();
    var total = partie.questions.length;
    var pct = Math.round(partie.score / total * 100);
    var record = enregistrerRecord(partie.score, total, pct);

    $("resultat-niveau").textContent = "Niveau " + partie.niveau.nom + " · " + reglages.films.length + (reglages.films.length > 1 ? " films" : " film");
    $("titre-fin").textContent = messageResultat(pct);
    $("resultat-pourcentage").textContent = pct + " %";
    $("resultat-score").textContent = partie.score + " / " + total;
    $("nouveau-record").hidden = !record;

    var liste = $("liste-erreurs");
    liste.innerHTML = "";
    if (partie.erreurs.length === 0) {
      $("titre-erreurs").textContent = "Aucune erreur, bravo !";
    } else {
      $("titre-erreurs").textContent = partie.erreurs.length === 1 ? "Votre erreur" : "Vos " + partie.erreurs.length + " erreurs";
      partie.erreurs.forEach(function (e) {
        var li = document.createElement("li");
        li.className = "erreur";
        var film = trouverFilm(e.film);
        li.innerHTML =
          '<p class="erreur__film"></p>' +
          '<p class="erreur__question"></p>' +
          '<p class="erreur__choisie"></p>' +
          '<p class="erreur__bonne"></p>' +
          '<p class="erreur__explication"></p>';
        li.querySelector(".erreur__film").textContent = film.court;
        li.querySelector(".erreur__question").textContent = e.question;
        li.querySelector(".erreur__choisie").textContent = e.choisie === null ? "✗ Temps écoulé" : "✗ Votre réponse : " + e.choisie;
        li.querySelector(".erreur__bonne").textContent = "✓ Bonne réponse : " + e.reponse;
        li.querySelector(".erreur__explication").textContent = e.explication;
        liste.appendChild(li);
      });
    }
    afficherEcran("ecran-fin");
    afficherRecords();
  }

  function quitter() {
    arreterMinuteur();
    partie = null;
    afficherRecords();
    afficherEcran("ecran-accueil");
  }

  // ---------- Initialisation ----------
  function initialiser() {
    var sauves = lireStockage(CLE_REGLAGES, null);
    if (sauves && Array.isArray(sauves.films)) {
      var idsValides = DONNEES.films.map(function (f) { return f.id; });
      reglages.films = sauves.films.filter(function (id) { return idsValides.indexOf(id) !== -1; });
      reglages.melange = !!sauves.melange;
      if (trouverNiveau(sauves.niveau)) reglages.niveau = sauves.niveau;
      if ([10, 20, 30].indexOf(sauves.nombre) !== -1) reglages.nombre = sauves.nombre;
    }

    construireAccueil();
    rafraichirAccueil();
    afficherRecords();

    $("btn-indice").addEventListener("click", utiliserIndice);
    $("btn-suivant").addEventListener("click", questionSuivante);
    $("btn-quitter").addEventListener("click", function () {
      if (!partie) quitter();
      else demanderConfirmation("Quitter la partie en cours ? Votre progression sera perdue.", "Quitter", quitter);
    });
    $("btn-rejouer").addEventListener("click", demarrerPartie);
    $("confirmation-oui").addEventListener("click", function () { fermerConfirmation(true); });
    $("confirmation-non").addEventListener("click", function () { fermerConfirmation(false); });
    $("confirmation").addEventListener("cancel", function () { actionConfirmee = null; });
    $("btn-menu").addEventListener("click", quitter);

    // Raccourcis clavier : 1 à 4 / A à D pour répondre, Entrée pour continuer
    document.addEventListener("keydown", function (ev) {
      if (!partie || !$("ecran-quiz").classList.contains("ecran--actif")) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if ($("confirmation").open) return;
      var touche = ev.key.toLowerCase();
      var index = "1234".indexOf(touche);
      if (index === -1) index = "abcd".indexOf(touche);
      if (!partie.repondu && index !== -1) {
        var b = document.querySelectorAll("#reponses .reponse")[index];
        if (b && !b.disabled) b.click();
      } else if (partie.repondu && touche === "enter" && document.activeElement !== $("btn-suivant")) {
        questionSuivante();
      }
    });
  }

  // Exposé pour les tests automatisés uniquement
  window.__quiz = {
    reglages: reglages,
    partie: function () { return partie; },
    preparerQuestions: preparerQuestions
  };

  initialiser();
})();
