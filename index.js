export default {
  async fetch(request, env) {
    // 允許你的網域跨域呼叫（測試階段先用 *，上線後可改成 'https://你的網域'）
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // 處理瀏覽器的 CORS 預檢請求
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const supabaseRestUrl = `${env.SUPABASE_URL}/rest/v1/messages`;
    const dbHeaders = {
      'apikey': env.SUPABASE_SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    };

    try {
      // 1. 讀取留言 (GET)
      if (request.method === 'GET') {
        const slug = url.searchParams.get('slug') || 'home';
        const queryUrl = `${supabaseRestUrl}?select=id,nickname,website,time,content,parent_id,is_admin&slug=eq.${encodeURIComponent(slug)}&order=time.asc`;

        const res = await fetch(queryUrl, { headers: dbHeaders });
        const data = await res.json();

        return new Response(JSON.stringify(data), {
          status: res.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // 2. 新增留言 (POST)
      if (request.method === 'POST') {
        const body = await request.json();
        const nickname = (body.nickname || '').trim();
        const email = (body.email || '').trim() || null;
        const website = (body.website || '').trim() || null;
        const content = (body.content || '').trim();
        const slug = (body.slug || 'home').trim();
        const parent_id = body.parent_id || null;
        const authToken = (body.auth_token || '').trim();

        // 基本長度與必填檢查
        if (!nickname || nickname.length > 30 || !content || content.length > 500) {
          return new Response(JSON.stringify({ error: '暱稱或內容格式不符' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // 在後端驗證板主 Token
        const is_admin = Boolean(env.ADMIN_TOKEN && authToken === env.ADMIN_TOKEN);

        // 如果有人填站長信箱卻沒輸入正確 Token，直接擋掉冒充者
        if (email && email.toLowerCase() === 'penguin@niugnep.idv.tw' && !is_admin) {
          return new Response(JSON.stringify({ error: '看起來你不是版主，但是我們還是可以給你一根香蕉🍌' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const res = await fetch(supabaseRestUrl, {
          method: 'POST',
          headers: { ...dbHeaders, 'Prefer': 'return=minimal' },
          body: JSON.stringify({
            nickname,
            email,
            website,
            content,
            slug,
            parent_id,
            is_admin,
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          return new Response(JSON.stringify({ error: errText }), {
            status: res.status,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        return new Response(JSON.stringify({ ok: true }), {
          status: 201,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  },
};
