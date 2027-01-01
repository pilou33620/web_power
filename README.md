# web_power

**GridMaster** est un jeu de gestion d'un réseau électrique régional, dans le navigateur, sur un plateau d'hexagones en style cartoon (three.js).

La partie est une campagne de 2000 à 2050. Le 1er janvier 2000, une ville nouvelle sort de terre, complètement vierge de toute installation : pas de centrale, pas d'eau courante, pas de collecte des déchets. Ses habitants patientent un an, le temps de l'équiper ; ensuite, les coupures, l'eau qui manque et les poubelles qui débordent comptent. Au fil des années, les villes s'étendent, de nouveaux villages apparaissent et deviennent des villes, et les technologies arrivent à leur date : solaire, éolien en mer, batteries, petits réacteurs, fusion.

La région a trois réseaux à gérer : l'électricité, l'eau et les déchets. Le but est de les étendre à mesure que la région se peuple. En 2050, l'électricité doit être bas carbone, sans coupure ni faillite, l'eau potable servie et conforme aux normes, et les déchets valorisés.

| Époque | À partir de | Ce qui change |
|---|---|---|
| La ville nouvelle | 2000 | tout est à construire : cycles combinés au gaz, turbines à combustion, grandes centrales au charbon (jusqu'en 2010), barrages, nucléaire, éolien, biomasse, lignes de 15 à 400 kV ; l'interconnexion avec la région voisine attend à la frontière |
| Le climat | 2005 | taxe carbone, solaire (2006), éolien en mer et batteries (2012) |
| La transition | 2020 | sortie du charbon obligatoire avant 2032 |
| Le futur | 2035 | petits réacteurs (2030), fusion (2042) |

Les parties enregistrées avant les quartiers (versions précédentes du jeu) ne peuvent plus être chargées : le jeu le dit et propose une nouvelle campagne.

## Installation

### Le plus simple : l'archive de production (sans git, sans rien installer)

Dans la [publication « binaires »](https://github.com/pilou33620/web_power/releases/tag/binaires), prendre l'archive du système :

| Système | Archive |
|---|---|
| Windows | `power-prod-windows-x86_64.zip` |
| Linux x86_64 | `power-prod-linux-x86_64.tar.gz` |
| Raspberry Pi (64 bits) | `power-prod-linux-aarch64.tar.gz` |
| macOS (Apple) | `power-prod-macos-aarch64.tar.gz` |

La décompresser où l'on veut (elle donne un dossier `power/` : le serveur dans `bin/`, la page, les scripts de démarrage), puis double-cliquer sur `demarrer_WEB_POWER.cmd` (Windows) ou lancer `./demarrer_WEB_POWER.sh`. À chaque démarrage, le serveur compare son archive à la dernière publiée ; si elle a changé, il la télécharge (empreinte SHA-256 vérifiée), recopie ses fichiers par-dessus et redémarre. La partie vit dans le navigateur : une mise à jour ne la touche pas.

### Pour développer : le dépôt git

```bash
git clone https://github.com/pilou33620/web_power.git
cd web_power
./demarrer_WEB_POWER.sh             # Windows : demarrer_WEB_POWER.cmd
```

`demarrer_WEB_POWER` obtient d'abord le serveur (`scripts/binaires.sh`, `scripts/binaires.cmd`) : il le compile si `cargo` est installé, sinon il télécharge celui de la publication « binaires », vérifié par son empreinte SHA-256, une fois par version. À la racine, seul le lanceur du système en cours reste visible : le premier lancement masque l'autre. Sur une erreur, la fenêtre reste ouverte avec la raison ; quand le serveur s'est mis à jour (code 75), il est relancé. `lancer.sh` et `lancer.bat` restent, pour web_launcher : ils relaient vers `demarrer_WEB_POWER` avec les mêmes options.

## Jouer

Le jeu est une page web, sans installation ni compilation : `index.html` charge ses styles (`css/`), ses scripts (`js/`) et le moteur graphique de web_engine_3D (`graphismes/`). Voir [Organisation des fichiers](#organisation-des-fichiers).

- **Localement** : `./demarrer_WEB_POWER.sh --local` (Windows : `demarrer_WEB_POWER.cmd --local`), puis l'adresse affichée. Le moteur est en modules JavaScript, que les navigateurs refusent quand on ouvre `index.html` directement (`file://`). Seules les polices viennent d'internet : sans connexion, le jeu marche avec les polices du système.
- **En ligne** : activez GitHub Pages sur la branche `main` (Settings → Pages). Le jeu sera alors disponible à l'adresse `https://pilou33620.github.io/web_power/`.

- **Sur le réseau local** (tablette, autre poste) : `./demarrer_WEB_POWER.sh` (Windows : `demarrer_WEB_POWER.cmd`), ou le bouton de `web_launcher` (port 8794). Le serveur est un petit exécutable Rust (`rust/power`), publié pour Linux x86_64 et Raspberry Pi, macOS et Windows : Rust n'est donc pas nécessaire (voir [Installation](#installation)) ; le premier lancement d'un clone git demande une connexion.
  - L'autre appareil ouvre l'adresse « réseau » affichée, entre une fois le code d'appairage (affiché dans le terminal et sur la carte du launcher), et peut installer la CA du poste depuis `/appairage/ca.pem` pour éviter l'alerte HTTPS.
  - Options : `--port N` (ou `--port=N` ; le port suivant s'il est pris), `--local` (127.0.0.1 seulement, sans code), `--sans-navigateur`, `--sans-pause` (acceptée pour web_launcher ; seul `demarrer_WEB_POWER.cmd` attend une touche, sur une erreur), `--sans-maj` (au démarrage, le serveur met à jour un clone git par `git merge --ff-only`, une archive de production par la publication « binaires », puis `demarrer_WEB_POWER` reprend l'exécutable de la nouvelle version et relance ; sauf sous `web_launcher`, qui s'en charge).
  - Tests du serveur (fichiers servis et refusés, Host, méthodes, en-têtes, options) : `cargo test -p power`, lancé aussi par la CI à chaque envoi.

La partie s'enregistre automatiquement dans le navigateur à chaque jour de jeu : chaque appareil a donc sa propre partie, et le serveur ne stocke rien. Menu → Exporter la partie la télécharge dans un fichier, Importer une partie la reprend (pour garder plusieurs parties ou changer d'appareil). Si le navigateur refuse d'enregistrer (navigation privée, stockage plein), le jeu prévient.

## Écrans

- **Ordinateur et tablette (iPad)** : format paysage, avec la carte à gauche et le panneau de gestion à droite. Une fenêtre d'ordinateur étroite (moins de 900 px) passe en portrait.
- **Téléphone (iPhone)** : format portrait, avec la carte en haut et le panneau qui monte du bas.
- Si l'appareil est tenu dans l'autre sens, un écran demande de le tourner. Le bouton « Continuer ainsi » passe outre.

## Tout est quartier

Chaque hexagone bâti est un quartier de web_engine_3D, à trois niveaux.

- **Installations** : chaque centrale, poste, usine d'eau ou site de déchets est son propre quartier. Depuis sa fiche, on l'agrandit sur place du niveau 1 au niveau 3 : un parc éolien donne 60, puis 120, puis 180 MW. Un niveau coûte 85 % d'une construction neuve et prend 60 % de son délai ; l'installation tourne pendant les travaux. Un emplacement rare (rivière, côte, source) sert donc trois fois.
- **Spécialités** : deux par quartier, définitives, chacune avec son annexe visible sur la carte. Les unes réduisent un malus (voir [Malus et spécialités](#malus-et-spécialités-des-bâtiments)), les autres renforcent le quartier : batteries sur place, atelier de maintenance, panneaux solaires.
- **Villes** : elles grandissent seules. Une ville gagne un quartier sur un hexagone libre voisin, ou un de ses quartiers monte d'un niveau (+15 % d'habitants et de demande par niveau).

## Quatre vues

- **Carte** (touche 1) : toute la région, tous les réseaux à la fois, sans les flux.
- **Électricité** (touche 2) : centrales et postes en surbrillance dorée, courant dans les lignes ; les ouvrages de l'eau s'assombrissent.
- **Eau** (touche 3) : captages, usines, châteaux d'eau et épurations en surbrillance bleue, conduites en transparence avec l'eau qui y coule ; les centrales s'assombrissent.
- **Déchets** (touche 4) : décharges, centres de tri, incinérateurs et compostages en surbrillance orange ; les autres ouvrages s'assombrissent.

On construit dans la vue de chaque réseau. Ces trois vues restent en plein jour ; la nuit et ses lumières se voient dans la vue Carte.

## Gestion de l'eau

- **Ouvrages** :
  - captage de source, forage en nappe, prise d'eau en rivière ;
  - usine de potabilisation ;
  - château d'eau, réservoir sur colline ;
  - station de pompage ;
  - lagunage ;
  - forage profond ;
  - station d'épuration ;
  - dessalement.
- **Conduites et égouts** : tracés d'hexagone en hexagone ; une nouvelle conduite suit de préférence les conduites existantes. Dans une ville raccordée, la distribution se dessine toute seule de quartier en quartier.
- **Simulation**, par réseau connexe et par pas de 15 minutes :
  - demande des habitants et des industries, avec les pointes du matin et du soir et la chaleur ;
  - débit de la rivière, irrigation des fermes l'été, débit réservé, nappe qui se recharge l'hiver ;
  - stocks des châteaux d'eau, fuites qui augmentent avec l'âge des conduites, casses.
- **Qualité** : six paramètres (turbidité, microbes, matières organiques, nitrates, pesticides, micropolluants). Leurs normes se durcissent au fil des années. La chaîne de traitement de chaque usine se complète par étapes : filtre à sable et chlore, charbon actif, ozonation, dénitratation, ultrafiltration.
- **Recherche** : une branche « Eau et assainissement » de 10 technologies. Elle débloque les étapes de traitement après leur date (charbon actif, ozonation, dénitratation, ultrafiltration). Elle réduit aussi les fuites et les casses, augmente la capacité des stations d'épuration, rend le dessalement moins gourmand et ouvre la réutilisation des eaux usées.
- **Crises sanitaires** : une eau chargée en microbes peut déclencher une épidémie dans la ville (typhoïde au début du siècle, puis dysenterie, gastro-entérite). Une épidémie coûte des soins, fait chuter la satisfaction et dure une à deux semaines.
- **Pollutions accidentelles** : un rejet industriel descend la rivière ou un captage de nappe est contaminé pendant quelques jours. On coupe les captages touchés depuis leur fiche ; la recherche « Surveillance continue de la qualité » les coupe automatiquement.
- **Réutilisation des eaux usées** (recherche, à partir de 2010) : une station d'épuration ou un lagunage équipé fournit son eau traitée à l'irrigation des fermes, puis à l'industrie, à la place de l'eau potable et des prélèvements en rivière. Des conduites vertes partent de la station vers les fermes et la zone industrielle les plus proches.
- **Assainissement** : les eaux usées non épurées polluent la rivière en aval et dégradent les prises d'eau. Elles coûtent des amendes.
- **Économie** : prix du m³ réglable, restrictions d'usage, renouvellement des vieilles conduites. Le pompage et le traitement consomment de l'électricité.

## Contenu

- **Plateau** : un quartier par hexagone, avec des règles de pose par terrain (barrage sur rivière, nucléaire au bord de l'eau, éolien en mer sur la côte…). Les villes occupent plusieurs hexagones et s'agrandissent avec les années.
- **Réseau** : lignes 15, 63, 225 et 400 kV tracées d'hexagone en hexagone. Au début, les usines alimentent directement les villes en 15 kV ; plus tard, l'ordre devient centrale → 225 kV → poste 225/63 kV → 63 kV → ville.
  - Seul un poste change de tension : une centrale raccordée en 225/400 kV ne peut pas repartir en 15/63 kV vers une ville.
  - Flux de puissance calculés ligne par ligne (courant continu), avec les pertes.
  - Contrôle du critère N-1, déclenchement des lignes en surcharge, îlotage.
- **Dispatch** : appel des centrales par coût marginal (modifiable), batteries, valeur de l'eau des barrages, import et export, fréquence, délestage.
- **Météo** : saisons, vent, soleil, débit de la rivière, prévisions à 3 jours.
  - À l'écran, par le moteur : aube, jour, crépuscule et nuit à l'heure du jeu, brume, pluie, orage et foudre sur les pylônes, neige, blizzard, gel, canicule, et les couleurs des quatre saisons.
  - La nuit, seules les villes alimentées s'allument : une coupure se voit. Sans eau, les quartiers sèchent ; une installation à l'arrêt ne fume plus, une installation en panne fume noir.
  - La pollution se voit aussi : air autour des cheminées, rivière en aval des rejets, sol des décharges pleines et des dépôts sauvages.
- **Partie tutoriel guidée** (Menu → Partie tutoriel guidée, ou depuis le tutoriel en fiches) : une vraie partie en 22 étapes, avec une fiche de guidage en bas à gauche (en haut sur téléphone). Dans la ville nouvelle de 2000, on construit une turbine et sa ligne, on l'agrandit au niveau 2, puis on pose un captage, un château d'eau et leurs conduites, une station d'épuration et son égout, une décharge, un dépôt et une flotte de camions, puis on découvre les malus d'un bâtiment et les liens entre les réseaux. Chaque étape se valide toute seule ; l'élément à cliquer est encadré de vert et le temps reste en pause, sauf pendant le chantier de la turbine.
- **Tutoriel en fiches** (s'ouvre seul à la première partie, puis Menu → Tutoriel) : quatre sujets, électricité, eau, déchets et territoire. Il reprend la chaîne de l'électricité (centrale → 225/400 kV → poste 225/63 kV → 63 kV → ville) celle de l'eau (captage → potabilisation → château d'eau → ville → égout → épuration → rivière) et celle des déchets (ville → bacs → camions → tri, compost, incinération → décharge), étape par étape.
- **Économie** : tarifs (trop chers, ils font baisser la satisfaction : au-delà de 170 €/MWh pour les habitants, 150 pour le tertiaire, 100 pour l'industrie, qui supprime alors des emplois), combustibles, taxe carbone qui augmente chaque année, prêts. Chaque 1er janvier, l'impôt sur les bénéfices (taux historiques simplifiés : 33 % jusqu'en 2021, 25 % en 2022) puis un dividende à l'État (la moitié du reste) sont prélevés ; les investissements de l'année sont déduits, l'argent qui dort ne l'est pas.
- **R&D** : 55 technologies réparties en 6 branches et 5 niveaux.
- **Événements** : pannes, tempêtes, vagues de froid, canicules, sécheresses, crise du gaz.
- **Ambiance** : fermes sur les plaines et les prairies, habitants, bateaux, oiseaux ; marchés et fêtes dans les centres-villes.
  - Routes entre chaque ville et ses deux voisines, une desserte vers chaque ouvrage et chaque ferme isolés. Elles se redessinent quand on construit ou démolit.
  - Trafic : voitures et camions, plus nombreux à mesure que la région se peuple ; des autobus sur les routes entre les villes et dans chaque ville ; un train entre les deux premières villes.
- **Cartes** :
  - Vallée de Valmont ;
  - Côte d'Émeraude ;
  - Grande plaine agricole ;
  - Île de Kerlann (aucune interconnexion) ;
  - Bassin de Forgeval (industriels exigeants) ;
  - Carrefour des frontières (marché ouvert) ;
  - **Gironde**, une carte réelle à 3 km par case : les 28 communes de la métropole de Bordeaux et 24 autres villes, à leur place et avec leur population de 2000, l'estuaire, sept cours d'eau, la forêt des Landes, les vignes, le bassin d'Arcachon. On reprend des réseaux déjà en service (Blayais, Ambès, incinérateur de Bègles, station Louis-Fargue, dette comprise) ; l'aéroport de Mérignac ne supporte aucune coupure ;
  - carte aléatoire, définie par une graine.
- **Difficultés** : Facile, Normal, Difficile.

## Gestion des déchets

La troisième filière se gère dans la vue **Déchets** (touche 4) et l'onglet Déchets.

- **Production** : chaque ville remplit ses poubelles, plus de 500 kg par habitant et par an en 2005, un peu moins ensuite ; les déchets verts reviennent au printemps et à l'automne, les emballages en fin d'année, les encombrants après une tempête.
- **Camions de collecte** : le premier levier. Camions-bennes (7 t par jour), puis bennes tasseuses (recherche). Trop peu de camions : les bacs débordent et les ordures finissent dans la rue. Trop : chaque camion coûte cher pour rien. L'onglet compare la flotte au besoin ; les camions se voient sur la carte (un pour trois de la flotte, dix-huit au plus) : ils vont du dépôt aux quartiers, puis aux sites.
- **Collecte par flux** : passages par semaine pour les ordures, colonnes à verre, bac jaune des emballages (recherche), bac marron des biodéchets (recherche).
- **Sites** : dépôt de camions, décharge (se remplit, loin des habitations et de la rivière), quai de transfert, usine d'incinération, méthaniseur (2005), compostage, déchèterie (encombrants et déchets verts), centre de tri. Décharges pleines : export d'urgence à prix d'or.
- **Économie** : redevance par habitant, ventes des matières triées à des cours qui bougent (stocker quand un cours s'effondre), taxe sur l'enfouissement qui monte chaque année.
- **Gêne** : dépôts sauvages, bacs qui débordent et riverains des sites pèsent sur la satisfaction. Lentilles Remplissage des bacs et Nuisances.
- **Événements** : grève de la collecte (les camions restent au dépôt, des cortèges défilent au centre des villes et aux dépôts), incendie de centre de tri, effondrement d'un cours, décharge sauvage.
- **Recherche** : une branche « Déchets » de 13 technologies.
- **Diagramme des flux** : d'où viennent les tonnes et où elles vont sur 30 jours ; l'installation saturée est cerclée de rouge. Chaque tonne produite est retrouvée (vérifié chaque jour).
- **Dépôt et quai de transfert** : les camions partent d'un dépôt, collectent, puis vident au site de traitement ou à un quai de transfert plus proche. Plus le trajet est long, moins un camion collecte ; après un quai, de gros porteurs font le reste pour moins cher.
- **Équipages et horaires** : des tournées trop chargées et la collecte de nuit usent les équipages, et des équipages usés font plus souvent grève. La collecte de nuit supprime la gêne du bruit mais coûte 25 % de plus. Recherche « Bennes ergonomiques ».
- **Lien avec l'électricité** : l'incinérateur (4 MW) et le méthaniseur (2005, recherche) produisent selon les tonnes traitées, s'ils sont reliés au réseau en 15 ou 63 kV.
- **Lien avec l'eau** : les stations d'épuration envoient leurs boues dans les flux de déchets (méthaniseur, compost, incinérateur ou décharge) ; les jus des décharges proches de la rivière la polluent, jusqu'aux prises d'eau.
- **Objectif 2050** : 65 % des déchets valorisés, dont 30 % recyclés ou compostés.

## Territoire et habitants

Ce qui relie les trois réseaux et leurs habitants (`js/06c-territoire.js`) :

- **Enquête publique** avant une décharge, un incinérateur, un centre de déchets dangereux, une centrale nucléaire ou un barrage : passer en force (délai normal, riverains fâchés, risque d'un recours en justice qui suspend le chantier 9 mois), concerter (chantier 40 % plus long, aucun recours) ou indemniser la commune (coût +15 %, aucun recours).
- **Réseau de chaleur** (outil Chaleur, vues Électricité et Déchets) : un tuyau orange relie une centrale thermique, un incinérateur ou un méthaniseur à une ville ; dans la vue Carte, il est enterré : une tranchée et ses plaques. La chaleur se vend et remplace une partie du chauffage électrique l'hiver.
- **Quartiers aux attentes différentes** : le centre-ville veut au moins 3 passages par semaine et pas de bruit ; la zone industrielle produit des déchets dangereux à traiter à part (centre de traitement), sinon les fûts stockés finissent par fuir dans la rivière ; l'hôpital ne supporte aucune coupure d'électricité.
- **Fêtes et vacances** : fête nationale, vacances d'été (plus de monde sur la côte et l'île, moins ailleurs), fêtes de fin d'année. Plus de déchets et d'eau à ces dates ; renforts saisonniers (camions et bacs loués 30 jours).
- **Coupures** : une panne fait chuter la satisfaction, puis s'oublie peu à peu (la moitié en trois semaines). Sous 15 % pendant quatre mois, la concession est retirée.
- **Élections municipales** tous les 6 ans à partir de 2002 : le maire est réélu si la satisfaction dépasse 50 %, et fixe une priorité pour le mandat (ville propre, électricité pour tous, eau moins chère, chauffage urbain, zéro décharge, sortie du charbon). Tenue : prime et habitants satisfaits ; manquée : habitants déçus.
- **Plan de crise** (onglet Région) : camions de réserve, groupes électrogènes, citernes, équipes d'astreinte. Coûte chaque année, mais grèves, tempêtes, pollutions, coupures d'hôpital et coupures en cascade comptent deux fois moins.
- **Vieillissement** : chaque bâtiment a une durée de vie (25 à 40 ans). Usé, il tombe plus souvent en panne et gêne davantage ; on le rénove (40 % de son prix) ou on le démantèle (une décharge fermée reste 30 ans sous surveillance, un réacteur coûte 30 % de son prix à démanteler).
- **Cyberattaque** (à partir de 2010) : quelques jours sans alertes, sans prévisions et sans optimisation des tournées. Recherche « Cybersécurité ».
- **Coupure en cascade** : quand une ville est privée d'électricité, les pompes, usines d'eau, épurations et sites de déchets voisins s'arrêtent, sauf s'ils ont un groupe électrogène de secours (amélioration) ou si le plan de crise est actif (moitié de la capacité).
- **Sécheresse et canicule partagées** : en sécheresse, il faut choisir à qui va la rivière (onglet Eau) : l'eau potable (les centrales au bord de l'eau perdent 30 %) ou les centrales (les prises d'eau perdent 40 %). En canicule, les centrales sont bridées, la demande d'eau monte, les déchets sentent plus fort.

## Malus et spécialités des bâtiments

Beaucoup de bâtiments, dans les trois réseaux, ont un malus. La fiche du bâtiment le montre, avec la spécialité qui le réduit, débloquée par une recherche (deux spécialités au plus par quartier) :

| Bâtiments | Malus | Spécialité | Recherche |
|---|---|---|---|
| Grandes centrales au charbon | fumées : riverains gênés, malus du charbon | dépoussiérage et désulfuration | Production |
| Centrale au gaz, turbine | oxydes d'azote : riverains gênés | brûleurs bas NOx | Production |
| Station d'épuration, lagunage | odeurs près des villes | couverture et désodorisation | Eau |
| Station d'épuration, lagunage | boues à éliminer | déshydratation des boues (÷3) | Eau |
| Décharge | jus qui polluent la rivière | casiers étanches | Déchets |
| Décharge | odeurs et méthane | captage du biogaz | Déchets |
| Incinérateur | fumées | traitement des fumées | Déchets |
| Compostage, méthaniseur | odeurs | bâtiment fermé | dès le début |
| Pompes, usines d'eau, épurations, sites de déchets | s'arrêtent pendant les coupures | groupe électrogène de secours | dès le début |

La maquette autonome qui a servi à concevoir ce mode reste dans `maquettes/dechets.html`.

## Organisation des fichiers

Le découpage reprend celui de web_cao : une page, un dossier `css/` et des scripts numérotés dans `js/`.

| Fichier | Contenu |
|---|---|
| `index.html` | la page : structure HTML, chargement du moteur et des scripts |
| `graphismes/` | **la bibliothèque graphique de web_engine_3D** (son dossier `lib/`) : le moteur 3D (`engine/` : rendu, caméra, terrain en piliers, végétation, eau, ciel et heure du jour, météo, nuages, brouillard), les modèles détaillés des quartiers (`modeles/`) et three.js (`three/`). Ne pas modifier ici : les graphismes se modifient dans web_engine_3D (`src/`, puis `npm run lib`), puis `bash outils/maj-graphismes.sh` ; la CI vérifie que ce dossier est identique à `lib/` de web_engine_3D, et l'action « graphismes » propose chaque lundi la dernière version |
| `css/style.css` | tous les styles, mises en page paysage et portrait comprises |
| `js/00-appareil.js` | détection ordinateur, tablette ou téléphone, avant l'affichage |
| `js/01-moteur.js` | branche le moteur de web_engine_3D : canevas, caméra, boucle, plateau, ciel ; `MONDE`, le groupe où le jeu dessine en ses unités |
| `js/01-outils.js` | utilitaires, grille hexagonale |
| `js/02-terrain.js` | génération des cartes et du terrain |
| `js/02b-gironde.js` | données de la carte de la Gironde, écrites par `outils/gironde.py` : ne pas modifier à la main |
| `js/03-plateau.js` | la carte du jeu donnée au moteur (terrain, rivière, villes, fermes, terres inexplorées), quartiers posés sur les cases, aperçu avant la pose |
| `js/05-catalogue.js` | catalogue des centrales et des postes, tensions des lignes |
| `js/06-eau.js` | réseau d'eau : ouvrages, conduites, qualité, simulation |
| `js/06b-dechets.js` | déchets : sites, collecte, tri, traitement, marché, simulation journalière |
| `js/06c-territoire.js` | chaleur, fêtes, élections, plan de crise, vieillissement, cascades, déchets dangereux |
| `js/07-epoques-rd.js` | époques de la campagne, recherche |
| `js/08-installations.js` | état de la partie, construire, agrandir, spécialiser et démolir |
| `js/08b-gironde.js` | la Gironde : terrain, villes, lieux, ouvrages et réseaux en service au départ |
| `js/09-lignes.js` | lignes électriques et leurs règles de raccordement, dessin des lignes et des conduites |
| `js/10-reseau.js` | topologie, flux de puissance, critère N-1 |
| `js/11-meteo-demande.js` | soleil, météo, demande |
| `js/12-dispatch.js` | appel des centrales, stockage, import |
| `js/13-simulation.js` | pas de 15 minutes : économie, pannes, événements |
| `js/14-superpositions.js` | survol, sélection, lentilles |
| `js/15-camera.js` | la caméra du moteur vue du jeu (regard, clics, survol) |
| `js/16-interface.js` | barre de construction, survol, clics sur la carte |
| `js/17-panneaux.js` | panneaux de gestion (électricité, eau et déchets) |
| `js/18-hud.js` | barre du haut, étiquettes, mini-carte |
| `js/19-vues.js` | les quatre vues : carte, électricité, eau, déchets |
| `js/20-actions.js` | boutons, menu, tutoriel, bilans annuels |
| `js/21-partie.js` | nouvelle partie, sauvegarde, chargement |
| `js/22-banc.js` | stratégies programmées du banc d'équilibrage |
| `js/23-ambiance.js` | tracé des routes, trafic, train, bateaux |
| `js/24-ciel.js` | l'heure, la météo, la saison, les coupures et la pollution du jeu données au moteur |
| `js/25-boucle.js` | démarrage ; l'image du jeu, appelée par la boucle du moteur |
| `js/26-maquette.js` | `index.html#maquette` (bouton « Voir la maquette de la carte » du menu, carte Gironde) : la carte à regarder, sans le jeu |

Les scripts sont des scripts classiques chargés dans l'ordre de leur numéro : ils partagent leurs déclarations, donc un fichier peut utiliser ce que les précédents ont défini. Seul le moteur (`js/01-moteur.js` et `graphismes/`) est en modules ES : le jeu se joue donc par un serveur (`demarrer_WEB_POWER`), pas en ouvrant `index.html` directement.

**Le moteur et le jeu :** le moteur de web_engine_3D compte une case pour 1 et place la case (0, 0) à l'origine ; le jeu garde ses unités (une case de 10, carte centrée) et dessine dans `MONDE`, un groupe ramené à l'échelle du moteur. Le plateau, la caméra, la météo, l'heure du jour et la brume des terres inexplorées sont ceux du moteur ; le jeu leur donne sa carte, son horloge et sa météo.

Le serveur (`rust/power/src/serveur.rs`) ne sert que la page, `css/*.css`, `js/*.js` et les modules du moteur (`graphismes/engine/`, `graphismes/modeles/`, `graphismes/ville/`, `graphismes/three/`) avec les modèles de trains (`graphismes/assets/`).

## Banc d'équilibrage

Le banc joue des campagnes complètes de 2000 à 2050 avec trois stratégies programmées (aucune IA) :

- **Passif** : ne construit rien. Il doit être révoqué dès 2001.
- **Fossile** : courant importé, turbines et gaz, au moindre coût. Il doit survivre jusqu'en 2050, souvent endetté, sans atteindre l'objectif bas carbone.
- **Bas carbone** : barrages et éolien, puis solaire, biomasse, batteries et petits réacteurs. Il doit gagner.

Il sert à vérifier l'équilibrage après une modification. Ces robots ne sont pas des joueurs parfaits : ils montrent qu'un chemin raisonnable existe sur chaque carte.

**Dans le jeu** : Menu → Banc d'équilibrage.

**En ligne de commande**, avec plusieurs parties en parallèle et un rapport année par année :

```bash
cd banc
```

```bash
npm install
```

```bash
npx playwright install chromium
```

```bash
node banc.js diffs=normal strats=passif,fossile,vert paralleles=4
```

Options disponibles :

| Option | Valeurs |
|---|---|
| `cartes=` | `valmont`, `littoral`, `plaine`, `ile`, `industrie`, `marche`, `gironde`, `aleatoire` |
| `diffs=` | `facile`, `normal`, `difficile` |
| `strats=` | `passif`, `fossile`, `vert` |
| `graine=` | graine de la carte aléatoire |
| `fin=` | année d'arrêt (2050 par défaut) : `fin=2010` pour un essai court |
| `sortie=` | préfixe des fichiers produits |

Le programme écrit `banc-resultats.json` et `banc-rapport.md`. Les résultats de référence sont dans [`banc/rapport-reference.md`](banc/rapport-reference.md).

Au même endroit, `node quartiers.js <adresse du jeu>` vérifie dans le vrai jeu les niveaux, les spécialités, la croissance des villes, la sauvegarde, l'oubli des pannes et le tarif industriel. `node gironde.js <adresse du jeu>` vérifie que les 52 villes de la Gironde sont servies dès le départ. `node tutoriel.js <adresse du jeu>` joue les 22 étapes du tutoriel guidé à la souris et vérifie que chacune se valide (5 minutes environ sans carte graphique).

`node fluidite.js <adresse du jeu>` vérifie que le jeu passe tout seul en qualité légère sur un appareil trop lent (moins de 25 images par seconde pendant 8 s), sauf si le joueur a choisi sa qualité.
