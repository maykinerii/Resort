export default async function handler(request, response) {
  try {
    const { app, initializeServer } = await import('../server.js');
    await initializeServer();
    const requestUrl = new URL(request.url || '/', 'http://vercel.local');
    const routePath = request.query?.__api_path;
    const rawPath = Array.isArray(routePath) ? routePath.join('/') : routePath;
    const segments = typeof rawPath === 'string' ? rawPath.split('/').filter(Boolean) : [];
    const apiPath = segments.length
      ? `/api/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`
      : '/api';
    requestUrl.searchParams.delete('__api_path');
    request.url = `${apiPath}${requestUrl.searchParams.size ? `?${requestUrl.searchParams}` : ''}`;
    return app(request, response);
  } catch (error) {
    console.error('Vercel API initialization failed:', error.message);
    response.statusCode = 503;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    return response.end(JSON.stringify({
      error: 'API service unavailable. Configure the required MySQL and SESSION_SECRET environment variables in Vercel and verify database connectivity.',
    }));
  }
}
