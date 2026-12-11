/*
 * ============================================================
 *  LISTE DES FILMS ET MODE D'EMPLOI POUR AJOUTER DES QUESTIONS
 * ============================================================
 *
 *  Chaque film a son propre fichier dans ce dossier (film1-..., film2-..., etc.).
 *  Pour ajouter une question, ouvrez le fichier du film et copiez un bloc existant
 *  dans la liste du niveau voulu ("facile", "moyen", "difficile" ou "expert") :
 *
 *    {
 *      question: "Le texte de la question ?",
 *      reponse: "La bonne réponse",
 *      leurres: ["Mauvaise réponse 1", "Mauvaise réponse 2", "Mauvaise réponse 3"],
 *      explication: "Une phrase courte affichée après la réponse."
 *    },
 *
 *  - Il faut exactement 3 leurres (le quiz affiche 4 choix, mélangés à chaque partie).
 *  - N'oubliez pas la virgule entre deux blocs.
 *  - Enregistrez, puis rechargez la page (F5) : la question est prise en compte.
 */

window.QUIZ = {
  films: [
    { id: 1, titre: "Harry Potter à l'école des sorciers", court: "L'École des sorciers", annee: 2001 },
    { id: 2, titre: "Harry Potter et la Chambre des secrets", court: "La Chambre des secrets", annee: 2002 },
    { id: 3, titre: "Harry Potter et le Prisonnier d'Azkaban", court: "Le Prisonnier d'Azkaban", annee: 2004 },
    { id: 4, titre: "Harry Potter et la Coupe de feu", court: "La Coupe de feu", annee: 2005 },
    { id: 5, titre: "Harry Potter et l'Ordre du Phénix", court: "L'Ordre du Phénix", annee: 2007 },
    { id: 6, titre: "Harry Potter et le Prince de sang-mêlé", court: "Le Prince de sang-mêlé", annee: 2009 },
    { id: 7, titre: "Harry Potter et les Reliques de la Mort – 1re partie", court: "Les Reliques de la Mort – 1re partie", annee: 2010 },
    { id: 8, titre: "Harry Potter et les Reliques de la Mort – 2e partie", court: "Les Reliques de la Mort – 2e partie", annee: 2011 }
  ],

  niveaux: [
    { id: "facile", nom: "Facile", description: "Personnages principaux et grands événements.", minuteur: 0, indices: true },
    { id: "moyen", nom: "Moyen", description: "Détails de l'intrigue.", minuteur: 0, indices: true },
    { id: "difficile", nom: "Difficile", description: "Sorts, objets et personnages secondaires.", minuteur: 20, indices: true },
    { id: "expert", nom: "Expert", description: "Questions pointues, aucun indice.", minuteur: 10, indices: false }
  ],

  // Rempli par les fichiers de questions : questions[idFilm][niveau] = [ ... ]
  questions: {},

  /** Ajoute des questions pour un film (appelé par chaque fichier filmX-....js). */
  ajouter: function (idFilm, parNiveau) {
    var cible = this.questions[idFilm] || (this.questions[idFilm] = {});
    Object.keys(parNiveau).forEach(function (niveau) {
      cible[niveau] = (cible[niveau] || []).concat(parNiveau[niveau]);
    });
  }
};
