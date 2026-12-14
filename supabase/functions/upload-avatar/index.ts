import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS });
  }

  try {
    const { base64, userId, ext, contentType } = await req.json() as {
      base64: string;
      userId: string;
      ext: string;
      contentType: string;
    };

    if (!base64 || !userId || !ext) {
      return new Response(JSON.stringify({ error: 'missing fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...CORS },
      });
    }

    // サービスロールキーで admin クライアントを作成 → RLS をバイパス
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // base64 → Uint8Array
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    const path = `${userId}/avatar.${ext}`;

    const { error } = await supabaseAdmin.storage
      .from('avatars')
      .upload(path, bytes, { contentType, upsert: true });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...CORS },
      });
    }

    const { data } = supabaseAdmin.storage.from('avatars').getPublicUrl(path);
    return new Response(JSON.stringify({ publicUrl: `${data.publicUrl}?t=${Date.now()}` }), {
      headers: { 'Content-Type': 'application/json', ...CORS },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...CORS },
    });
  }
});
