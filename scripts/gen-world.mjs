// Générateur de la couche MONDE (P4-WORLD) : data/world/<région>.json
//  - silhouette du continent (contour tracé depuis de vraies coordonnées lon/lat, projeté puis normalisé)
//  - towns[] (villes, routes, ports, ligue…) placées à leur vraie position géographique
//  - arenas[] (un bâtiment par arène, posé dans SA ville), centers[], routes[], hideouts[], sanctuary
// Usage : node scripts/gen-world.mjs   (à lancer après gen-data.mjs)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "..", "data");
const OUT = path.join(DATA, "world");
fs.mkdirSync(OUT, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const species = read("pokemon.json");
const gyms = read("gyms.json");
const worldJson = read("world.json");

/* ------------------------------------------------------------------ */
/*  CONTOURS (lon, lat) — sens horaire, fermés automatiquement          */
/* ------------------------------------------------------------------ */
const AFRICA = [[-5.9,35.8],[-2.0,35.1],[3.0,36.8],[10.3,37.2],[11.1,35.2],[10.1,33.9],[15.2,32.3],[19.8,30.3],[20.1,32.1],[23.0,32.6],[25.2,31.6],[29.0,30.9],[32.3,31.3],[32.6,29.9],[33.9,27.4],[35.5,24.0],[37.3,19.5],[39.2,15.6],[41.5,13.2],[43.2,11.7],[44.5,10.6],[48.0,11.2],[51.2,11.8],[50.8,10.2],[49.0,6.5],[47.6,3.5],[45.5,1.5],[42.8,-1.0],[40.5,-2.7],[39.3,-5.5],[39.7,-8.5],[40.5,-11.0],[40.6,-14.8],[37.0,-18.3],[35.0,-20.5],[35.5,-24.0],[33.0,-25.8],[32.8,-28.5],[31.0,-30.5],[28.5,-32.8],[25.5,-34.0],[20.5,-34.7],[18.4,-34.2],[17.9,-31.0],[15.2,-27.0],[14.5,-22.5],[12.5,-18.0],[13.3,-12.5],[13.8,-8.5],[12.2,-5.0],[9.3,-1.0],[9.6,3.8],[8.7,4.5],[6.0,4.3],[3.0,6.2],[-1.5,5.0],[-4.5,5.2],[-7.5,4.4],[-11.3,6.8],[-13.3,8.6],[-15.0,11.0],[-16.8,13.6],[-17.5,15.5],[-16.4,19.5],[-16.8,21.5],[-14.5,26.0],[-13.0,27.8],[-10.0,29.5],[-9.7,31.2],[-8.8,33.2],[-6.8,34.2]];
const MADAGASCAR = [[49.3,-12.1],[50.4,-15.4],[49.7,-17.9],[48.3,-21.5],[47.2,-24.9],[45.2,-25.5],[43.8,-23.6],[44.4,-20.2],[44.0,-17.0],[46.0,-15.7],[47.5,-14.8],[48.4,-13.3]];
const AMERICAS = [[-168.0,65.6],[-166.0,68.4],[-156.5,71.3],[-141.0,69.7],[-128.0,70.2],[-115.0,68.8],[-108.0,68.2],[-96.0,68.6],[-94.0,71.0],[-85.0,69.5],[-82.0,66.5],[-86.0,66.0],[-90.0,64.0],[-94.5,60.0],[-92.5,57.0],[-88.0,56.0],[-82.5,55.0],[-82.0,52.5],[-79.5,51.5],[-79.0,54.5],[-77.0,58.5],[-78.0,62.3],[-73.0,62.0],[-69.0,59.5],[-65.0,60.5],[-62.0,57.5],[-59.0,54.0],[-56.0,52.0],[-60.0,50.2],[-65.0,49.0],[-64.5,46.0],[-61.0,45.5],[-65.5,43.5],[-70.0,43.7],[-70.5,41.7],[-74.0,40.4],[-75.5,37.5],[-76.5,35.0],[-79.5,33.0],[-81.2,30.5],[-80.1,26.8],[-80.5,25.2],[-82.0,26.0],[-83.0,29.0],[-85.5,30.0],[-89.5,30.2],[-89.2,29.0],[-92.5,29.6],[-94.8,29.2],[-97.4,26.8],[-97.8,22.2],[-96.2,19.0],[-94.5,18.2],[-91.5,18.7],[-90.4,21.0],[-87.0,21.5],[-87.8,18.5],[-88.2,15.8],[-84.0,15.9],[-83.3,12.5],[-83.8,10.0],[-82.0,9.0],[-79.5,9.4],[-77.4,8.7],[-75.5,10.6],[-72.0,12.0],[-71.0,11.0],[-67.5,10.5],[-64.0,10.6],[-61.0,10.6],[-60.0,8.5],[-57.0,6.0],[-52.0,4.8],[-51.0,1.5],[-49.5,-0.5],[-44.5,-2.4],[-40.0,-2.9],[-35.2,-5.3],[-34.8,-8.0],[-37.5,-12.5],[-39.0,-17.5],[-40.8,-22.0],[-43.5,-23.0],[-47.5,-25.0],[-48.7,-28.5],[-51.5,-32.0],[-53.5,-34.2],[-57.0,-34.8],[-58.0,-38.0],[-62.0,-39.0],[-65.0,-41.0],[-64.5,-45.0],[-67.5,-46.5],[-66.0,-48.5],[-68.5,-51.0],[-68.5,-52.8],[-65.5,-55.0],[-71.0,-55.0],[-74.0,-52.0],[-75.5,-47.5],[-73.8,-43.0],[-73.5,-38.0],[-71.7,-33.0],[-71.5,-30.0],[-70.4,-23.5],[-70.2,-18.5],[-75.0,-15.5],[-77.5,-12.0],[-79.8,-7.5],[-81.2,-5.5],[-80.2,-2.0],[-80.0,0.5],[-78.8,1.8],[-77.8,4.0],[-77.3,7.0],[-79.0,8.4],[-81.5,7.6],[-83.8,8.8],[-85.9,10.8],[-87.5,13.0],[-91.0,14.0],[-94.5,16.0],[-98.0,16.5],[-102.0,18.0],[-105.5,20.5],[-105.3,22.8],[-108.5,25.5],[-111.0,28.0],[-112.5,29.5],[-114.7,31.0],[-114.8,28.0],[-112.5,25.0],[-110.0,23.0],[-109.5,23.0],[-112.0,24.8],[-115.0,28.0],[-117.0,32.5],[-120.6,34.5],[-122.5,37.5],[-124.3,40.4],[-124.0,46.0],[-124.7,48.4],[-123.0,49.0],[-127.5,50.8],[-130.5,54.0],[-134.5,57.8],[-139.5,59.5],[-146.0,60.8],[-151.5,59.2],[-154.0,58.0],[-158.5,56.5],[-163.0,54.8],[-160.5,58.5],[-165.0,60.5],[-166.0,62.5],[-162.5,63.5]];
const ASIA = [[26.2,40.5],[26.5,38.5],[27.5,36.8],[30.5,36.2],[33.5,36.2],[36.0,36.6],[35.8,34.0],[35.0,32.5],[34.9,29.5],[36.5,26.0],[38.5,23.5],[39.2,21.2],[41.0,18.0],[42.7,15.0],[43.5,12.7],[45.0,12.8],[48.5,14.0],[52.0,16.0],[55.5,17.5],[57.7,19.0],[59.8,22.3],[58.5,23.8],[56.3,24.9],[56.4,26.4],[55.0,25.2],[51.6,24.5],[51.3,26.0],[50.1,26.9],[49.5,28.0],[48.0,29.8],[49.0,30.2],[50.3,29.0],[51.5,27.9],[53.5,26.9],[56.0,27.2],[57.5,25.7],[61.5,25.2],[66.5,25.4],[67.4,24.8],[69.0,22.6],[70.5,20.8],[72.8,21.2],[72.8,19.0],[73.4,16.5],[74.8,12.8],[76.3,9.6],[77.5,8.1],[79.3,9.2],[79.8,10.8],[80.2,13.0],[80.2,15.7],[82.3,16.8],[84.8,19.3],[86.9,21.2],[88.7,21.7],[90.5,22.4],[91.8,22.3],[92.8,20.5],[94.3,17.8],[94.4,16.0],[97.6,16.3],[97.8,14.0],[98.6,11.5],[98.3,8.2],[100.3,6.4],[101.3,3.0],[103.5,1.3],[104.2,2.8],[103.4,5.0],[102.0,7.0],[100.6,9.2],[99.2,10.4],[100.0,12.6],[102.2,12.2],[104.7,10.4],[105.2,8.7],[106.6,9.9],[108.7,11.2],[109.3,13.8],[108.9,15.8],[107.2,17.2],[106.5,19.5],[108.2,21.5],[110.5,20.4],[111.0,21.5],[113.6,22.2],[116.8,23.0],[119.5,25.2],[120.9,27.5],[121.8,29.7],[121.0,32.1],[120.5,34.0],[119.2,35.1],[119.1,37.1],[122.5,37.4],[121.0,38.9],[122.3,40.4],[124.4,39.7],[125.3,37.7],[126.4,34.6],[127.5,34.7],[129.2,35.2],[129.6,37.2],[128.4,38.8],[127.5,39.8],[129.8,41.0],[130.7,42.3],[133.0,42.8],[135.5,43.7],[137.5,45.5],[140.0,48.0],[140.5,50.5],[141.2,53.0],[138.0,54.0],[140.5,57.0],[147.0,59.2],[153.0,59.2],[156.0,57.5],[155.8,53.5],[156.8,51.3],[158.5,52.5],[162.0,56.0],[163.5,58.5],[164.5,60.5],[170.0,60.0],[174.0,61.8],[179.0,62.5],[179.5,65.2],[176.0,66.0],[178.5,69.0],[170.0,69.8],[160.0,69.5],[150.0,71.0],[140.0,72.5],[130.0,71.0],[125.0,73.5],[113.0,73.8],[107.0,76.5],[100.0,76.5],[95.0,76.0],[87.0,74.5],[80.5,72.5],[73.5,68.5],[68.5,69.0],[66.0,67.5],[60.0,68.5],[60.0,62.0],[59.0,56.0],[58.0,52.0],[53.0,50.0],[51.0,47.0],[48.0,44.0],[47.5,42.0],[44.5,41.8],[41.5,41.5],[38.0,41.0],[36.0,41.7],[34.0,42.0],[31.0,41.2],[29.2,41.2]];
const JAPAN = [[129.8,33.2],[130.9,31.2],[131.6,31.4],[131.9,33.2],[133.0,33.3],[134.7,33.8],[135.8,33.4],[137.0,34.6],[138.8,34.6],[140.8,35.3],[141.0,38.3],[141.9,39.6],[141.4,41.4],[140.3,41.2],[139.9,40.0],[139.8,38.3],[137.2,36.9],[136.0,36.0],[134.8,35.6],[132.5,35.5],[131.2,34.5],[130.9,33.9]];
const EUROPE = [[-9.5,38.7],[-9.0,37.0],[-6.3,36.2],[-5.4,36.0],[-2.0,36.7],[-0.5,38.2],[0.2,39.5],[0.8,41.0],[3.2,41.9],[3.2,43.3],[6.0,43.1],[7.5,43.8],[8.8,44.3],[10.2,43.7],[12.3,41.7],[15.8,40.0],[16.1,38.0],[17.1,39.0],[16.5,39.5],[18.5,40.1],[16.2,41.9],[14.2,42.4],[13.6,43.6],[12.3,44.9],[13.7,45.6],[15.0,44.0],[17.5,42.7],[19.4,41.8],[19.5,40.2],[21.0,38.3],[22.5,36.5],[23.5,38.0],[24.0,40.0],[26.0,40.8],[28.0,41.5],[29.0,43.5],[28.7,45.0],[30.0,46.0],[33.5,44.5],[34.0,45.4],[36.5,45.3],[38.0,47.0],[40.0,43.5],[48.0,47.0],[52.0,51.0],[60.0,55.0],[60.0,69.0],[45.0,68.5],[42.0,66.0],[35.0,66.5],[33.0,69.5],[28.0,71.0],[20.0,70.0],[15.0,68.5],[11.0,64.5],[6.0,62.0],[5.0,59.0],[6.7,58.0],[10.5,59.0],[11.5,58.8],[12.5,56.0],[14.5,56.0],[16.0,56.2],[18.5,60.0],[19.0,62.0],[21.5,65.5],[25.0,65.2],[22.0,63.0],[21.4,61.0],[22.5,60.0],[28.0,60.5],[24.0,59.5],[21.5,57.5],[21.0,55.5],[19.0,54.5],[14.0,54.0],[10.5,54.2],[9.8,57.5],[8.3,56.7],[8.5,54.0],[5.0,53.4],[4.0,51.8],[3.0,51.2],[1.6,50.8],[1.5,49.8],[-1.5,49.7],[-4.5,48.4],[-1.2,46.0],[-1.8,43.4],[-8.0,43.7],[-9.3,43.0],[-8.9,41.8]];
const BRITAIN = [[-5.5,50.0],[1.4,51.2],[1.7,52.7],[0.0,53.5],[-2.0,55.5],[-2.0,57.5],[-3.5,58.6],[-5.1,58.5],[-6.0,56.5],[-5.0,55.0],[-3.0,54.6],[-3.0,53.4],[-4.5,53.3],[-5.0,51.7],[-3.5,51.2]];
const IRELAND = [[-6.0,52.0],[-6.0,54.2],[-8.0,55.2],[-10.0,54.0],[-9.8,51.7]];

/* ------------------------------------------------------------------ */
/*  RÉGIONS : villes (nom exact du document), liens, repaires, sanctuaires */
/* ------------------------------------------------------------------ */
// ville : [id, nom, kind, lon, lat, biome, options]
const REG = {
  afikala: {
    prefix: "afi", continent: "Afrique", rings: { main: AFRICA, islands: [MADAGASCAR] }, arrivee: "soleilna", gruntLink: 0,
    towns: [
      ["soleilna", "Village Soleilna", "depart", -1.5, 9.5, "savane", { nurse: 1, shop: 1, depart: 1 }],
      ["cite_djembe", "Cité Djembé", "ville", -6.5, 14.0, "savane", { gym: 1, shop: 1 }],
      ["bourgade_termitia", "Bourgade Termitia", "ville", 3.0, 13.0, "savane", { gym: 2, nurse: 1 }],
      ["ville_fluviana", "Ville Fluviana", "port", 33.0, -1.5, "lac", { gym: 3, shop: 1 }],
      ["foret_baobabia", "Forêt de Baobabia", "nature", 20.0, 0.5, "foret", { gym: 4, nurse: 1 }],
      ["plateau_masakara", "Plateau Masakara", "ville", 28.0, -18.0, "montagne", { gym: 5, shop: 1 }],
      ["village_espritva", "Village Espritva", "village", 38.0, 7.0, "foret", { gym: 6, nurse: 1 }],
      ["oasis_mirajin", "Oasis Mirajin", "oasis", 12.0, 25.0, "desert", { gym: 7, shop: 1 }],
      ["cap_esperance", "Cap Espérance", "cap", 19.0, -33.5, "cote", { gym: 8, nurse: 1 }],
      ["mont_kilimanjaro", "Mont Kilimanjaro", "ligue", 37.4, -3.1, "montagne", { ligue: 1, nurse: 1 }],
    ],
    links: [["soleilna", "cite_djembe"], ["cite_djembe", "bourgade_termitia"], ["bourgade_termitia", "oasis_mirajin"], ["bourgade_termitia", "foret_baobabia"], ["foret_baobabia", "ville_fluviana"], ["ville_fluviana", "village_espritva"], ["ville_fluviana", "mont_kilimanjaro"], ["foret_baobabia", "plateau_masakara"], ["plateau_masakara", "cap_esperance"], ["plateau_masakara", "mont_kilimanjaro"]],
    hideout: { nom: "Temple Enfoui du Saheln", attach: "oasis_mirajin", lon: 14.5, lat: 27.5 },
    sanctuary: { nom: "Sanctuaire du Soleil", attach: "mont_kilimanjaro", lon: 40.0, lat: -1.0 },
    admins: { aridus: "bourgade_termitia__foret_baobabia", sirocca: "foret_baobabia__plateau_masakara" },
    trainer: "Éclaireur",
    batiments: ["Hutte-tambour géante", "Termitière-cathédrale", "Arène flottante sur radeaux", "Plates-formes des canopées", "Cratère aux plateformes de lave", "Village des masques mouvants", "Temple de sable", "Colisée antique"],
  },
  ameritopia: {
    prefix: "ame", continent: "Amériques", rings: { main: AMERICAS, islands: [] }, arrivee: "port_maritimo", gruntLink: 1,
    towns: [
      ["port_maritimo", "Port Marítimo", "port", -74.5, 9.5, "cote", { nurse: 1, shop: 1 }],
      ["village_maizena", "Village Maïzena", "depart", -101.0, 19.3, "prairie", { gym: 1, nurse: 1, shop: 1, depart: 1 }],
      ["cite_aztekia", "Cité Aztékia", "cite", -100.0, 24.0, "ruines", { gym: 2, shop: 1 }],
      ["canyon_rouge", "Canyon Rouge", "nature", -111.5, 36.0, "canyon", { gym: 3, nurse: 1 }],
      ["jungle_amazonia", "Jungle Amazonia", "nature", -62.0, -4.0, "jungle", { gym: 4, nurse: 1 }],
      ["megapole_liberta", "Mégapole Liberta", "ville", -87.0, 42.0, "ville", { gym: 5, shop: 1, nurse: 1 }],
      ["foret_erable", "Forêt d'Érable", "nature", -74.0, 46.5, "foret", { gym: 6, shop: 1 }],
      ["montagnes_rocheuses", "Montagnes Rocheuses", "nature", -115.0, 51.0, "montagne", { gym: 7, nurse: 1 }],
      ["glaciers_nord", "Glaciers du Nord", "nature", -98.0, 66.0, "neige", { gym: 8, shop: 1 }],
      ["ligue_glaciers", "Glaciers du Grand Nord", "ligue", -112.0, 67.5, "neige", { ligue: 1, nurse: 1 }],
    ],
    links: [["port_maritimo", "village_maizena"], ["village_maizena", "cite_aztekia"], ["cite_aztekia", "canyon_rouge"], ["canyon_rouge", "montagnes_rocheuses"], ["canyon_rouge", "megapole_liberta"], ["megapole_liberta", "foret_erable"], ["montagnes_rocheuses", "foret_erable"], ["foret_erable", "glaciers_nord"], ["glaciers_nord", "ligue_glaciers"], ["port_maritimo", "jungle_amazonia"]],
    hideout: { nom: "Tour Dorée de la Conquête", attach: "megapole_liberta", lon: -84.0, lat: 44.5 },
    sanctuary: { nom: "Sanctuaire de l'Aurore", attach: "ligue_glaciers", lon: -106.0, lat: 67.0 },
    admins: { golden: "cite_aztekia__canyon_rouge", victoria: "megapole_liberta__foret_erable" },
    trainer: "Randonneur",
    batiments: ["Silo-ferme coloré", "Pyramide à degrés", "Gorge aux éboulis", "Pont de lianes", "Usine électrifiée", "Clairière de feuilles rousses", "Forge de mine géante", "Palais de glace"],
  },
  ashikawa: {
    prefix: "ash", continent: "Asie", rings: { main: ASIA, islands: [JAPAN] }, arrivee: "ile_epices", gruntLink: 0,
    towns: [
      ["village_rizikawa", "Village Rizikawa", "depart", 112.0, 27.5, "riziere", { nurse: 1, shop: 1, depart: 1 }],
      ["ile_epices", "Île aux Épices", "port", 105.5, 10.0, "cote", { gym: 1, shop: 1 }],
      ["mer_interieure", "Mer Intérieure", "port", 133.2, 34.2, "cote", { gym: 2, nurse: 1 }],
      ["palais_ryugu", "Palais Impérial Ryūgū", "cite", 121.0, 30.8, "cote", { gym: 3, shop: 1 }],
      ["volcan_kasai", "Volcan Sacré Kasai", "nature", 130.9, 32.2, "volcan", { gym: 4, nurse: 1 }],
      ["megapole_neotokya", "Mégapole Néotokya", "ville", 139.7, 35.8, "ville", { gym: 5, shop: 1, nurse: 1 }],
      ["foret_pandaia", "Forêt de Bambou Pandaia", "nature", 104.0, 30.5, "bambou", { gym: 6, nurse: 1 }],
      ["pagode_sept_cieux", "Pagode des Sept Cieux", "cite", 91.0, 29.7, "montagne", { gym: 7, shop: 1 }],
      ["steppe_vent", "Steppe du Vent Éternel", "nature", 103.0, 46.5, "steppe", { gym: 8, nurse: 1 }],
      ["mont_himalaya", "Mont Himalaya", "ligue", 86.9, 28.2, "neige", { ligue: 1, nurse: 1 }],
    ],
    links: [["village_rizikawa", "ile_epices"], ["village_rizikawa", "foret_pandaia"], ["village_rizikawa", "palais_ryugu"], ["palais_ryugu", "mer_interieure"], ["mer_interieure", "volcan_kasai"], ["mer_interieure", "megapole_neotokya"], ["foret_pandaia", "pagode_sept_cieux"], ["pagode_sept_cieux", "mont_himalaya"], ["pagode_sept_cieux", "steppe_vent"]],
    hideout: { nom: "Forteresse du Shōgun", attach: "steppe_vent", lon: 108.0, lat: 48.0 },
    sanctuary: { nom: "Sanctuaire du Dragon Céleste", attach: "mont_himalaya", lon: 84.0, lat: 31.0 },
    admins: { kunoichi: "palais_ryugu__mer_interieure", daimyo: "foret_pandaia__pagode_sept_cieux" },
    trainer: "Pèlerin",
    batiments: ["Marché de braises et d'épices", "Bassin de koï et plongeoirs", "Dojo de forgerons", "Temple de lave et d'horloges", "Rues de néon et hologrammes", "Dojo de bambous mouvants", "Jardin zen aux illusions", "Plateau de cavalerie céleste"],
  },
  euroterra: {
    prefix: "eur", continent: "Europe", rings: { main: EUROPE, islands: [BRITAIN, IRELAND] }, arrivee: "fjords_debarcadere", gruntLink: 1,
    towns: [
      ["village_provencia", "Village Provencia", "depart", 5.4, 43.9, "prairie", { gym: 1, nurse: 1, shop: 1, depart: 1 }],
      ["port_maritimo", "Port Marítimo", "port", 1.8, 41.9, "cote", { gym: 2, nurse: 1 }],
      ["villa_toscana", "Villa Toscana", "ville", 11.2, 43.4, "prairie", { gym: 3, shop: 1 }],
      ["colisee_eternel", "Colisée Éternel", "cite", 12.6, 42.2, "ruines", { gym: 4, nurse: 1 }],
      ["cite_forgeron", "Cité Industrielle Forgeron", "ville", 7.2, 51.2, "ville", { gym: 5, shop: 1 }],
      ["cathedrale_luminis", "Cathédrale Luminis", "cite", 1.8, 48.6, "ville", { gym: 6, nurse: 1 }],
      ["foret_noire", "Forêt Noire Mystica", "nature", 8.2, 48.1, "brume", { gym: 7, shop: 1 }],
      ["fjords_grand_nord", "Fjords du Grand Nord", "nature", 7.8, 61.5, "fjord", { gym: 8, nurse: 1 }],
      ["fjords_debarcadere", "Fjords du Nord", "port", 12.5, 63.5, "fjord", { nurse: 1, shop: 1 }],
      ["chateau_excalibur", "Château Royal Excalibur", "ligue", -2.6, 51.5, "prairie", { ligue: 1, nurse: 1 }],
    ],
    links: [["village_provencia", "port_maritimo"], ["village_provencia", "villa_toscana"], ["villa_toscana", "colisee_eternel"], ["village_provencia", "cathedrale_luminis"], ["cathedrale_luminis", "foret_noire"], ["foret_noire", "cite_forgeron"], ["cite_forgeron", "fjords_grand_nord"], ["fjords_grand_nord", "fjords_debarcadere"], ["cathedrale_luminis", "chateau_excalibur"], ["fjords_debarcadere", "foret_noire"]],
    hideout: { nom: "Citadelle de la Couronne", attach: "cite_forgeron", lon: 9.0, lat: 52.5 },
    sanctuary: { nom: "Sanctuaire des Légendes", attach: "chateau_excalibur", lon: -4.0, lat: 52.5 },
    admins: { baron: "village_provencia__cathedrale_luminis", comtesse: "cathedrale_luminis__foret_noire", inquisiteur: "foret_noire__cite_forgeron" },
    trainer: "Écuyer",
    batiments: ["Oliveraie fortifiée", "Pont de drakkar amarré", "Atelier de peintres", "Colisée de chevaliers", "Usine d'horloges géantes", "Nef de vitraux", "Sentier de brume et de contes", "Drakkar gelé et runes"],
  },
};

/* ------------------------------------------------------------------ */
/*  Projection, biomes, tables de rencontres                            */
/* ------------------------------------------------------------------ */
const BIOME_TYPES = {
  savane: ["savane", "normal", "sol", "plante", "solaire"], desert: ["sable", "sol", "roche", "feu", "insecte"], foret: ["plante", "bois", "insecte", "brume"],
  jungle: ["jungle", "plante", "poison", "insecte"], lac: ["eau", "plante", "electrik"], montagne: ["roche", "sol", "combat", "vol"], neige: ["glace", "boreal", "normal"],
  canyon: ["roche", "sol", "feu"], prairie: ["normal", "plante", "electrik", "vol"], riziere: ["eau", "plante", "bois"], bambou: ["bois", "plante", "combat"],
  volcan: ["feu", "roche", "sol"], steppe: ["vent", "normal", "vol", "combat"], cote: ["eau", "marin", "vol"], ville: ["normal", "electrik", "industrie", "acier"],
  brume: ["brume", "tenebres", "spectre", "fee"], fjord: ["marin", "glace", "rune", "eau"], ruines: ["totem", "roche", "ancetre", "psy"],
};
const hashStr = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const gymLevel = (region, n) => {
  const g = gyms.find((x) => x.region === region && x.numero === Math.max(1, Math.min(8, n)));
  return Math.max(...g.equipe.map((e) => e.niveau));
};
const round = (v) => Math.round(v * 10000) / 10000;

function makeProjector(rings) {
  const all = rings.flat();
  const lat0 = (Math.max(...all.map((p) => p[1])) + Math.min(...all.map((p) => p[1]))) / 2;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const px = (p) => p[0] * k;
  const minX = Math.min(...all.map(px));
  const maxX = Math.max(...all.map(px));
  const minY = -Math.max(...all.map((p) => p[1]));
  const maxY = -Math.min(...all.map((p) => p[1]));
  const size = Math.max(maxX - minX, maxY - minY);
  const proj = (lon, lat) => ({ x: round((lon * k - minX) / size), z: round((-lat - minY) / size) });
  return { proj, bounds: { w: round((maxX - minX) / size), h: round((maxY - minY) / size) } };
}

function pickTable(region, biome, lo, hi, seedStr) {
  const types = BIOME_TYPES[biome] ?? BIOME_TYPES.prairie;
  const h = hashStr(seedStr);
  const pool = species.filter((s) => !s.legendaire && s.region === region && s.types.some((t) => types.includes(t)));
  const wide = pool.length >= 4 ? pool : species.filter((s) => !s.legendaire && s.types.some((t) => types.includes(t)));
  const sorted = wide.slice().sort((a, b) => a.stade - b.stade || a.id.localeCompare(b.id));
  const wantStage = lo >= 70 ? 3 : lo >= 30 ? 2 : 1;
  const preferred = sorted.filter((s) => s.stade <= wantStage);
  const src = preferred.length >= 4 ? preferred : sorted;
  const out = [];
  for (let i = 0; i < src.length && out.length < 5; i++) {
    const s = src[(h + i) % src.length];
    if (!out.some((o) => o[0] === s.id)) out.push([s.id, 5 - out.length, Math.max(1, lo - 6 + out.length * 2)]);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Génération                                                          */
/* ------------------------------------------------------------------ */
const summary = [];
for (const [region, R] of Object.entries(REG)) {
  const { proj, bounds } = makeProjector([R.rings.main, ...R.rings.islands]);
  const reg = worldJson.regions[region];
  const gymByN = Object.fromEntries(gyms.filter((g) => g.region === region).map((g) => [g.numero, g]));

  const towns = R.towns.map(([id, nom, kind, lon, lat, biome, o]) => ({
    id: `${R.prefix}_${id}`, nom, kind, pos: proj(lon, lat), biome,
    ...(o.gym ? { gymId: gymByN[o.gym].id } : {}), ...(o.nurse ? { nurse: true } : {}), ...(o.shop ? { shop: true } : {}),
    ...(o.depart ? { depart: true } : {}), ...(o.ligue ? { ligue: true } : {}),
  }));
  const byShort = Object.fromEntries(R.towns.map((t, i) => [t[0], towns[i]]));
  const gymNo = (t) => (t.gymId ? Number(t.gymId.split("_").pop()) : t.ligue ? 9 : 0);

  const routes = R.links.map(([a, b], i) => {
    const ta = byShort[a];
    const tb = byShort[b];
    const n = Math.max(gymNo(ta), gymNo(tb), 1);
    const lo = Math.min(97, Math.max(2, gymLevel(region, Math.min(n, 8)) - (n > 8 ? 2 : 10)));
    const hi = Math.min(100, Math.max(lo + 2, gymLevel(region, Math.min(n, 8)) - (n > 8 ? -2 : 4)));
    const biome = hashStr(`${a}${b}`) % 2 === 0 ? ta.biome : tb.biome;
    const key = `${a}__${b}`;
    const admin = Object.entries(R.admins).find(([, k]) => k === key)?.[0];
    return {
      id: `${R.prefix}_r_${key}`, nom: `Route ${i + 1}`, de: ta.id, vers: tb.id, biome,
      niveau: [lo, hi], rencontres: pickTable(region, biome, lo, hi, key),
      dresseurs: 1 + (i % 3), ...(admin ? { admin } : {}), ...(i === R.gruntLink ? { grunt: true } : {}),
    };
  });

  const depart = towns.find((t) => t.depart);
  const arenas = towns.filter((t) => t.gymId).map((t) => {
    const g = gyms.find((x) => x.id === t.gymId);
    return { gymId: g.id, town: t.id, pos: t.pos, batiment: R.batiments[g.numero - 1], sallePuzzle: g.salle, chef: g.champion };
  });
  const centers = towns.filter((t) => t.nurse).map((t) => ({ townId: t.id, infirmier: reg.infirmiere.nom, assistant: reg.infirmiere.assistant }));
  const hideout = { team: reg.team.nom, loc: `${R.prefix}_repaire`, nom: R.hideout.nom, boss: reg.team.chef, attach: `${R.prefix}_${R.hideout.attach}`, pos: proj(R.hideout.lon, R.hideout.lat), admins: reg.team.admins };
  const sanctuary = { loc: `${R.prefix}_sanctuaire`, nom: R.sanctuary.nom, attach: `${R.prefix}_${R.sanctuary.attach}`, pos: proj(R.sanctuary.lon, R.sanctuary.lat) };
  const meta = {
    region, continent: R.continent, depart: depart.id, arrivee: `${R.prefix}_${R.arrivee}`, trainer: R.trainer, bounds,
    silhouette: R.rings.main.map(([lon, lat]) => { const p = proj(lon, lat); return [p.x, p.z]; }),
    islands: R.rings.islands.map((ring) => ring.map(([lon, lat]) => { const p = proj(lon, lat); return [p.x, p.z]; })),
  };
  fs.writeFileSync(path.join(OUT, `${region}.json`), JSON.stringify({ meta, towns, arenas, centers, routes, hideouts: [hideout], sanctuary }, null, 1) + "\n");
  summary.push(`${region}: ${towns.length} lieux, ${arenas.length} arènes, ${centers.length} centres, ${routes.length} routes, ${meta.silhouette.length} pts`);
}
console.log("Monde OK — " + summary.join(" | "));
