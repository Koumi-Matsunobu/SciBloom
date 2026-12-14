const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const { searchParams } = new URL(req.url);
  const query      = searchParams.get('search_query') ?? '';
  const start      = searchParams.get('start') ?? '0';
  const maxResults = searchParams.get('max_results') ?? '30';
  const sortBy     = searchParams.get('sortBy') ?? 'submittedDate';
  const sortOrder  = searchParams.get('sortOrder') ?? 'descending';

  const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(query)}&start=${start}&max_results=${maxResults}&sortBy=${sortBy}&sortOrder=${sortOrder}`;

  try {
    const res = await fetch(url);
    const text = await res.text();
    return new Response(text, { headers: { 'Content-Type': 'application/xml', ...CORS } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { 'Content-Type': 'application/json', ...CORS } });
  }
});
