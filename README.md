# API Projets Collectivités: Consultation sandbox (bac à sable)

A static page to explore the **Consultation v2** of the API Projets Collectivités (`GET /consultation/v2/projets`, `/projets/{id}`, `/publication`) with **your own API key** (bring your own key). It shows what a key can read: a map of implantation communes, project cards, aggregates, the raw JSON, and the `curl` command to replay the request.

The page holds **no data and no key**. A visitor without a key sees an explanation and an empty form. The Consultation is not an open dataset: access is granted to partner services, key by key, by the API team.

The UI is in French (its users are French public services); the code and this README are in English.

## How it works

- The visitor pastes a key. Its prefix selects the environment (`ck_prod_` for production, `ck_stg_` for staging, see `assets/config.js`).
- The page checks the key with `GET /consultation/v2/publication`, then builds requests from the form. Each request is shown as it is sent, and can be copied as a `curl` command where `$CLE_API` stands for the key.
- What a key sees is decided by the API, never by the page: line openness (`ouverture`), the Instruction block for State services, anonymised natural persons.

## What leaves the browser

| Destination | What is sent | Why |
|---|---|---|
| The API environment of the key | the key (`Authorization: Bearer`), the query parameters | the data |
| `geo.api.gouv.fr` | department codes | list of departments and regions, commune names and centres for the map |
| `recherche-entreprises.api.gouv.fr` | the SIREN of the holders displayed, the text typed in the collectivity search | holder names, collectivity search |
| `data.geopf.fr` (IGN Géoplateforme) | map tile coordinates | base map |

The key is kept in memory only. If the visitor ticks « Garder la clé dans cet onglet », it is stored in the tab's `sessionStorage`: cleared when the tab closes, but a browser that restores its session may restore it too. « Oublier la clé » removes it, along with everything read with it (results, open project, publication counts, codes proposed in the form). The key field is a password field: a password manager may offer to save it, which is the visitor's choice. The page never writes the key into the URL, the `curl` command or `localStorage`; `localStorage` only caches public geography (communes by department).

Protections: a Content Security Policy (`index.html`) allows scripts and styles from the page's own origin only and network calls to the four destinations above; every value from the network is inserted as text, never as HTML (the JSON view escapes every character first, see `tests/lib.test.js`); `Referrer-Policy: no-referrer`; `noindex`.

## Run locally

No build, no dependency. ES modules need an HTTP server (they do not load from `file://`):

```sh
npm start            # python3 -m http.server 8080 --bind 127.0.0.1
# then open http://127.0.0.1:8080
```

## Tests

```sh
npm test             # node --test (Node 22 or later)
```

`tests/lib.test.js` covers the pure helpers (query building, key prefix, amounts, years, aggregates, JSON escaping). `tests/no-secrets.test.js` fails if a file outside `vendor/` holds something that looks like an API key or a project UUID: this repository is public.

## Deploy

Planned address: `https://api.collectivites.beta.gouv.fr/consultation/bac-a-sable/`, served by the API itself from a tagged release of this repository. The trailing slash matters: every path in the page is relative.

The page is a set of static files (`index.html`, `assets/`, `vendor/`): any static host works, with three conditions.

1. **A `.gouv.fr` domain.** The page uses the Système de design de l'État (DSFR), whose terms of use restrict it to State services on a `.gouv.fr` domain. Serving it under `api.collectivites.beta.gouv.fr` (for example at `/consultation/bac-a-sable/`) fits; a `github.io` address does not.
2. **The CSP.** `connect-src` in `index.html` lists the API origins; if a new environment is added to `assets/config.js`, add its origin there.
3. **Serve the files as they are.** No analytics injection, no single-page fallback (a missing asset must be a 404, not `index.html`), and either no CSP header or one no stricter than the meta tag: a header and a meta CSP both apply, so a header limited to `'self'` would block the public services. `frame-ancestors 'none'` can only come from a header, and is welcome.

The API answers with `Access-Control-Allow-Origin: *`, so the page can live on another origin than the API.

## Configuration

`assets/config.js`: environments (label, base URL, key prefix), path of the API documentation, public services, cap of « Tout charger » (5,000 projects; the API allows 50 requests per minute and per IP address).

## Third-party code and services

- [DSFR](https://github.com/GouvernementFR/dsfr) 1.15.4, `vendor/dsfr/` (CSS, fonts, the icons the CSS uses): Licence Ouverte 2.0, with [terms of use](https://www.systeme-de-design.gouv.fr/utilisation-et-organisation/perimetre-d-application) restricting it to State services.
- [Leaflet](https://leafletjs.com) 1.9.4, `vendor/leaflet/`: BSD-2-Clause.
- Base map: Plan IGN v2, [Géoplateforme](https://geoservices.ign.fr). Communes: [API Découpage administratif](https://geo.api.gouv.fr). Holder names: [API Recherche d'entreprises](https://recherche-entreprises.api.gouv.fr).

## Licence

Apache 2.0, see `LICENSE`. Files under `vendor/` keep their own licences.
