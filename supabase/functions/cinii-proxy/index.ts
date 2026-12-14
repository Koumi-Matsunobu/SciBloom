const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const { searchParams } = new URL(req.url);
  const params = new URLSearchParams();
  for (const [k, v] of searchParams.entries()) params.set(k, v);
  params.set('format', 'json');

  const url = `https://cir.nii.ac.jp/opensearch/all?${params.toString()}`;

  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'SciBloom/1.0' } });
    const json = await res.json();
    return new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json', ...CORS } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { 'Content-Type': 'application/json', ...CORS } });
  }
});
