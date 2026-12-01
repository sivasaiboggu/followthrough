// Exact request payloads for Jira, Notion and Asana.
// These are pure builders: given an action item and the user's settings
// they return the method, URL, headers and JSON body the provider's
// docs ask for. The same objects are what sync.js sends, what demo mode
// shows, and what "copy as cURL" copies — one source of truth, so the
// preview never drifts from the real call.
//
// Honest limits, verified against the providers' own behaviour:
// - Jira Cloud and Notion send no CORS headers, so a browser cannot call
//   them directly (the call is blocked before it leaves the page). The
//   payload is still exact; run the copied cURL, or put a small proxy
//   in front. Jira works from a browser only with OAuth 3LO through
//   api.atlassian.com.
// - Asana's data API does answer browser fetch calls with a personal
//   access token.

export function jiraIssueUrl(site) {
  return `${site.replace(/\/+$/, '')}/rest/api/3/issue`;
}

export function buildJiraPayload(action, meeting, settings) {
  const j = settings.jira || {};
  const description = [
    { type: 'paragraph', content: [{ type: 'text', text: action.task }] },
    {
      type: 'paragraph',
      content: [{
        type: 'text',
        text: `From meeting: ${meeting.title} (${meeting.date}). Said in the meeting: "${action.source}"`,
      }],
    },
  ];
  const fields = {
    project: { key: j.projectKey },
    summary: action.task.slice(0, 255),
    description: { type: 'doc', version: 1, content: description },
    issuetype: { name: 'Task' },
    labels: ['followthrough'],
  };
  if (action.due) fields.duedate = action.due;
  const accountId = action.owner && j.assigneeMap ? j.assigneeMap[action.owner] : null;
  if (accountId) fields.assignee = { accountId };
  return {
    method: 'POST',
    url: jiraIssueUrl(j.site || ''),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Basic ${btoa(`${j.email || ''}:${j.token || ''}`)}`,
    },
    body: { fields },
  };
}

export function buildNotionPayload(action, meeting, settings) {
  const n = settings.notion || {};
  const titleProp = n.titleProp || 'Name';
  const statusProp = n.statusProp || 'Status';
  const dateProp = n.dateProp || 'Due date';
  const ownerProp = n.ownerProp || 'Owner';
  const sourceProp = n.sourceProp || 'Source';
  const properties = {
    [titleProp]: { title: [{ text: { content: action.task } }] },
    // The status option is a setting, not a guess: Notion rejects the
    // create when the database has no option with exactly this name,
    // so the user sets the value their database actually uses.
    [statusProp]: { select: { name: n.statusValue || 'Not started' } },
    [ownerProp]: { rich_text: [{ text: { content: action.owner || 'Unassigned' } }] },
    [sourceProp]: { rich_text: [{ text: { content: `${meeting.title}, ${meeting.date}` } }] },
  };
  if (action.due) properties[dateProp] = { date: { start: action.due } };
  return {
    method: 'POST',
    url: 'https://api.notion.com/v1/pages',
    headers: {
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28',
      Authorization: `Bearer ${n.token || ''}`,
    },
    body: {
      parent: { database_id: n.databaseId },
      properties,
    },
  };
}

export function buildAsanaPayload(action, meeting, settings) {
  const a = settings.asana || {};
  const notes = [
    action.task,
    '',
    `From meeting: ${meeting.title} (${meeting.date}).`,
    `Said in the meeting: "${action.source}"`,
  ].join('\n');
  const data = {
    name: action.task,
    notes,
  };
  if (action.due) data.due_on = action.due;
  if (a.projectGid) data.projects = [a.projectGid];
  const assignee = action.owner && a.assigneeMap ? a.assigneeMap[action.owner] : null;
  if (assignee) data.assignee = assignee;
  return {
    method: 'POST',
    url: 'https://app.asana.com/api/1.0/tasks',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${a.token || ''}`,
    },
    body: { data },
  };
}

export const BUILDERS = {
  jira: buildJiraPayload,
  notion: buildNotionPayload,
  asana: buildAsanaPayload,
};

export function buildPayload(dest, action, meeting, settings) {
  const builder = BUILDERS[dest];
  if (!builder) throw new Error(`Unknown destination: ${dest}`);
  return builder(action, meeting, settings);
}

// A runnable cURL for the same request. The token is included because
// this is the user's own clipboard on their own machine — the UI says
// so, and says not to share it.
//
// Shell quoting: every value goes inside single quotes, with any
// apostrophe inside it closed out as '\'' — the POSIX way to put a
// literal ' inside a single-quoted string. Without this, a task like
// "Call O'Brien" or a source quote with an apostrophe ended the quote
// early and the copied cURL failed (or ran as something else).
export function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

export function buildCurl(request) {
  const lines = [`curl -X ${request.method} ${shellQuote(request.url)}`];
  for (const [key, value] of Object.entries(request.headers)) {
    lines.push(`  -H ${shellQuote(`${key}: ${value}`)}`);
  }
  if (request.body !== undefined) {
    lines.push(`  --data ${shellQuote(JSON.stringify(request.body))}`);
  }
  return lines.join(' \\\n');
}

// Headers with the secret masked, for on-screen display.
export function maskedHeaders(headers) {
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = /authorization/i.test(key) ? '••••••••' : value;
  }
  return out;
}
