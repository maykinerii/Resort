export async function parseApiResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json') && !contentType.includes('+json')) {
    throw new Error(
      `The API returned ${contentType.includes('text/html') ? 'a webpage' : 'an unexpected response'} instead of JSON. Check that the API server is running, then reload the page.`,
    );
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The API returned invalid JSON. Check the API server logs and try again.');
  }

  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}

export async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}
