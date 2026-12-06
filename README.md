# SENTINEL-01 — Oudtshoorn site dashboard

The same dashboard as the study-wide one, locked to **Oudtshoorn**.

## What "locked" means

`SITE_FILTER=Oudtshoorn` is read by the Netlify function. It filters participants to that
site **server-side**, before anything is sent to the browser. The page is not merely
showing one site out of six — the other five never leave the function. Opening developer
tools on this deployment reveals Oudtshoorn participants and nothing else.

The site bar shows a single Oudtshoorn tab. The By-site comparison table, the
cumulative-recruitment chart and the data-governance panel are all omitted — the first
two are cross-site views, and the governance facts are recorded in this README instead of
on the page. The
remaining figures — targets, RAG, pace, follow-up windows, safety events, eCRF
completeness, the tracker — are computed from Oudtshoorn's participants alone.

The data-handling position is unchanged and still holds for this deployment: the REDCap
token carries **API Export rights only** and the code contains no import, update or
delete call; 155 of the project's 2,461 fields are requested as an explicit allow-list,
none of them flagged as an identifier in the data dictionary; and the token is held in the
Netlify environment and never reaches the browser.

Oudtshoorn's target is **40 sentinels by 30 March 2027**, and the arm band at the top of
the page tracks progress against it.

## Deploy

1. Put this folder in its own **private** GitHub repository
2. Netlify → **Add new site** → **Import an existing project** → pick that repository
3. Change nothing on the build settings screen → **Deploy**
4. **Site configuration → Environment variables**, add:

```
REDCAP_API_URL     https://redcap.uct.ac.za/api/
REDCAP_API_TOKEN   <your project token>
SITE_FILTER        Oudtshoorn
```

5. **Deploys → Trigger deploy → Clear cache and deploy site**
6. **Site configuration → General → Change site name** → e.g. `sentinel-oudtshoorn`
7. Set access protection before sharing the link

`SITE_FILTER` must match the site name exactly as the dashboard resolves it —
`Oudtshoorn`, with that capitalisation. A value that matches nothing yields an empty
dashboard rather than an error, so check the figures after the first deploy.

## A note on keeping this in step

This folder is a **copy** of the study-wide dashboard with one environment variable added.
Every fix made to the main dashboard has to be copied here too, and the two will drift.

The lower-maintenance arrangement is a **single repository with one Netlify site per
study site**, each with its own `SITE_FILTER`. The code is identical in all of them;
only the environment variable differs. If you expect to run dashboards for several sites,
that route is worth taking before the copies multiply.

## Everything else

Metric definitions, the REDCap field list, governance and troubleshooting are unchanged —
see the study-wide dashboard's README, which this folder's code matches.
