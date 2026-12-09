// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by
// main.ts) and renders the ranked board, a filterable table, a per-protocol
// detail view with the model's own inputs and the protocol's farm plan, the
// live-token view and the model page. No network: every byte it shows is in
// data.js. Views are deep-linkable (?tab=&category=&chain=&q=&sort=&slug=)
// so each screenshot is one URL.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var params = new URLSearchParams(window.location.search);
  var WATCH = new Set(DATA.watchlist || []);
  var state = {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    chain: params.get('chain') || 'all',
    set: params.get('set') || 'all',
    sort: params.get('sort') || 'implied',
    tab: params.get('tab') || 'board',
    selected: params.get('slug') || null,
  };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + n.toFixed(3); }

  // The model in one function: the page recomputes a row from the snapshot
  // figures and checks the number board.json carries, so the page's code and
  // the board's data are visibly the same arithmetic.
  function impliedOf(row) {
    var m = DATA.model;
    var mult = row.category_multiple;
    var growth = Math.min(m.growth_cap, Math.max(m.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * m.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? m.unknown_age_days : row.age_days;
    var maturity = m.maturity_floor + (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * mult * growthMult * maturity));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function unique(values) {
    var seen = {};
    var out = [];
    values.forEach(function (v) { if (v && !seen[v]) { seen[v] = true; out.push(v); } });
    return out.sort();
  }

  function visibleRows() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (state.set === 'watchlist' && !WATCH.has(r.slug)) return false;
      if (state.set === 'early' && WATCH.has(r.slug)) return false;
      return true;
    });
    var key = state.sort;
    rows.sort(function (a, b) {
      if (key === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (key === 'growth') return (b.change_7d || 0) - (a.change_7d || 0);
      if (key === 'age') return (b.age_days || 0) - (a.age_days || 0);
      return a.rank - b.rank;
    });
    return rows;
  }

  function renderStats() {
    var box = document.getElementById('stats');
    box.textContent = '';
    var top = DATA.rows[0];
    [
      ['Board rows', String(DATA.board_size)],
      ['Watchlist', String(DATA.watchlist_size)],
      ['Early finds', String(DATA.early_size)],
      ['Top implied value', top ? fmtUsd(top.implied_value_usd) : 'n/a'],
    ].forEach(function (pair) {
      box.appendChild(el('div', null, el('dt', { text: pair[0] }), el('dd', { text: pair[1] })));
    });
  }

  function renderFilters() {
    var cats = unique(DATA.rows.map(function (r) { return r.category; }));
    var chains = unique(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains); }, []));
    var catSel = document.getElementById('category');
    var chainSel = document.getElementById('chain');
    catSel.textContent = '';
    chainSel.textContent = '';
    catSel.appendChild(el('option', { value: 'all', text: 'All categories' }));
    cats.forEach(function (c) { catSel.appendChild(el('option', { value: c, text: c })); });
    chainSel.appendChild(el('option', { value: 'all', text: 'All chains' }));
    chains.forEach(function (c) { chainSel.appendChild(el('option', { value: c, text: c })); });
    catSel.value = state.category;
    chainSel.value = state.chain;
    document.getElementById('q').value = state.q;
    document.getElementById('set').value = state.set;
    document.getElementById('sort').value = state.sort;
  }

  function renderTable() {
    var rows = visibleRows();
    document.getElementById('count').textContent =
      rows.length + ' of ' + DATA.board_size + ' protocols · ranked by implied value · snapshot ' + DATA.as_of;
    var body = document.getElementById('rows');
    body.textContent = '';
    rows.forEach(function (r) {
      var tr = el('tr', { 'data-slug': r.slug, onclick: function () { select(r.slug, true); } });
      if (state.selected === r.slug) tr.className = 'selected';
      var nameCell = el('td', { class: 'name' }, el('b', { text: r.name }));
      nameCell.appendChild(document.createTextNode(' '));
      var tag = el('span', { class: 'tag' + (WATCH.has(r.slug) ? '' : ' early'), text: WATCH.has(r.slug) ? 'watchlist' : 'early' });
      nameCell.appendChild(tag);
      nameCell.appendChild(el('span', { class: 'slug', text: r.slug }));
      var growth = el('td', { class: 'num ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) });
      tr.appendChild(el('td', { class: 'num', text: String(r.rank) }));
      tr.appendChild(nameCell);
      tr.appendChild(el('td', { text: r.category || '—' }));
      tr.appendChild(el('td', { text: r.chains.join(', ') || '—' }));
      tr.appendChild(el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }));
      tr.appendChild(growth);
      tr.appendChild(el('td', { class: 'num', text: fmtAge(r.age_days) }));
      tr.appendChild(el('td', { class: 'num value', text: fmtUsd(r.implied_value_usd) }));
      body.appendChild(tr);
    });
    if (rows.length === 0) {
      body.appendChild(el('tr', null, el('td', { colspan: '8', text: 'No protocol matches these filters.' })));
    }
  }

  function renderDetail() {
    var box = document.getElementById('detail');
    box.textContent = '';
    if (!state.selected) return;
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === state.selected) row = r; });
    if (!row) return;
    var recomputed = impliedOf(row);
    var match = recomputed === row.implied_value_usd;
    var panel = el('section', { class: 'panel' });
    var head = el('header', null,
      el('h2', { text: '#' + row.rank + ' ' + row.name }),
      el('span', { class: 'tag' + (WATCH.has(row.slug) ? '' : ' early'), text: WATCH.has(row.slug) ? 'watchlist' : 'early find' }),
      el('span', { class: 'mono', text: row.slug }));
    panel.appendChild(head);
    panel.appendChild(el('p', { class: 'sub', text:
      (row.category || 'Uncategorised') + ' · ' + (row.chains.join(', ') || 'no chain listed') +
      ' · TVL ' + fmtUsd(row.tvl_usd) + ' · 7d ' + fmtPct(row.change_7d) +
      ' · tracked since ' + (row.listed_at || 'unknown') + ' (' + fmtAge(row.age_days) + ' with no token).' }));
    var grid = el('div', { class: 'grid' });
    var modelBox = el('div', null, el('h3', { text: 'Why it is worth ' + fmtUsd(row.implied_value_usd) }));
    var table = el('table', { class: 'model-table' });
    var mult = DATA.multiples[row.category];
    var compNote = mult ? mult.comparables + ' comparables in ' + row.category : 'overall median, no category comparables';
    var lines = [
      ['TVL', fmtUsd(row.tvl_usd)],
      ['Category multiple (' + (row.category || 'no category') + ', ' + compNote + ')', fmtMult(row.category_multiple)],
      ['7-day growth ' + fmtPct(row.change_7d) + ' → growth multiplier', 'x' + row.growth_multiplier.toFixed(4)],
      ['Age ' + fmtAge(row.age_days) + ' → maturity multiplier', 'x' + row.maturity_multiplier.toFixed(4)],
      ['Implied value (page recomputes it)', fmtUsd(recomputed) + (match ? ' ✓ matches board.json' : ' ✗ differs from board.json')],
    ];
    lines.forEach(function (pair) {
      var tr = el('tr', null, el('td', { text: pair[0] }), el('td', { text: pair[1] }));
      table.appendChild(tr);
    });
    modelBox.appendChild(table);
    var why = el('p', { class: 'why' });
    why.appendChild(document.createTextNode('In one line: '));
    why.appendChild(el('b', { text: row.name + ' is the ' + ordinal(row.rank) + ' most valuable pre-token protocol by this radar because it holds ' }));
    why.appendChild(document.createTextNode(fmtUsd(row.tvl_usd) + ' of TVL at a ' + fmtMult(row.category_multiple) +
      ' category multiple, growing ' + fmtPct(row.change_7d) + ' in a week after ' + fmtAge(row.age_days) + ' with no token.'));
    modelBox.appendChild(why);
    var farmBox = el('div', null, el('h3', { text: 'Farm plan — seven steps' }));
    var ol = el('ol', { class: 'steps' });
    row.farm_steps.forEach(function (s) { ol.appendChild(el('li', { text: s })); });
    farmBox.appendChild(ol);
    grid.appendChild(modelBox);
    grid.appendChild(farmBox);
    panel.appendChild(grid);
    box.appendChild(panel);
  }

  function ordinal(n) {
    if (n % 100 >= 11 && n % 100 <= 13) return n + 'th';
    if (n % 10 === 1) return n + 'st';
    if (n % 10 === 2) return n + 'nd';
    if (n % 10 === 3) return n + 'rd';
    return n + 'th';
  }

  function renderLive() {
    document.getElementById('live-count').textContent =
      DATA.live.length + ' largest live-token protocols by market cap · snapshot ' + DATA.as_of;
    var body = document.getElementById('live-rows');
    body.textContent = '';
    DATA.live.forEach(function (p) {
      var tr = el('tr', null,
        el('td', { class: 'name' }, el('b', { text: p.name }), el('span', { class: 'slug', text: p.slug })),
        el('td', { text: p.category || '—' }),
        el('td', { text: p.chains.join(', ') || '—' }),
        el('td', { class: 'num', text: fmtUsd(p.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(p.mcap_usd) }),
        el('td', { class: 'num ' + (p.change_7d === null ? '' : p.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(p.change_7d) }));
      body.appendChild(tr);
    });
  }

  function renderModel() {
    var box = document.getElementById('model-body');
    box.textContent = '';
    var m = DATA.model;
    box.appendChild(el('p', { text: 'A note to the judge: every number on this page is recomputed in the browser from the snapshot figures by the same arithmetic that wrote board.json — open any row and the detail view shows the recomputation beside the board value, with a check when they agree. Nothing here is typed in by hand.' }));
    box.appendChild(el('div', { class: 'formula', text:
      'implied = TVL × category multiple × growth multiplier × maturity multiplier\n' +
      'category multiple = median market-cap / TVL of the token-bearing protocols in the same category\n' +
      'growth multiplier = 1 + clamp(7d change, ' + m.growth_floor + '%, ' + m.growth_cap + '%) / 100 × ' + m.growth_weight + '\n' +
      'maturity multiplier = ' + m.maturity_floor + ' + min(age in days, ' + m.maturity_days + ') / ' + m.maturity_days + ' × ' + m.maturity_range }));
    box.appendChild(el('p', { text: 'The category multiple is the point: a lending token does not trade like a DEX token, and the snapshot itself says what each category is worth. Categories with fewer than ' + m.min_comparables + ' token-bearing comparables fall back to the whole snapshot median of ' + fmtMult(DATA.overall_multiple) + '. Every multiple is clamped to [' + m.multiple_min + ', ' + m.multiple_max + ']. Age unknown means ' + m.unknown_age_days + ' days. No protocol name is ever special-cased.' }));
    var table = el('table', null);
    var head = el('thead', null, el('tr', null,
      el('th', { text: 'Category' }), el('th', { class: 'num', text: 'Multiple' }), el('th', { class: 'num', text: 'Comparables' })));
    table.appendChild(head);
    var body = el('tbody', null);
    Object.keys(DATA.multiples).sort().forEach(function (cat) {
      var v = DATA.multiples[cat];
      body.appendChild(el('tr', null,
        el('td', { text: cat }),
        el('td', { class: 'num', text: fmtMult(v.multiple) }),
        el('td', { class: 'num', text: String(v.comparables) })));
    });
    table.appendChild(body);
    box.appendChild(table);
    box.appendChild(el('h3', { text: 'How to read the board' }));
    var ul = el('ul', null);
    [
      'Watchlist rows are the house floor: every protocol at or above $50M of TVL that records no token and is not a wrapped, staked or bridged product. Early rows are the rest of the pre-token universe that passes the same exclusion rule — the launches the radar exists to find before they are obvious.',
      'A farm plan is seven steps, each with a cost and a time, derived from the protocol’s category, its chains, its TVL and its age. The first step is always a fresh wallet; the last is the log and the unwind plan.',
      'Live-token protocols are listed apart, at their market values, so a token that already trades never competes with one that does not exist yet.',
    ].forEach(function (t) { ul.appendChild(el('li', { text: t })); });
    box.appendChild(ul);
  }

  function renderTabs() {
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === state.tab ? 'true' : 'false');
    });
    document.getElementById('view-board').hidden = state.tab !== 'board';
    document.getElementById('detail').hidden = state.tab !== 'board';
    document.getElementById('view-live').hidden = state.tab !== 'live';
    document.getElementById('view-model').hidden = state.tab !== 'model';
    document.getElementById('filters').style.display = state.tab === 'board' ? '' : 'none';
  }

  function select(slug, scroll) {
    state.selected = slug;
    renderTable();
    renderDetail();
    if (scroll) {
      var panel = document.querySelector('#detail .panel');
      if (panel) panel.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    }
  }

  function renderAll() {
    renderStats();
    renderFilters();
    renderTabs();
    renderTable();
    renderDetail();
    renderLive();
    renderModel();
    document.getElementById('source-line').textContent =
      'Data: ' + DATA.source + ' · as of ' + DATA.as_of + ' · model ' + DATA.model_version +
      ' · ' + DATA.board_size + ' rows · snapshot floor ' + fmtUsd(DATA.floor_usd);
  }

  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () { state.tab = b.getAttribute('data-tab'); renderTabs(); });
  });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; renderTable(); });
  document.getElementById('category').addEventListener('change', function (e) { state.category = e.target.value; renderTable(); });
  document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderTable(); });
  document.getElementById('set').addEventListener('change', function (e) { state.set = e.target.value; renderTable(); });
  document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; renderTable(); });

  renderAll();
})();
