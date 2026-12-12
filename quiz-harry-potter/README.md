# Le Grand Quiz des Sorciers

Quiz en français sur les 8 films Harry Potter. Application 100 % locale : HTML, CSS et JavaScript, sans serveur ni installation.

## Lancer le quiz

Double-cliquez sur **`index.html`** : il s'ouvre dans votre navigateur (Edge, Chrome, Firefox…). C'est tout.

## Fonctionnalités

- **Choix des films** : un seul, plusieurs ou les huit (boutons « Tout sélectionner / désélectionner »).
- **Mélanger les films** :
  - activé : questions tirées au hasard parmi les films choisis (le film est rappelé sous chaque question) ;
  - désactivé : film par film, dans l'ordre de sortie, avec un bandeau indiquant le film en cours.
- **4 niveaux**, 4 choix de réponse à chaque fois :

  | Niveau    | Contenu                                      | Minuteur | Indice 50/50   |
  |-----------|----------------------------------------------|----------|----------------|
  | Facile    | Personnages principaux, grands événements    | non      | 3 par partie   |
  | Moyen     | Détails de l'intrigue                         | non      | 3 par partie   |
  | Difficile | Sorts, objets, personnages secondaires        | 20 s     | 3 par partie   |
  | Expert    | Questions pointues                            | 10 s     | aucun          |

- **10, 20 ou 30 questions**, réparties équitablement entre les films choisis. Si la sélection en compte moins (par exemple un seul film), un message l'indique et la partie utilise tout ce qui est disponible.
- Pendant le quiz : barre de progression, score en direct, bonne réponse en vert et mauvaise en rouge, courte explication. Quand le temps est écoulé, la question compte comme une erreur.
- Écran de fin : score, pourcentage, message selon le résultat, liste des erreurs avec les bonnes réponses, boutons « Rejouer » et « Changer les réglages ».
- **Meilleurs scores** par niveau, enregistrés dans le navigateur (localStorage). Vos derniers réglages sont aussi mémorisés.
- Raccourcis clavier : touches `1` à `4` (ou `A` à `D`) pour répondre, `Entrée` pour passer à la question suivante.
- L'ordre des questions et des réponses change à chaque partie.

## Structure

```
quiz-harry-potter/
├── index.html            Interface (accueil, quiz, résultats)
├── css/style.css         Design et mise en page responsive
├── js/app.js             Logique du quiz
├── questions/
│   ├── films.js          Liste des films et des niveaux + mode d'emploi
│   └── filmN-....js      Questions d'un film (un fichier par film)
└── tests/                Scripts de vérification (facultatifs)
```

## Ajouter des questions

1. Ouvrez le fichier du film dans `questions/` (par exemple `film3-prisonnier-d-azkaban.js`) avec un éditeur de texte (Bloc-notes, VS Code…).
2. Dans la liste du niveau voulu (`facile`, `moyen`, `difficile` ou `expert`), copiez un bloc existant et modifiez-le :

   ```js
   { question: "Le texte de la question ?", reponse: "La bonne réponse", leurres: ["Faux 1", "Faux 2", "Faux 3"], explication: "Une phrase courte affichée après la réponse." },
   ```

3. Gardez exactement **3 leurres** et la **virgule** entre deux blocs.
4. Enregistrez puis rechargez la page (F5).

Pour vérifier qu'il n'y a pas d'erreur de syntaxe ou de doublon (Node.js requis) :

```
node tests/verifier-questions.cjs
```

Le test complet dans le navigateur (`node tests/test-navigateur.cjs`) demande Playwright et sert surtout au développement.

## Contenu

867 questions : 26 à 30 par film et par niveau (plus de 100 par film), sur les films (et non seulement les livres), rédigées avec nos propres mots.
Visuels originaux en CSS, polices système. Projet de fans non officiel, sans lien avec les ayants droit.
