/* ============================================================
   GUL FOODS — AI CUSTOMER ASSISTANT (Groq-powered)
   Fast LLM support via Groq API (OpenAI-compatible endpoint).
   Falls back to a built-in business-brain when no API key is
   configured, so the bot is ALWAYS online for customers.
   ============================================================ */

import { GUL_PRODUCTS_DATA, GUL_STORE_INFO, GUL_CATEGORIES } from '../../data/products.js';
import { dbService } from './firebase-service.js';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_CONFIG_KEY = 'GUL_GROQ_CONFIG';

/* ── Runtime state ─────────────────────────────────────────── */
const bot = {
  config: { apiKey: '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', model: 'openai/gpt-oss-120b', enabled: true },
  history: [],
  cloudConfigChecked: false,
};

/* ============================================================
   CONFIG — localStorage first, Firestore cloud override second
   ============================================================ */
function loadLocalConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(GROQ_CONFIG_KEY) || '{}');
    if (saved && typeof saved === 'object') {
      if (saved.apiKey)  bot.config.apiKey = String(saved.apiKey).trim();
      if (saved.model)   bot.config.model = String(saved.model).trim();
      if (saved.enabled === false) bot.config.enabled = false;
    }
  } catch (e) { /* ignore malformed config */ }
}

async function loadCloudConfig() {
  // Admin saves Groq config to Firestore settings/ai — pull it so the
  // bot works for EVERY customer browser, not just the admin's.
  try {
    let tries = 0;
    while (!dbService.isFirebaseReady && tries < 14) {
      await new Promise(r => setTimeout(r, 150)); tries++;
    }
    if (typeof dbService.getSettingsDoc !== 'function') return;
    const cloud = await dbService.getSettingsDoc('ai');
    if (cloud && cloud.apiKey) {
      bot.config.apiKey = String(cloud.apiKey).trim();
      bot.config.model = cloud.model || bot.config.model;
      if (cloud.enabled === false) bot.config.enabled = false;
    }
  } catch (e) { /* cloud optional */ }
  bot.cloudConfigChecked = true;
}

/* ============================================================
   BUSINESS CONTEXT (system prompt for Groq)
   ============================================================ */
function buildCatalogContext() {
  const lines = GUL_PRODUCTS_DATA.map(p =>
    `${p.name} — Rs.${p.price}/${p.unit} — ${p.categoryName}${p.stock <= 0 ? ' — OUT OF STOCK' : ''}`
  );
  const cats = GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => c.name).join(', ');
  const s = GUL_STORE_INFO;
  return `You are "Gul AI", the official virtual assistant of ${s.name} (${s.tagline}), a Pakistani halal food products company.
Answer in the SAME language the customer uses (English, Urdu, or Roman Urdu). Be warm, short and helpful — 1-3 sentences usually. Use prices in Rs.

BUSINESS FACTS:
- Heritage: since 1990, 100% halal certified.
- Hotline / WhatsApp: ${s.phone || '+92 329 9308737'} ${s.whatsapp ? '| WhatsApp: ' + s.whatsapp : ''}
- Support email: ${s.supportEmail || 'info@gulfoods.com.pk'} | Wholesale: ${s.salesEmail || 'wholesale@gulfoods.com.pk'}
- Address: ${s.address || 'Korangi Industrial Area, Karachi'}
- Free delivery threshold: Rs. ${s.freeShippingThreshold || 2500}. Payment: Cash on Delivery.
- Product categories: ${cats}.
- Customers can track orders on the website ("Track Order" section) with their order ID (format GUL-YYYY-XXXX).
- Distributor / partnership applications: /become-distributor.html page.
- Do NOT invent products, prices or policies. Only use the catalog below.
- If a request needs a human (complaints, refunds, bulk negotiation), give the hotline/WhatsApp and offer to connect.

CATALOG (60 products):
${lines.join('\n')}`;
}

/* ============================================================
   OFFLINE BUSINESS BRAIN (no API key required)
   ============================================================ */
function findProducts(query) {
  const q = query.toLowerCase();
  const tokens = q.split(/[^a-z\u0600-\u06FF0-9]+/).filter(t => t.length > 2);
  if (!tokens.length) return [];
  const scored = GUL_PRODUCTS_DATA.map(p => {
    const hay = `${p.name} ${p.categoryName} ${p.description}`.toLowerCase();
    let score = 0;
    tokens.forEach(t => { if (hay.includes(t)) score++; });
    return { p, score };
  }).filter(x => x.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map(x => x.p);
}

function fmtProduct(p) {
  return `• <b>${p.name}</b> — Rs.${p.price} (${p.unit})${p.stock <= 0 ? ' — out of stock' : ''}`;
}

function offlineBrain(text) {
  const q = text.toLowerCase();

  if (/(^|\s)(hi|hello|hey|salam|assalam|as-salam|aoa|hii+)(\s|$|!)/.test(q)) {
    return `Assalam-o-Alaikum! 👋 Main <b>Gul AI</b> hoon — Gul Foods ka assistant. Main aap ki madad kar sakta hoon: product prices, delivery, order tracking, ya wholesale B2B. Bataiye kya chahiye?`;
  }
  if (/track|order status|kahan mera|mera order/.test(q)) {
    return `Order track karne ke liye website par <b>"Track Order"</b> section use karein aur apna Order ID (e.g. <b>GUL-2026-1234</b>) daalein. Agar masla ho to hotline ${GUL_STORE_INFO.phone || '+92 329 9308737'} par call karein.`;
  }
  if (/deliver|shipping|charge|kitne din|kab milega|kab tak/.test(q)) {
    return `🚚 Hum ${GUL_STORE_INFO.cities ? GUL_STORE_INFO.cities.join(', ') : 'major Pakistani cities'} mein deliver karte hain. Rs. ${(GUL_STORE_INFO.freeShippingThreshold || 2500).toLocaleString()} se upar delivery <b>FREE</b> hai. Payment: Cash on Delivery. Delivery usually 2-4 working days.`;
  }
  if (/halal|certificate/.test(q)) {
    return `✅ Gul Foods ke tamam 60 products 100% <b>Halal Certified</b> hain — since 1990.`;
  }
  if (/contact|number|phone|call|human|agent|complaint/.test(q)) {
    return `📞 Hotline: <b>${GUL_STORE_INFO.phone || '+92 329 9308737'}</b> | WhatsApp: <b>${GUL_STORE_INFO.whatsapp || '+923299308737'}</b> — right-bottom WhatsApp button se seedha chat bhi kar sakte hain.`;
  }
  if (/wholesale|b2b|bulk|distribution|distributor|partner|resell/.test(q)) {
    return `🏭 Wholesale / B2B ke liye email karein: <b>${GUL_STORE_INFO.salesEmail || 'wholesale@gulfoods.com.pk'}</b>. Distribution partnership ke liye <a href="/become-distributor.html" style="color:#ff6b35;font-weight:700;">Distributor Application</a> page par form bhar dein — team 48 hours mein rabta karti hai.`;
  }
  if (/payment|cod|cash|card/.test(q)) {
    return `💳 Abhi hum <b>Cash on Delivery (COD)</b> offer karte hain — order milne par payment karein.`;
  }
  if (/bestsell|popular|recommend|suggest|famous|top product/.test(q)) {
    const best = GUL_PRODUCTS_DATA.filter(p => p.badge === 'Bestseller' || p.rating >= 4.9).slice(0, 3);
    return `⭐ Hamare top sellers:\n${best.map(fmtProduct).join('\n')}`;
  }
  if (/category|categories|catalog|kya products|kitne product/.test(q)) {
    const cats = GUL_CATEGORIES.filter(c => c.id !== 'all').map(c => `• ${c.name}`).join('\n');
    return `📂 Humare 60 products in categories mein hain:\n${cats}\n\nKoi category ya product ka naam bataiye — main price bhi bata dunga.`;
  }

  // Product search / price lookup
  const found = findProducts(q);
  if (found.length) {
    if (/price|rate|kitna|kitne ka|daam/.test(q) || found.length === 1) {
      return `Mil gaya! 🛒\n${found.map(fmtProduct).join('\n')}\n\nCart mein add karne ke liye product par "Add to Cart" karein.`;
    }
    return `Ye products aap ki talab se match karte hain:\n${found.map(fmtProduct).join('\n')}`;
  }

  return `Main aap ki madad kar sakta hoon 🤖 — product prices, delivery charges, order tracking, halal info, ya wholesale B2B. Product ka naam likhein (e.g. "<b>chilli garlic sauce price</b>") ya WhatsApp par humein seedha message karein: <b>${GUL_STORE_INFO.whatsapp || '+923299308737'}</b>`;
}

/* ============================================================
   GROQ CALL (fast inference)
   ============================================================ */
async function groqReply(userText) {
  const messages = [
    { role: 'system', content: buildCatalogContext() },
    ...bot.history.slice(-10),
    { role: 'user', content: userText }
  ];

  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${bot.config.apiKey}`
    },
    body: JSON.stringify({
      model: bot.config.model,
      messages,
      temperature: 0.4,
      max_tokens: 500,
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq ${res.status}: ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content;
  if (!reply) throw new Error('Empty Groq reply');
  return reply.trim();
}

/* ============================================================
   UI — floating widget (auto-injected)
   ============================================================ */
function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

function renderRich(text) {
  // Light markdown: **bold**, line breaks, links left as HTML we allow
  let t = esc(text);
  t = t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  t = t.replace(/\n/g, '<br>');
  return t;
}

function addMsg(role, html) {
  const box = document.getElementById('gul-ai-messages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = role === 'user' ? 'gul-ai-msg user' : 'gul-ai-msg bot';
  div.innerHTML = html;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function showTyping() {
  const box = document.getElementById('gul-ai-messages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = 'gul-ai-msg bot gul-ai-typing';
  div.id = 'gul-ai-typing';
  div.innerHTML = '<span></span><span></span><span></span>';
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}
function hideTyping() {
  const t = document.getElementById('gul-ai-typing');
  if (t) t.remove();
}

async function handleSend() {
  const input = document.getElementById('gul-ai-input');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMsg('user', renderRich(text));

  // Update history for Groq context
  bot.history.push({ role: 'user', content: text });
  if (bot.history.length > 12) bot.history = bot.history.slice(-12);

  showTyping();
  let reply = null;
  try {
    if (!bot.cloudConfigChecked) await loadCloudConfig();
    if (bot.config.apiKey && bot.config.enabled !== false) {
      reply = await groqReply(text);
      bot.history.push({ role: 'assistant', content: reply });
      if (bot.history.length > 12) bot.history = bot.history.slice(-12);
    }
  } catch (e) {
    console.warn('[Gul AI] Groq failed, using offline brain:', e.message);
  }
  hideTyping();
  if (!reply) reply = offlineBrain(text);
  addMsg('bot', renderRich(reply) + '<div class="gul-ai-stamp">Gul AI' + (bot.config.apiKey ? ' · Groq' : ' · offline brain') + '</div>');
}

/* ── Build & inject widget DOM ─────────────────────────────── */
function buildWidget() {
  if (document.getElementById('gul-ai-fab')) return; // already added

  const fab = document.createElement('button');
  fab.id = 'gul-ai-fab';
  fab.title = 'Chat with Gul AI Assistant';
  fab.innerHTML = '<i class="fa-solid fa-robot"></i><span class="gul-ai-fab-dot"></span>';
  fab.addEventListener('click', () => {
    const panel = document.getElementById('gul-ai-panel');
    if (!panel) return;
    const open = panel.classList.toggle('open');
    if (open) {
      document.getElementById('gul-ai-input')?.focus();
      const box = document.getElementById('gul-ai-messages');
      if (box) box.scrollTop = box.scrollHeight;
    }
  });

  const panel = document.createElement('div');
  panel.id = 'gul-ai-panel';
  panel.innerHTML = `
    <div class="gul-ai-head">
      <div class="gul-ai-head-info">
        <div class="gul-ai-avatar"><i class="fa-solid fa-robot"></i></div>
        <div>
          <div class="gul-ai-title">Gul AI Assistant</div>
          <div class="gul-ai-status"><span class="gul-ai-online"></span> Online — replies in seconds</div>
        </div>
      </div>
      <button id="gul-ai-close" title="Close"><i class="fa-solid fa-xmark"></i></button>
    </div>
    <div class="gul-ai-messages" id="gul-ai-messages"></div>
    <div class="gul-ai-chips">
      <button data-chip="Bestsellers kya hain?">⭐ Bestsellers</button>
      <button data-chip="Delivery charges?">🚚 Delivery</button>
      <button data-chip="Track my order">📦 Track Order</button>
      <button data-chip="Wholesale B2B info">🏭 Wholesale</button>
      <button data-chip="Human se baat karni hai">📞 Human</button>
    </div>
    <div class="gul-ai-inputrow">
      <input id="gul-ai-input" type="text" placeholder="Ask anything — prices, delivery, halal..." autocomplete="off">
      <button id="gul-ai-send" title="Send"><i class="fa-solid fa-paper-plane"></i></button>
    </div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  panel.querySelector('#gul-ai-close').addEventListener('click', () => {
    panel.classList.remove('open');
    // Mark as seen so it doesn't auto-open again this session
    sessionStorage.setItem(AUTO_OPEN_KEY, '1');
  });
  panel.querySelector('#gul-ai-send').addEventListener('click', handleSend);
  panel.querySelector('#gul-ai-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSend();
  });
  panel.querySelectorAll('[data-chip]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById('gul-ai-input');
      if (inp) { inp.value = btn.getAttribute('data-chip'); handleSend(); }
    });
  });

  // Welcome message
  addMsg('bot', `Assalam-o-Alaikum! 👋 Main <b>Gul AI</b> hoon — Gul Foods ka 24/7 assistant.<br>Main aap ko product prices, delivery info, order tracking aur wholesale B2B mein madad kar sakta hoon. Kya poochna chahte hain?`);
}

/* ============================================================
   INIT
   ============================================================ */

const AUTO_OPEN_KEY = 'gul_ai_welcomed';   // sessionStorage — resets each new tab/session

function initGulAssistant() {
  loadLocalConfig();
  buildWidget();
  // Warm up cloud config in background (non-blocking)
  loadCloudConfig().catch(() => {});

  // ── AUTO-OPEN WELCOME (once per session) ──────────────────
  // Show after 2.5s if user hasn't closed/seen it this session
  if (!sessionStorage.getItem(AUTO_OPEN_KEY)) {
    setTimeout(() => {
      const panel = document.getElementById('gul-ai-panel');
      const fab   = document.getElementById('gul-ai-fab');
      if (!panel || panel.classList.contains('open')) return;

      // Pulse the FAB button first (0.8s), then open panel
      fab?.classList.add('gul-ai-fab-attention');
      setTimeout(() => {
        fab?.classList.remove('gul-ai-fab-attention');
        panel.classList.add('open');
        sessionStorage.setItem(AUTO_OPEN_KEY, '1');
        document.getElementById('gul-ai-input')?.focus();

        // Add a special intro banner inside the panel
        _showWelcomeBanner();
      }, 800);
    }, 2500);
  }
}

function _showWelcomeBanner() {
  const box = document.getElementById('gul-ai-messages');
  if (!box) return;

  // Replace default welcome msg with an eye-catching intro card
  box.innerHTML = '';

  const card = document.createElement('div');
  card.id = 'gul-ai-intro-card';
  card.innerHTML = `
    <div style="text-align:center;padding:6px 0 10px;">
      <div style="width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#6d28d9,#4f46e5);
        display:flex;align-items:center;justify-content:center;margin:0 auto 10px;
        box-shadow:0 0 24px rgba(99,102,241,0.6);font-size:1.6rem;">🤖</div>
      <div style="font-weight:800;font-size:1.05rem;color:#fff;margin-bottom:4px;">Gul AI Assistant</div>
      <div style="font-size:0.76rem;color:#818cf8;font-weight:600;margin-bottom:12px;">
        Powered by Groq · Instant Replies
      </div>
      <div style="background:rgba(99,102,241,0.12);border:1px solid rgba(99,102,241,0.3);
        border-radius:12px;padding:12px 14px;text-align:left;font-size:0.84rem;color:#e2e8f0;line-height:1.6;">
        👋 <b>Assalam-o-Alaikum!</b> Main <b>Gul AI</b> hoon —<br>
        Gul Foods ka 24/7 AI Assistant.<br><br>
        Main aap ki madad kar sakta hoon:<br>
        🛒 Product prices & details<br>
        🚚 Delivery & order tracking<br>
        🏭 Wholesale & B2B info<br>
        ✅ Halal certifications<br><br>
        <span style="color:#818cf8;font-weight:700;">Neeche chips tap karein ya kuch bhi poochein!</span>
      </div>
    </div>
  `;
  card.style.cssText = 'animation:gulAiBannerIn 0.4s cubic-bezier(0.16,1,0.3,1) both;';
  box.appendChild(card);
  box.scrollTop = 0;
}

window.gulAssistant = {
  open: () => document.getElementById('gul-ai-fab')?.click(),
  ask: (q) => { const i = document.getElementById('gul-ai-input'); if (i) { i.value = q; handleSend(); } }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initGulAssistant);
} else {
  initGulAssistant();
}
