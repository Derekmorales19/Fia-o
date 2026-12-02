/* FIA'O - capa compartida para la aplicación HTML clásica.
   Todas las operaciones persistentes pasan por este módulo y por Supabase. */
(() => {
  'use strict';

  const CONFIG = window.FIAO_SUPABASE_CONFIG || {};
  let supabaseClient = null;
  const PAGE_SIZE = 1000;
  const BUCKET = 'fiao-media';

  function configured() {
    return Boolean(String(CONFIG.url || '').trim() && String(CONFIG.publishableKey || CONFIG.anonKey || '').trim());
  }

  function client() {
    if (!configured()) {
      throw new Error("Configura Supabase Project URL y Publishable Key en asset/js/supabase-config.js antes de usar FIA'O.");
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('No se pudo cargar la biblioteca de Supabase. Comprueba tu conexión a Internet y vuelve a cargar la página.');
    }
    if (!supabaseClient) {
      supabaseClient = window.supabase.createClient(
        String(CONFIG.url).trim().replace(/\/$/, ''),
        String(CONFIG.publishableKey || CONFIG.anonKey).trim(),
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: 'pkce'
          }
        }
      );
    }
    return supabaseClient;
  }

  function fail(error) {
    if (error) throw new Error(error.message || String(error));
  }

  function uid() {
    if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }

  function cents(value) {
    const n = Number(value || 0);
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  }

  function money(value) {
    return `B/. ${(cents(value) / 100).toFixed(2)}`;
  }

  function todayPanama() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Panama', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
    return `${v.year}-${v.month}-${v.day}`;
  }

  function dateLabel(value) {
    if (!value) return '—';
    const d = String(value).slice(0, 10);
    const [y, m, day] = d.split('-').map(Number);
    if (!y || !m || !day) return d;
    return new Intl.DateTimeFormat('es-PA', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, day)));
  }

  async function fetchAll(queryFactory) {
    const result = [];
    for (let start = 0; ; start += PAGE_SIZE) {
      const { data, error } = await queryFactory(start, start + PAGE_SIZE - 1);
      fail(error);
      const page = data || [];
      result.push(...page);
      if (page.length < PAGE_SIZE) return result;
    }
  }

  async function session() {
    const sb = client();
    const { data, error } = await sb.auth.getSession();
    fail(error);
    return data.session || null;
  }

  async function requireOwner() {
    const sb = client();
    const current = await session();
    if (!current?.user) {
      const next = encodeURIComponent(location.pathname.split('/').pop() || 'owner-dashboard.html');
      location.replace(`login.html?next=${next}`);
      return null;
    }
    const { data, error } = await sb.from('profiles').select('*').eq('id', current.user.id).maybeSingle();
    fail(error);
    let profile = data;
    if (!profile) {
      const metadata = current.user.user_metadata || {};
      const row = {
        id: current.user.id,
        full_name: metadata.full_name || '',
        store_name: metadata.store_name || '',
        phone: metadata.phone || ''
      };
      const { data: created, error: insertError } = await sb.from('profiles').upsert(row).select('*').single();
      fail(insertError);
      profile = created;
    }
    return { sb, user: current.user, profile };
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'US';
    return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase();
  }

  function initPreferences() {
    const langBtn = document.getElementById('lang-btn');
    const themeBtn = document.getElementById('theme-btn');
    let lang = (localStorage.getItem('fia_lang') || 'EN').toUpperCase() === 'ES' ? 'ES' : 'EN';

    function applyLanguage(next) {
      lang = next;
      localStorage.setItem('fia_lang', lang);
      if (langBtn) langBtn.textContent = lang === 'EN' ? 'ES' : 'EN';
      document.querySelectorAll('[data-en][data-es]').forEach(el => {
        const translated = el.getAttribute(`data-${lang.toLowerCase()}`);
        if (translated !== null) {
          if (el.matches('input[placeholder],textarea[placeholder]')) el.placeholder = translated;
          else if (el.children.length === 0) el.textContent = translated;
        }
      });
    }
    applyLanguage(lang);
    langBtn?.addEventListener('click', () => applyLanguage(lang === 'EN' ? 'ES' : 'EN'));

    const dark = localStorage.getItem('fia_theme') === 'dark';
    document.body.classList.toggle('dark-theme', dark);
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const isDark = document.body.classList.toggle('dark-theme');
        localStorage.setItem('fia_theme', isDark ? 'dark' : 'light');
      });
    }
    return { get language() { return lang; } };
  }

  function initUserChrome(user, profile) {
    const name = profile.full_name || user.user_metadata?.full_name || user.email || 'Usuario';
    const store = profile.store_name || '';
    const initials = getInitials(name);
    const avatar = document.getElementById('userInitials');
    if (avatar) avatar.textContent = initials;
    const nameSpan = document.getElementById('userNamePlaceholder');
    if (nameSpan) nameSpan.textContent = name;
    const toggle = document.getElementById('profileToggle');
    const dropdown = document.getElementById('profileDropdown');
    toggle?.addEventListener('click', event => {
      event.stopPropagation();
      dropdown?.classList.toggle('active');
    });
    window.addEventListener('click', () => dropdown?.classList.remove('active'));
    document.getElementById('logoutBtn')?.addEventListener('click', async event => {
      event.preventDefault();
      try {
        const { error } = await client().auth.signOut();
        fail(error);
      } catch (error) {
        showError(error);
      } finally {
        location.replace('login.html');
      }
    });
    return { name, store, initials };
  }

  async function startPrivatePage() {
    const context = await requireOwner();
    if (!context) return null;
    const prefs = initPreferences();
    const chrome = initUserChrome(context.user, context.profile);
    return { ...context, prefs, chrome };
  }

  async function loadLedger(sb, profile = null) {
    const [clients, entries, allocations, items] = await Promise.all([
      fetchAll((from, to) => sb.from('clients').select('*').order('name').order('id').range(from, to)),
      fetchAll((from, to) => sb.from('credit_entries').select('*').order('created_at').order('id').range(from, to)),
      fetchAll((from, to) => sb.from('credit_allocations').select('*').order('created_at').range(from, to)),
      fetchAll((from, to) => sb.from('credit_entry_items').select('*').order('id').range(from, to))
    ]);
    const allocatedByCredit = new Map();
    allocations.forEach(a => {
      allocatedByCredit.set(a.credit_entry_id, (allocatedByCredit.get(a.credit_entry_id) || 0) + cents(a.amount));
    });

    const today = todayPanama();
    const creditRows = entries.filter(e => e.kind === 'fiado').map(e => {
      const paid = Math.min(cents(e.amount), allocatedByCredit.get(e.id) || 0);
      const remaining = Math.max(0, cents(e.amount) - paid);
      const overdue = remaining > 0 && e.due_date && e.due_date < today;
      const related = items.filter(item => item.entry_id === e.id);
      return {
        ...e, paidAmount: paid / 100, balance: remaining / 100,
        status: remaining <= 0 ? 'paid' : overdue ? 'overdue' : paid > 0 ? 'partial' : 'pending',
        description: e.description || related.map(x => `${x.product_name} x${x.quantity}`).join(', ')
      };
    });

    const clientStats = clients.map(c => {
      const rows = creditRows.filter(e => e.client_id === c.id);
      const balance = rows.reduce((sum, e) => sum + cents(e.balance), 0) / 100;
      const overdue = rows.filter(e => e.status === 'overdue').reduce((sum, e) => sum + cents(e.balance), 0) / 100;
      const totalFiado = rows.reduce((sum, e) => sum + cents(e.amount), 0) / 100;
      return { ...c, creditLimit: c.credit_limit === null || c.credit_limit === undefined ? Number(profile?.default_credit_limit ?? 100) : Number(c.credit_limit), currentDebt: balance, overdue, totalFiado, credits: rows };
    });
    return {
      clients: clientStats,
      entries,
      creditRows,
      allocations,
      items,
      today,
      payments: entries.filter(e => e.kind === 'pago'),
      totalDebt: clientStats.reduce((sum, c) => sum + cents(c.currentDebt), 0) / 100,
      overdueDebt: clientStats.reduce((sum, c) => sum + cents(c.overdue), 0) / 100
    };
  }

  async function loadProducts(sb) {
    return fetchAll((from, to) => sb.from('products').select('*').order('name').order('id').range(from, to));
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('active');
  }
  function closeModal(id) {
    document.getElementById(id)?.classList.remove('active');
  }

  function showError(error, fallback) {
    const message = error?.message || fallback || 'Ocurrió un error inesperado.';
    window.alert(message);
  }

  function csvCell(v) {
    return `"${String(v ?? '').replace(/"/g, '""')}"`;
  }

  window.FiaoApp = {
    configured, client, fail, uid, esc, cents, money, todayPanama, dateLabel, fetchAll,
    session, requireOwner, startPrivatePage, initPreferences, initUserChrome,
    loadLedger, loadProducts, openModal, closeModal, showError, csvCell, getInitials,
    uploadImage: async (file, ownerId, folder) => {
      const sb = client();
      const safeName = String(file.name || 'image').toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      const path = `${ownerId}/${folder}/${uid()}-${safeName}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, file, { upsert: false, cacheControl: '3600' });
      fail(error);
      const { data } = sb.storage.from(BUCKET).getPublicUrl(path);
      return data.publicUrl;
    },
    setProfile: async (sb, userId, values) => {
      const { data, error } = await sb.from('profiles').upsert({ id: userId, ...values, updated_at: new Date().toISOString() }).select('*').single();
      fail(error);
      return data;
    },
    clientPayload: c => ({
      name: String(c.name || '').trim(),
      phone: String(c.phone || '').trim() || null,
      email: String(c.email || '').trim().toLowerCase() || null,
      notes: String(c.notes || '').trim() || null,
      credit_limit: c.credit_limit === '' || c.credit_limit === null || c.credit_limit === undefined ? null : Number(c.credit_limit),
      auto_block: c.auto_block !== false
    }),
    productPayload: p => ({
      name: String(p.name || '').trim(),
      category: String(p.category || '').trim() || null,
      sku: String(p.sku || '').trim() || null,
      price: Number(p.price),
      stock: Number(p.stock),
      unit: String(p.unit || 'unit'),
      min_stock: Number(p.min_stock || 0),
      description: String(p.description || '').trim() || null,
      image_url: p.image_url || null
    }),
    notify: (message, type = 'error') => {
      const node = document.createElement('div');
      node.className = `fiao-notice fiao-notice-${type}`;
      node.textContent = message;
      Object.assign(node.style, {
        position: 'fixed', right: '18px', bottom: '18px', zIndex: '99999',
        maxWidth: 'min(420px, calc(100vw - 36px))', padding: '12px 16px',
        borderRadius: '10px', background: type === 'error' ? '#991b1b' : '#166534',
        color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.18)', fontSize: '14px'
      });
      document.body.appendChild(node);
      setTimeout(() => node.remove(), 4500);
    }
  };
})();
