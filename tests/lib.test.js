import { test } from "node:test";
import assert from "node:assert/strict";
import { ENVIRONMENTS } from "../assets/config.js";
import {
  ColorRegistry,
  aidYear,
  aidsByYear,
  apiErrorMessage,
  buildQuery,
  byCommune,
  communesOf,
  curlCommand,
  departementOfCommune,
  dominantCategory,
  environmentForKey,
  formatEurShort,
  grantedAmount,
  highlightJson,
  maskKey,
  opennessStats,
  placeLabel,
  projectYear,
  sumBy,
  themesOf,
  titleCase,
  validateParams,
} from "../assets/lib.js";

const spaces = (s) => s.replace(/\s/g, " ");

test("the key prefix selects the environment", () => {
  assert.equal(environmentForKey("ck_prod_exemple", ENVIRONMENTS).id, "production");
  assert.equal(environmentForKey("  ck_stg_exemple ", ENVIRONMENTS).id, "recette");
  assert.equal(environmentForKey("autre", ENVIRONMENTS), null);
  assert.equal(environmentForKey(undefined, ENVIRONMENTS), null);
});

test("a masked key shows its prefix and, when long enough, its last 4 characters", () => {
  const fakeKey = ["ck_stg_", "0123456789abcdef"].join(""); // joined at runtime: the secret scan stays strict
  assert.equal(maskKey(fakeKey), "ck_stg_••••cdef");
  assert.equal(maskKey("ck_stg_court"), "ck_stg_••••");
  assert.equal(maskKey("sansprefixe"), "••••");
});

test("the query keeps the documented order, drops empty values and encodes", () => {
  assert.equal(buildQuery({}), "");
  assert.equal(
    buildQuery({ limit: "200", provenance: "fonds-vert", departement: "2A", annee: " " }),
    "?departement=2A&provenance=fonds-vert&limit=200",
  );
  assert.equal(buildQuery({ financeur: "État (DGCL)" }, { cursor: "abc" }), "?financeur=%C3%89tat%20(DGCL)&cursor=abc");
});

test("parameters the API would refuse are reported before the call", () => {
  assert.deepEqual(validateParams({ departement: "44" }), []);
  assert.equal(validateParams({ departement: "44", region: "52" }).length, 1);
  assert.equal(validateParams({ porteurSiren: "12345" }).length, 1);
  assert.equal(validateParams({ annee: "24" }).length, 1);
});

test("the curl command never contains the key", () => {
  const cmd = curlCommand("https://api.example", { porteurSiren: "123456789" });
  assert.match(cmd, /\$CLE_API/);
  assert.match(cmd, /porteurSiren=123456789/);
  assert.doesNotMatch(cmd, /ck_/);
});

test("API errors get a readable message", () => {
  assert.match(apiErrorMessage(401), /Clé refusée/);
  assert.match(apiErrorMessage(429), /50 requêtes/);
  assert.equal(apiErrorMessage(400, "annee invalide"), "Erreur 400 : annee invalide");
});

test("amounts are shortened in French", () => {
  assert.equal(spaces(formatEurShort(74_500_000)), "74,5 M€");
  assert.equal(spaces(formatEurShort(2_300_000_000)), "2,3 Md€");
  assert.equal(spaces(formatEurShort(12_400)), "12 k€");
  assert.equal(formatEurShort(null), "—");
});

test("names written in capitals get a title case, others are left as is", () => {
  assert.equal(titleCase("COMMUNE DE SAINT-JEAN-DE-LUZ"), "Commune de Saint-Jean-De-Luz");
  assert.equal(titleCase("LE VAL D'OR"), "Le Val D'Or");
  assert.equal(titleCase("Déjà Écrit"), "Déjà Écrit");
  assert.equal(titleCase(""), "");
});

const projet = {
  implantation: ["COM-44109", "COM-97411", "DEP-44"],
  dateDebutPrevue: "2021-03-01",
  financements: [
    { statut: "Obtenu", montantAttribue: 1000, dateDecision: "2023-05-02" },
    { statut: "Refusé", montantAttribue: 5000, anneeProgrammation: 2024 },
    { statut: "Obtenu", montantAttribue: 500, anneeProgrammation: 223 },
  ],
  labels: [
    { nomenclature: "Thématique v3", code: "Eau", confiance: 0.9 },
    { nomenclature: "Thématique v3", code: "Eau", confiance: 0.85 },
    { nomenclature: "Thématique v3", code: "Mobilité", confiance: 0.5 },
    { nomenclature: "Levier SGPE", code: "Sobriété", confiance: 0.99 },
  ],
  provenances: [{ provenance: "source-a" }],
  ouverture: "ouvert",
};

test("years come from the decision, else the programming year, and implausible years are ignored", () => {
  assert.equal(aidYear(projet.financements[0]), 2023);
  assert.equal(aidYear(projet.financements[1]), 2024);
  assert.equal(aidYear(projet.financements[2]), null);
  assert.equal(projectYear(projet), 2024);
  assert.equal(projectYear({ dateDebutPrevue: "2021-03-01" }), 2021);
  assert.equal(projectYear({}), null);
});

test("the granted amount excludes refused aids", () => {
  assert.equal(grantedAmount(projet), 1500);
  assert.equal(grantedAmount({}), 0);
});

test("communes and departments are read from the implantation", () => {
  assert.deepEqual(communesOf(projet), ["44109", "97411"]);
  assert.equal(departementOfCommune("44109"), "44");
  assert.equal(departementOfCommune("97411"), "974");
  assert.equal(departementOfCommune("2A004"), "2A");
  const names = { 44109: "Nantes" };
  assert.equal(placeLabel(projet, (c) => names[c]), "Nantes, 97411, Département 44");
  assert.equal(placeLabel({ implantation: [] }), "Lieu non renseigné");
  assert.equal(placeLabel({ implantation: ["COM-1", "COM-2", "COM-3", "COM-4", "COM-5"] }), "1, 2, 3 et 2 autres");
});

test("themes keep thematic labels above the threshold, once each", () => {
  assert.deepEqual(
    themesOf(projet).map((l) => l.code),
    ["Eau"],
  );
});

test("aggregates", () => {
  const a = { ...projet, provenances: [{ provenance: "a" }], ouverture: "interne" };
  const b = { ...projet, provenances: [{ provenance: "b" }], implantation: ["COM-44109"], ouverture: "public_sans_licence" };
  const c = { provenances: [{ provenance: "a" }], implantation: [], ouverture: "bloque" };
  assert.deepEqual(
    sumBy([a, b, c], (p) => p.provenances[0].provenance),
    [
      { key: "a", value: 2 },
      { key: "b", value: 1 },
    ],
  );
  assert.deepEqual(aidsByYear([a], "count"), [
    { year: 2023, value: 1 },
    { year: 2024, value: 1 },
  ]);
  assert.deepEqual(aidsByYear([a], "amount"), [
    { year: 2023, value: 1000 },
    { year: 2024, value: 0 },
  ]);
  const o = opennessStats([projet, a, b, c]);
  assert.equal(o.total, 4);
  assert.equal(o.autre, 1);
  assert.equal(o.publicShare, 0.5);

  const { communes, withoutCommune } = byCommune([a, b, c]);
  assert.equal(withoutCommune, 1);
  const nantes = communes.get("44109");
  assert.equal(nantes.count, 2);
  assert.equal(nantes.amount, 750 + 1500);
  assert.equal(dominantCategory(nantes.categories), "a");
});

test("a category keeps its colour slot; slots run out to -1", () => {
  const r = new ColorRegistry(2);
  r.assignAll(["x", "y", "z"]);
  assert.equal(r.slotOf("y"), 1);
  assert.equal(r.slotOf("z"), -1);
  assert.equal(r.slotOf("x"), 0);
  r.reset();
  assert.equal(r.slotOf("z"), 0);
});

test("the JSON view escapes every value", () => {
  const html = highlightJson(JSON.stringify({ nom: '<img src=x onerror="alert(1)">', n: 3, ok: true, vide: null }));
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img src=x onerror=\\&quot;alert\(1\)\\&quot;&gt;/);
  assert.match(html, /<span class="j-k">&quot;nom&quot;<\/span>:/);
  assert.match(html, /<span class="j-n">3<\/span>/);
  assert.match(html, /<span class="j-b">true<\/span>/);
  assert.match(html, /<span class="j-null">null<\/span>/);
});
