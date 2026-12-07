// Live sync: connection tests and task creation for Jira, Notion, Asana.
// The real fetch is always attempted when a token is present. When the
// browser blocks the call (Jira Cloud and Notion send no CORS headers),
// the failure is reported in plain words with the exact payload and a
// runnable cURL - never a fake success.
//
// fetchFn is injectable so tests can run without a network.

import { buildPayload, buildCurl } from './payloads.js';

export const DESTINATIONS = {
  jira: {
    name: 'Jira',
    note: 'Jira Cloud does not accept direct browser calls. The browser blocks them (no CORS headers). The payload below is exact: run the copied cURL, or use OAuth 3LO through api.atlassian.com.',
    testUrl: (s) => `${(s.jira.site || '').replace(/\/+$/, '')}/rest/api/3/myself`,
    testHeaders: (s) => ({ Authorization: `Basic ${btoa(`${s.jira.email || ''}:${s.jira.token || ''}`)}` }),
    hasToken: (s) => Boolean(s.jira.token && s.jira.site && s.jira.email),
    resultLink: (s, data) => `${(s.jira.site || '').replace(/\/+$/, '')}/browse/${data.key}`,
  },
  notion: {
    name: 'Notion',
    note: 'Notion sends no CORS headers, so a browser cannot call its API directly. The payload below is exact: run the copied cURL, or send it through a small server of your own.',
    testUrl: () => 'https://api.notion.com/v1/users/me',
    testHeaders: (s) => ({
      Authorization: `Bearer ${s.notion.token || ''}`,
      'Notion-Version': '2022-06-28',
    }),
    hasToken: (s) => Boolean(s.notion.token && s.notion.databaseId),
    resultLink: (_s, data) => data.url || null,
  },
  asana: {
    name: 'Asana',
    note: 'Asana answers browser calls with a personal access token, so this one can create the task right from this page.',
    testUrl: () => 'https://app.asana.com/api/1.0/users/me',
    testHeaders: (s) => ({ Authorization: `Bearer ${s.asana.token || ''}` }),
    hasToken: (s) => Boolean(s.asana.token),
    resultLink: (_s, data) => (data.data && data.data.permalink_url) || null,
  },
};

function timeoutSignal(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

function jiraSiteValid(settings) {
  return /^(https?):\/\//i.test((settings.jira.site || '').trim());
}

// The Jira readiness check: a token on file is not enough. A create
// with no project key, or a site address with no scheme, fails at the
// provider (or never leaves the page) instead of telling the user
// what is missing. Returns a plain message, or null when Jira is
// ready to be called.
function jiraReadiness(settings) {
  if (!settings.jira.projectKey || !settings.jira.projectKey.trim()) {
    return 'Add the Jira project key in Settings first.';
  }
  if (!jiraSiteValid(settings)) {
    return 'Add the full Jira site address, starting with https://, in Settings.';
  }
  return null;
}

export async function testConnection(dest, settings, fetchFn = fetch) {
  const def = DESTINATIONS[dest];
  if (!def) return { ok: false, detail: `Unknown destination: ${dest}` };
  if (!def.hasToken(settings)) {
    return { ok: false, detail: `Add your ${def.name} details in Settings first.` };
  }
  if (dest === 'jira') {
    const missing = jiraReadiness(settings);
    if (missing) return { ok: false, detail: missing };
  }
  const { signal, done } = timeoutSignal(10000);
  try {
    const res = await fetchFn(def.testUrl(settings), { headers: def.testHeaders(settings), signal });
    done();
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const who = data.displayName || data.name || data.data?.name || data.email || 'connected';
      return { ok: true, detail: `Connected as ${who}.` };
    }
    return { ok: false, status: res.status, detail: `${def.name} answered ${res.status}. Check the token and the site address.` };
  } catch (err) {
    done();
    if (err && err.name === 'AbortError') return { ok: false, detail: 'Timed out after 10 seconds. Check the site address.' };
    return networkFailure(dest, err, {
      ok: false, blocked: true,
      detail: `The browser blocked the call (${def.name} sends no CORS headers for this kind of request). ${def.note}`,
    });
  }
}

// The provider's own words for a failed create, in the shape each
// provider actually uses: Asana sends errors[0].message, Jira sends
// errorMessages[], others send error.message or message.
function providerMessage(data, status) {
  if (Array.isArray(data.errors) && data.errors[0] && typeof data.errors[0].message === 'string') {
    return data.errors[0].message;
  }
  if (Array.isArray(data.errorMessages) && typeof data.errorMessages[0] === 'string') {
    return data.errorMessages[0];
  }
  if (data.error && typeof data.error.message === 'string') return data.error.message;
  if (typeof data.message === 'string') return data.message;
  return `The provider answered ${status}.`;
}

// A fetch that throws means the request never got an answer. For Jira
// and Notion that is almost always the browser blocking the call -
// neither sends CORS headers for direct browser requests - so the
// caller's `fallback` (the CORS-shaped result) stands. Asana's API does
// answer browser calls, so a throw there is a network problem (offline,
// DNS, the request never reaching Asana), not a CORS block - calling it
// one would send the user chasing the wrong fix. Asana gets a plain
// network-error result carrying the real error instead.
function networkFailure(dest, err, fallback) {
  if (dest === 'asana') {
    return { ok: false, detail: `Could not reach Asana (${err?.message || 'network error'}). Check the connection and the token, then try again.` };
  }
  return fallback;
}

// Create one task. Returns one of:
//   { demo: true, request, curl }                 - no token: nothing sent
//   { ok: true, id, url, request }                - the provider created it
//   { ok: false, status?, detail, request, curl } - it failed, with the
//     exact request so the user can run it another way.
export async function createTask(dest, action, meeting, settings, fetchFn = fetch) {
  const request = buildPayload(dest, action, meeting, settings);
  const curl = buildCurl(request);
  if (!DESTINATIONS[dest].hasToken(settings) || settings.demoMode) {
    return { demo: true, request, curl };
  }
  if (dest === 'jira') {
    const missing = jiraReadiness(settings);
    if (missing) return { ok: false, detail: missing, request, curl };
  }
  const { signal, done } = timeoutSignal(15000);
  try {
    const res = await fetchFn(request.url, {
      method: request.method,
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal,
    });
    done();
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, status: res.status, detail: providerMessage(data, res.status), request, curl };
    }
    const id = dest === 'jira' ? data.key : dest === 'notion' ? data.id : data.data?.gid;
    const url = DESTINATIONS[dest].resultLink(settings, data);
    return { ok: true, id: id || null, url, request };
  } catch (err) {
    done();
    if (err && err.name === 'AbortError') {
      return { ok: false, detail: 'Timed out after 15 seconds. Nothing was confirmed created. Check the destination before retrying.', request, curl };
    }
    return {
      ...networkFailure(dest, err, {
        ok: false, blocked: true,
        detail: `The browser blocked the call. ${DESTINATIONS[dest].name} sends no CORS headers for direct browser requests. Nothing was created. Run the cURL below, or send it through a small server of your own.`,
      }),
      request,
      curl,
    };
  }
}
