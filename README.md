# Pixel Prompt

Un prototype de jeu de puzzle pixel art où le chat de Mistral AI répare un monde perturbé en assemblant des prompts avec des tokens.

## Jouer

Le jeu est une application web statique, sans framework ni dépendance.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Ouvrir `http://127.0.0.1:8000` dans un navigateur récent.

## Contrôles

- **Flèches** ou **WASD** : déplacer le chat.
- **Clic sur une case** : avancer d’un pas vers cette case par le chemin le plus court.
- **Maj + flèche** : dasher de deux cases.
- **Espace** : miauler pour révéler les tokens cachés et figer les bugs pendant un tour.
- **Clic sur un token** ou **1–9** : l’ajouter au prompt.
- **Clic sur un mot du prompt** : le retirer.
- **Entrée** : exécuter le prompt une fois devant la machine.
- **Retour arrière** : annuler le dernier mot.
- **Échap** : ouvrir l’aide ou fermer une fenêtre.

Un pad tactile est affiché sur les petits écrans.

## Règles

1. Explorer l’atelier et ramasser les tokens en marchant dessus.
2. Assembler les mots dans le bon ordre dans le constructeur de prompt.
3. Revenir devant la machine jaune et exécuter le prompt.
4. Gagner des étoiles selon le nombre de déplacements et d’erreurs.

Les mauvais prompts produisent des hallucinations amusantes sans bloquer la partie. Les collisions avec les bugs ramènent le chat au départ et comptent comme une erreur.

Le mode **Rush** enchaîne les ateliers avec un chrono de 60 secondes. Chaque victoire ajoute du temps et un bonus de score. La progression, les records et la préférence sonore sont sauvegardés localement dans le navigateur.

## Vérifications

```bash
npm test
npm run check
```

Les tests couvrent la géométrie des niveaux, l’accessibilité des tokens et des machines, les déplacements, les collisions, les tokens cachés, le dash, l’édition des prompts et la complétabilité des trois niveaux.

## Direction artistique

Prototype indépendant inspiré de l’univers et des [guidelines de marque Mistral AI](https://mistral.ai/brand/) : chat pixelisé, dégradés jaune/orange/rouge, aplats vibrants, grille visible et typographies monospace et sans serif. Les sprites SVG sont originaux et générés localement ; aucune image, police ou ressource externe n’est requise.
