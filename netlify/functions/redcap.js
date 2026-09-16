/**
 * Server-side REDCap proxy.
 *
 * The API token never leaves this function — the browser only ever sees
 * aggregated counts and a de-identified participant table.
 *
 * Environment variables (set in Netlify → Site configuration → Environment variables):
 *   REDCAP_API_URL    e.g. https://redcap.uct.ac.za/api/
 *   REDCAP_API_TOKEN  the project token for the SENTINEL-01 project
 *   DASHBOARD_KEY     optional shared secret; when set, requests must send
 *                     ?key=... or an x-dashboard-key header
 *   CACHE_SECONDS     optional, default 300
 *   DASHBOARD_SITE    optional; overrides SITE_SCOPE in study-config.js
 *                     (default: Oudtshoorn)
 */

const metrics = require('./metrics');
const C = require('./study-config');

let cache = { at: 0, payload: null };

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  };
}

async function fetchRecords(url, token) {
  const params = new URLSearchParams();
  params.set('token', token);
  params.set('content', 'record');
  params.set('format', 'json');
  params.set('type', 'flat');
  params.set('rawOrLabel', 'raw');
  params.set('rawOrLabelHeaders', 'raw');
  params.set('exportCheckboxLabel', 'false');
  params.set('exportSurveyFields', 'false');
  params.set('exportDataAccessGroups', 'true');
  params.set('returnFormat', 'json');
  C.REDCAP_FIELDS.forEach((f, i) => params.set(`fields[${i}]`, f));

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`REDCap returned ${res.status}: ${text.slice(0, 300)}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    throw new Error(`REDCap returned a non-JSON response: ${text.slice(0, 300)}`);
  }
  if (data && data.error) {
    throw new Error(`REDCap error: ${data.error}`);
  }
  if (!Array.isArray(data)) {
    throw new Error('REDCap returned an unexpected payload shape.');
  }
  return data;
}

exports.handler = async (event) => {
  const url = process.env.REDCAP_API_URL;
  const token = process.env.REDCAP_API_TOKEN;
  const guard = process.env.DASHBOARD_KEY;
  const ttl = (Number(process.env.CACHE_SECONDS) || 300) * 1000;

  if (guard) {
    const supplied =
      (event.queryStringParameters && event.queryStringParameters.key) ||
      (event.headers && (event.headers['x-dashboard-key'] || event.headers['X-Dashboard-Key']));
    if (supplied !== guard) {
      return json(401, { error: 'Not authorised. Add the dashboard key to view this data.' });
    }
  }

  if (!url || !token) {
    return json(500, {
      error:
        'REDCap connection is not configured. Set REDCAP_API_URL and REDCAP_API_TOKEN in the Netlify environment variables.',
    });
  }

  // Fail fast on a misspelt DASHBOARD_SITE, before calling REDCap.
  try {
    metrics.resolveScope(process.env.DASHBOARD_SITE || undefined);
  } catch (err) {
    return json(500, { error: err.message });
  }

  const force = event.queryStringParameters && event.queryStringParameters.refresh === '1';
  const now = Date.now();
  if (!force && cache.payload && now - cache.at < ttl) {
    return json(200, { ...cache.payload, cached: true, cacheAgeSeconds: Math.round((now - cache.at) / 1000) });
  }

  try {
    const rows = await fetchRecords(url, token);
    const payload = metrics.build(rows, new Date(), process.env.DASHBOARD_SITE || undefined);
    payload.recordRows = rows.length;
    cache = { at: now, payload };
    return json(200, { ...payload, cached: false, cacheAgeSeconds: 0 });
  } catch (err) {
    // Serve stale data rather than an empty screen if REDCap is briefly unreachable.
    if (cache.payload) {
      return json(200, {
        ...cache.payload,
        cached: true,
        stale: true,
        cacheAgeSeconds: Math.round((now - cache.at) / 1000),
        warning: err.message,
      });
    }
    return json(502, { error: err.message });
  }
};
