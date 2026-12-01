// Join requests: the bot token is kept with the saved request, in
// this browser like every other token, so "Token on file" means a
// token really is stored. The page itself still cannot join a call;
// the request is what a bot service needs to join from its server.

export function buildJoinRequest({ provider, url, token }) {
  const clean = (token || '').trim();
  return {
    id: `j${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    provider,
    url: (url || '').trim(),
    token: clean,
    hasToken: Boolean(clean),
    createdAt: new Date().toISOString(),
  };
}

// The newest stored token, for prefilling the join form after a
// reload. Empty when no saved request carries one.
export function latestJoinToken(requests) {
  for (const r of [...(requests || [])].reverse()) {
    if (r && typeof r.token === 'string' && r.token) return r.token;
  }
  return '';
}

// Plain words for a saved request. A request saved before tokens were
// kept (hasToken true, no token value) is not claimed as on file.
export function describeJoinRequest(request) {
  if (request && typeof request.token === 'string' && request.token) {
    return 'Token on file. Still needs a bot server to join from.';
  }
  return 'Waiting for a bot token.';
}
