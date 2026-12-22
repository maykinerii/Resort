export default async function handler(request, response) {
  try {
    const { app, initializeServer } = await import('../server.js');
    await initializeServer();
    const requestUrl = new URL(request.url || '/', 'http://vercel.local');
    if (requestUrl.pathname !== '/api' && !requestUrl.pathname.startsWith('/api/')) {
      const routePath = request.query?.path;
      const segments = Array.isArray(routePath) ? routePath : routePath ? [routePath] : [];
      const apiPath = segments.length
        ? `/api/${segments.map((segment) => encodeURIComponent(segment)).join('/')}`
        : `/api${requestUrl.pathname === '/' ? '' : requestUrl.pathname}`;
      request.url = `${apiPath}${requestUrl.search}`;
    }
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
