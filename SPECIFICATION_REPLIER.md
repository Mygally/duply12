# REPLIER — Spécification fonctionnelle et technique complète

> Document de référence pour toute IA ou développeur qui reprend le projet.
> Tout ce qui figure ici a été **discuté et verrouillé** avec le propriétaire du projet.
> Avancement réel : voir [`CHECKLIST_DEVELOPPEMENT.md`](./CHECKLIST_DEVELOPPEMENT.md).

---

## 0. Visuel de référence (cible à atteindre exactement)

![Maquette Replier — Cockpit consolidé](./docs/reference/Replier.png)

Ce visuel est la **page de travail (cockpit) affichée quand l'utilisateur ouvre/crée un projet**.
Il faut respecter **exactement** : structure, ergonomie, responsive, couleurs, icônes, libellés.
**Exception unique : aucune donnée de démo** (pas de `apple.com`, pas de « 12 pages analysées », pas de faux code). Chaque zone affiche un état vide/initial jusqu'à ce que l'utilisateur produise ses propres données.

---

## 1. Vision

Replier est un outil High-Tech qui :
1. reçoit une URL de site web cible ;
2. **consulte le site via Browserless** (Chromium complet, JS exécuté) ;
3. analyse minutieusement chaque section (structure, colonnes, couleurs, icônes, images, polices) ;
4. **rédige le code HTML complet** reproduisant la ou les pages (une ou plusieurs selon la demande) ;
5. permet de **prévisualiser** le résultat ;
6. offre un **Studio** pour modifier en langage naturel n'importe quelle section ou sous-élément, générer des images/icônes IA et les insérer réellement.

Des **configurations avancées** sont disponibles au moment de saisir l'URL.

---

## 2. Règles verrouillées (non négociables)

| # | Règle |
|---|-------|
| R1 | **Zéro donnée de démo** : seules les données réelles de l'utilisateur apparaissent. Hub vierge → invitation « + Nouveau projet ». |
| R2 | **Browserless obligatoire** pour toute consultation d'URL, toujours **côté serveur** (Server Functions), clé API jamais exposée au navigateur. |
| R3 | **Backend = le Supabase personnel du propriétaire** (pas Lovable Cloud). Le propriétaire exécute lui-même le SQL dans son éditeur SQL. Persistance temps réel des données utilisateurs. |
| R4 | **IA = Lovable AI Gateway** (texte/code et génération d'images). Les « modèles GPT-2 » de la maquette sont des libellés produit ; les appels réels utilisent les modèles d'images disponibles via Lovable AI. |
| R5 | **Puissance avant légèreté** : bibliothèques lourdes acceptées, capacités réelles, aucun stub ni simulation. |
| R6 | **Authentification sans friction** : email + mot de passe, **sans confirmation e-mail**, **sans Google** obligatoire. |
| R7 | **Modifications chirurgicales** : l'IA ne reçoit et ne modifie que le fragment ciblé ; le reste de la page est intact. Undo/Redo. |
| R8 | **Responsive** complet de l'outil lui-même. |

---

## 3. Parcours utilisateur (3 étapes)

```text
 [ /auth ]  ──connexion──►  [ /projects ]  ──ouvrir/créer──►  [ /project/$id ]
 Inscription/Connexion      Hub de projets                    Cockpit Replier
 sans email de confirmation (vide au départ)                  (visuel de référence)
```

1. **/auth** — point d'entrée obligatoire si non connecté.
2. **/projects** — cartes (miniature, URL cible, date, palette, tags), bouton « Nouveau projet », actions : Ouvrir, Dupliquer, Renommer, Exporter ZIP, Supprimer.
3. **/project/$id** — cœur de l'outil.

---

## 4. Anatomie du cockpit (mode productif consolidé)

| Zone | Contenu |
|------|---------|
| Sidebar gauche | Logo flèche cyan « Replier » ; Cloner un site ; Studio d'édition ; Génération d'images (GPT-2 & modèles avancés) ; Mes projets ; Paramètres |
| Header | Champ URL + bouton cyan « Analyser le site » (+ configurations avancées) ; Projets ; cloche ; avatar « Utilisateur — Plan » |
| Pipeline | 5 étapes : Accès au site → Analyse du contenu → Analyse des sections → Génération du code → Terminé ; carte de résultat (pages analysées, éléments détectés, « Voir le rapport ») |
| Onglets | Aperçu / Structure / Éléments / Médias / Couleurs / Polices / Rapport ; boutons « Télécharger le code » et violet « Ouvrir dans le Studio » |
| Colonne 1 | « Sections détectées N » : liste numérotée (Header, Hero, …) avec badge |
| Colonne 2 | « Aperçu du site cloné » : iframe sandboxée, Desktop/Tablette/Mobile, « Ouvrir dans un nouvel onglet » |
| Colonne 3 | « Code HTML » : onglets HTML / CSS / JS / Ressources, « Copier le code » |
| Bas gauche | « Studio de création » : 4 cartes (Modifier par texte, Générer une image, Ajouter un élément, Modifier le style) ; barre Texte/Image/Bouton/Icône/Vidéo/Section ; prompt ; badge « Sélection : … » ; bouton cyan « Appliquer les modifications ✨ » |
| Bas droite | « Génération d'images (GPT-2) » : modèle, style, résolution, créativité, détails, aperçu, « Générer l'image », « Insérer dans la section » |

**Palette** : fond `#080b11`→`#0d131f`, bordures `#1e293b`, cyan `#00e5ff`/`#0ea5e9`, violet `#8b5cf6`/`#6366f1`, vert `#10b981`, cartes bleu ciel / émeraude / ambre / fuchsia.

### Modes plein écran
Chaque section du cockpit existe aussi **en plein écran** avec 100 % des fonctionnalités :
- **A. Studio d'édition** — inspecteur 2 niveaux, fil d'Ariane DOM, surligneur de zone, theming de marque, Undo/Redo.
- **B. Génération d'images & assets** — icônes sans fond, injection de palette, variantes, ratios, prompt négatif, seed.
- **C. Simulateur multi-écrans** — châssis iPhone/Android, tablette, desktop 1280/1440/1920, rotation, zoom 50/75/100 %/plein écran, édition en vue mobile.
- **D. Éditeur de code avancé** — CodeMirror/Monaco, arborescence, diff split-view, Prettier, export ZIP.

---

## 5. Fonctionnalités détaillées

### 5.1 Analyse via Browserless
- Server Function → Browserless : HTML hydraté (`/content`), captures HD desktop + mobile (`/screenshot`), styles calculés/polices/couleurs/bounding boxes (`/function`).
- Résultats persistés (`scraping_runs`, `project_sections`, `project_code_files`).
- L'IA (Lovable AI) découpe en sections et rédige le code HTML/CSS/JS complet.

### 5.2 Inspecteur & patch IA chirurgical
- Double niveau : **section** ou **sous-élément** (h1, paragraphe, bouton, carte, image, icône).
- **Fil d'Ariane DOM cliquable** (`Section > Container > Grid > Card > Bouton`) pour élargir/restreindre.
- L'IA reçoit uniquement le fragment + le design system ; patch appliqué sans recharger ; historique Undo/Redo (`studio_modifications`).

### 5.3 Studio d'images (façon Leonardo.ai)
- Modèles/styles (Photoreal, 3D Render & Glass, Cyber Neon, Minimalist Vector), prompt + Magic Prompt, prompt négatif, ratios 16:9/1:1/4:3/9:16, créativité, détails, éclairage.
- Galerie de variantes, zoom, **insertion réelle** : remplacement du `src` d'un `<img>` (ratio, arrondis, `object-cover` préservés) ou image de fond de section.
- Stockage dans le bucket Supabase du projet.

### 5.4 Identité de marque
- Palette de marque (primaire, secondaire, accent, ambiance) **injectée dans chaque prompt d'image** (cohérence éditoriale).
- **Re-theming 1 clic** de la page ou de sections ciblées (CTA, dégradés, glows, bordures, contrastes WCAG).
- Phase 6 : palette explicite HTML/CSS classée par fréquence, édition globale sans appel IA et historique Undo/Redo. Les retouches ciblées restent accessibles via le Studio ; attribution automatique des rôles de marque et contrôle de contraste restent hors de cette étape.

### 5.5 Assets sans fond & surligneur de zone
- Génération d'icônes, badges, mascottes **sans arrière-plan** (PNG alpha / SVG), détourage WASM.
- **Surligneur** : l'utilisateur encadre une zone sur la preview + consigne en langage naturel → l'IA trouve l'ancrage DOM et injecte le conteneur adapté.

### 5.6 Simulateur, audit & export
- Simulateur multi-écrans (voir §4 C).
- Comparateur pixel-perfect (overlay d'opacité 0-100 % de la capture Browserless).
- Audit WCAG / débordements 375 px / alt SEO.
- Export HTML5+Tailwind ou React/JSX, archive ZIP.

---

## 6. Architecture technique

```text
Navigateur (TanStack Start / React 19)
   │  Server Functions (createServerFn)
   ▼
Serveur ──► Browserless API (clé secrète BROWSERLESS_API_KEY)
   │   ──► Lovable AI Gateway (LOVABLE_API_KEY) : code + images
   ▼
Supabase du propriétaire (Auth, Postgres + RLS, Storage, Realtime)
```

### Suite de moteurs (verrouillée)
1. AST : `cheerio` / `htmlparser2`
2. Formatage : `prettier/standalone`
3. Surligneur : calque HTML natif (Phase 6, sans dépendance externe)
4. Détourage : `@imgly/background-removal` (WASM)
5. Couleurs : extraction et remplacement des couleurs explicites HTML/CSS natifs (Phase 6)
6. Diff : `diff` + vue split
7. Packaging : `jszip` + `file-saver`
8. Font Resolver (Google Fonts)
9. Comparateur pixel-perfect
10. Animations & micro-interactions
11. Convertisseur multi-framework (HTML / React)
12. Audit WCAG en direct

### Base de données (Supabase du propriétaire)
Tables : `user_roles`, `profiles`, `projects`, `scraping_runs`, `project_sections`, `project_code_files`, `studio_modifications`, `ai_generated_images`.
Buckets : `project-assets`, `cloned-screenshots`, `ai-generated-media`, `project-exports`.
RLS activée partout (chaque utilisateur ne voit que ses données). Script fourni au propriétaire dans le chat.

### Variables d'environnement attendues
- Navigateur : `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Serveur (secrets) : `BROWSERLESS_API_KEY`, `LOVABLE_API_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`

---

## 7. Répartition du travail
- **Propriétaire** : exécute le SQL dans son Supabase, fournit l'URL + clé publique Supabase et la clé Browserless.
- **IA Lovable** : construit l'interface et la logique, en cochant `CHECKLIST_DEVELOPPEMENT.md` uniquement pour ce qui est réellement fait.
