# Checklist de développement — Replier

> Cocher `[x]` **uniquement** ce qui est réellement implémenté et vérifié dans le code.
> Référence : [`SPECIFICATION_REPLIER.md`](./SPECIFICATION_REPLIER.md).

## Phase 0 — Documentation & base de données
- [x] Spécification complète `SPECIFICATION_REPLIER.md` avec visuel de référence
- [x] Checklist de développement
- [x] Script SQL complet fourni au propriétaire
- [ ] SQL exécuté par le propriétaire dans son Supabase
- [ ] Clés Supabase (URL + clé publique) ajoutées au projet
- [ ] Clé `BROWSERLESS_API_KEY` ajoutée aux secrets

## Phase 1 — Design system & structure
- [x] Thème sombre Replier (tokens couleurs, polices)
- [x] Routes `/auth`, `/projects`, `/project/$id`

## Phase 2 — Authentification & Hub
- [ ] Inscription / connexion email + mot de passe sans confirmation
- [x] Garde de routes (redirection vers /auth)
- [x] Hub projets vide + « Nouveau projet »
- [ ] Actions projet : ouvrir, dupliquer, renommer, supprimer, exporter ZIP

## Phase 3 — Cockpit (visuel de référence)

> Interface et interactions de surface implémentées, sans appels Browserless ni IA.
> Compilation contrôlée ; essais dans le navigateur et sauvegarde réelle à vérifier par le propriétaire.

- [x] Sidebar : navigation, historique, profil et déconnexion
- [x] Header (URL, Analyser le site, Projets, cloche, avatar)
- [x] Sauvegarde de l’URL dans Supabase, validation, état d’enregistrement et erreur avec nouvelle tentative
- [x] Configurations avancées d'analyse (viewport, délai, cookies, bypass)
- [x] Pipeline 5 étapes en attente + carte de résultat initiale
- [x] Onglets Aperçu/Structure/Éléments/Médias/Couleurs/Polices/Rapport
- [x] Panneau Sections détectées : lecture Supabase, sélection, chargement et erreurs
- [x] Panneau Aperçu : iframe sandboxée, Desktop 1440px / Tablette 768px / Mobile 375px, nouvel onglet si contenu disponible
- [x] Panneau Code : HTML/CSS/JavaScript/Ressources, lecture Supabase et copie si contenu disponible
- [x] Studio de création : 4 cartes, barre d’outils, prompt, sélection et image de référence
- [x] Génération d'images : interface, style, format, créativité, détails et prompt
- [x] États vides (zéro démo) partout ; actions sans moteur désactivées explicitement
- [x] Mise en page adaptative : navigation mobile, panneaux empilés, débordements internes
- [ ] Vérification visuelle et fonctionnelle par le propriétaire, dont sauvegarde de l’URL après réouverture

## Phase 4 — Moteur Browserless & génération de code

> Code implémenté et compilé ; essai réel à faire par le propriétaire après ajout de `BROWSERLESS_API_KEY`.

- [x] Server Function Browserless (HTML rendu, feuilles de style, scripts, titre, favicon, couleurs, polices)
- [x] Captures d’écran HD desktop + mobile (Browserless `/screenshot` → bucket `cloned-screenshots`)
- [x] Découpage en sections (header, nav, hero, features, pricing, faq, footer…)
- [x] Génération / reconstitution du code par IA (Lovable AI, fichiers `reconstructed.html` / `reconstructed.css`)
- [x] Persistance Supabase des résultats (sections, fichiers, run, statut du projet)
- [x] Bouton « Analyser le site », pipeline relié au statut réel, erreurs avec réessai
- [ ] Vérification réelle par le propriétaire

## Phase 5 — Studio IA chirurgical
- [x] Sélection section / sous-élément dans l'iframe
- [x] Fil d'Ariane DOM
- [x] Patch IA du fragment ciblé
- [x] Undo / Redo

> Connexion frontend implémentée et vérifiée par tests légers : sélection et fragment source exact, ancêtres cliquables, modification et historique avec appels serveur simulés. Les scripts du site cloné restent interdits. Validation réelle sur un projet connecté à Supabase et avec Lovable AI à faire par le propriétaire ; aucune session Supabase personnelle n’est disponible pour la vérification automatique.

## Phase 6 — Surligneur & theming de marque
- [x] Surligneur de zone (calque HTML natif, rectangle associé au fragment DOM et à la consigne IA)
- [x] Palette de marque & re-theming (couleurs explicites HTML/CSS, remplacement global, sauvegarde et Undo/Redo)

> Tests légers de zone, remplacement des couleurs, historique et synchronisation du Studio validés ; compilation contrôlée. Essai réel avec Supabase et Lovable AI à faire par le propriétaire. Les couleurs nommées, OKLCH et les styles externes non reconstitués ne sont pas couverts.

## Phase 7 — Studio d'images
- [ ] Génération via Lovable AI
- [ ] Assets sans fond (détourage)
- [ ] Insertion réelle dans une section
- [ ] Stockage dans Supabase Storage

## Phase 8 — Modes plein écran, simulateur & export
- [ ] Modes plein écran A/B/C/D
- [ ] Simulateur avec châssis, rotation, zoom
- [ ] Diff, Prettier, comparateur pixel-perfect, audit WCAG
- [ ] Export ZIP / React
