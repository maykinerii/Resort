export async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const contentType = response.headers.get('content-type') || '';
  if (!/\bjson\b/i.test(contentType)) {
    throw new Error(`The API request to ${url} returned a web page instead of JSON (HTTP ${response.status}). Check the Vercel API deployment and database configuration.`);
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}
