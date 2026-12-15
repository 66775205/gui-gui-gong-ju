/* ============================================================
   野路指南 · 会员 / 变现模块 v1
   - 会员：本地离线校验兑换码（无后端）。兑换码由「发码工具.html」生成
   - 会员权益：选饵方案 3 → 5 个；钓获记录与统计（本机保存）
   - 带货：给拟饵卡片、选饵结果自动挂「同款」链接，配置在 goods.json
   改动定价 / 联系方式 / 开通方式：只改下面 CFG 即可
   ============================================================ */
(function () {
  'use strict';

  /* ============ 配置（按需修改） ============ */
  var CFG = {
    /* 兑换码密钥：必须和「发货工具-不要上传/发码工具.html」里的一致 */
    secret: 'yl-2026-8f3a9d2c6b1e4f70a5c8',
    storeKey: 'yl_pro_v1',
    catchKey: 'yl_catches_v1',

    /* 售卖方式：填你在页面上展示的联系方式 / 下单链接 / 收款码图片（图片放网站根目录） */
    contactWechat: 'tUpA0_0',    // 你的微信号
    contactNote: '扫码付款后加微信，备注“会员”，发你兑换码。', // 付款后提示
    payQr: './pay-qr.png',       // 收款码图片
    xianyuUrl: '',               // 例如 'https://m.tb.cn/xxxx'

    prices: [
      { label: '月卡', days: 30,   price: '0.01 元' },
      { label: '年卡', days: 365,  price: '0.1 元' },
      { label: '永久', days: 36500, price: '0.5 元' }
    ],

    goodsUrl: './goods.json',                       // 带货配置
    searchPrefix: 'https://s.taobao.com/search?q='  // 没配联盟链接时的同款搜索
  };

  /* ============ SHA-256（纯 JS，同步） ============ */
  function sha256hex(str) {
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) { bytes.push(c); }
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63)); }
      else {
        i++;
        var c2 = str.charCodeAt(i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      }
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) { bytes.push(0); }
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < bytes.length; off += 64) {
      var w = new Array(64);
      for (var t = 0; t < 16; t++) {
        w[t] = ((bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var hex = '';
    for (var k = 0; k < 8; k++) { hex += ('00000000' + H[k].toString(16)).slice(-8); }
    return hex;
  }

  /* ============ 兑换码 ============ */
  function fmtDate(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function todayLocal() {
    var p = function (n) { return String(n).padStart(2, '0'); };
    var d = new Date();
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function verify(raw) {
    var code = String(raw || '').trim().toUpperCase().replace(/[\s_]+/g, '-');
    var m = /^YL-(\d{8})-([A-Z0-9]{4})-([0-9A-F]{8})$/.exec(code);
    if (!m) { return { ok: false, msg: '格式不对，正确格式：YL-日期-序列号-校验码' }; }
    var d = m[1], sn = m[2], sig = m[3];
    var expect = sha256hex(CFG.secret + '|' + d + '|' + sn).slice(0, 8).toUpperCase();
    if (expect !== sig) { return { ok: false, msg: '兑换码无效，请检查是否输入完整' }; }
    var y = +d.slice(0, 4), mo = +d.slice(4, 6), day = +d.slice(6, 8);
    var exp = new Date(y, mo - 1, day, 23, 59, 59, 999);
    if (isNaN(exp.getTime())) { return { ok: false, msg: '兑换码日期无效' }; }
    return { ok: true, code: code, exp: exp, expired: Date.now() > exp.getTime() };
  }

  function getState() {
    var raw = null;
    try { raw = localStorage.getItem(CFG.storeKey); } catch (e) { return null; }
    if (!raw) { return null; }
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  function setState(s) {
    try { localStorage.setItem(CFG.storeKey, JSON.stringify(s)); } catch (e) {}
  }
  function proInfo() {
    var s = getState();
    if (!s || !s.code) { return null; }
    var v = verify(s.code);
    if (!v.ok || v.expired) { return null; }
    return v;
  }
  function isPro() { return !!proInfo(); }

  /* ============ 元素 ============ */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* ============ 弹窗骨架 ============ */
  function buildPanel() {
    var mask = document.createElement('div');
    mask.className = 'pro-mask';
    mask.id = 'proMask';
    mask.hidden = true;
    mask.innerHTML =
      '<section class="pro-panel" role="dialog" aria-modal="true" aria-label="野路会员">' +
        '<header class="pro-head">' +
          '<div><span class="pro-eyebrow">YELU MEMBERSHIP</span><h3>野路会员</h3></div>' +
          '<button type="button" class="pro-close" id="proClose" aria-label="关闭">✕</button>' +
        '</header>' +
        '<div class="pro-body">' +
          '<p class="pro-lead" id="proLead"></p>' +
          '<div class="pro-benefits">' +
            '<div class="pro-col"><b>免费可用</b><ul><li>3 个选饵方案</li><li>拟饵 / 鱼种 / 钓组图鉴</li><li>钓点地图与天气潮汐</li></ul></div>' +
            '<div class="pro-col pro-col-on"><b>会员解锁</b><ul><li>选饵方案扩展到 5 个备选</li><li>钓获记录与统计（本机保存）</li><li>后续新功能优先体验</li></ul></div>' +
          '</div>' +
          '<h4 class="pro-h">开通方式</h4>' +
          '<div class="pro-pay" id="proPay"></div>' +
          '<h4 class="pro-h">兑换码</h4>' +
          '<div class="pro-redeem">' +
            '<input id="proCode" type="text" autocomplete="off" spellcheck="false" placeholder="YL-20271231-AB12-1A2B3C4D">' +
            '<button type="button" class="pro-btn" id="proRedeem">激活</button>' +
          '</div>' +
          '<p class="pro-msg" id="proMsg"></p>' +
          '<div id="proCatchWrap" hidden>' +
            '<h4 class="pro-h">钓获记录</h4>' +
            '<div class="pro-catch-form">' +
              '<input id="cDate" type="date">' +
              '<input id="cFish" type="text" placeholder="鱼种，例如：翘嘴">' +
              '<input id="cSize" type="number" step="0.1" placeholder="长度 cm（可选）">' +
              '<input id="cLure" type="text" placeholder="用饵（可选）">' +
              '<input id="cSpot" type="text" placeholder="钓点（可选）">' +
              '<input id="cNote" type="text" placeholder="备注（可选）">' +
              '<button type="button" class="pro-btn" id="cAdd">记一笔</button>' +
            '</div>' +
            '<div class="pro-catch-stats" id="cStats"></div>' +
            '<div class="pro-catch-list" id="cList"></div>' +
            '<button type="button" class="pro-link" id="cExport">导出 JSON 备份</button>' +
          '</div>' +
          '<p class="pro-fine">兑换码保存在本机浏览器，清缓存或换设备后重新输入同一码即可。虚拟商品，开通后不支持无理由退款，请先体验免费功能。价格与联系方式以本页为准。</p>' +
        '</div>' +
      '</section>';
    document.body.appendChild(mask);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pro-entry';
    btn.id = 'proEntry';
    btn.textContent = '会员';
    var actions = $('.top-actions');
    if (actions) { actions.insertBefore(btn, actions.firstChild); }
    return { mask: mask, btn: btn };
  }

  /* ============ 渲染 ============ */
  function renderPay() {
    var pay = $('#proPay');
    if (!pay) { return; }
    var html = '<div class="pro-prices">';
    CFG.prices.forEach(function (p) {
      html += '<div class="pro-price"><span class="pro-price-label">' + p.label + '</span>' +
        '<b class="pro-price-num">' + p.price + '</b>' +
        '<span class="pro-price-days">' + (p.days >= 36500 ? '一次购买' : p.days + ' 天') + '</span></div>';
    });
    html += '</div>';
    var lines = [];
    if (CFG.contactWechat) { lines.push('<p>微信：<b>' + CFG.contactWechat + '</b></p>'); }
    if (CFG.contactNote) { lines.push('<p>' + CFG.contactNote + '</p>'); }
    if (CFG.xianyuUrl) { lines.push('<p><a class="pro-link" href="' + CFG.xianyuUrl + '" target="_blank" rel="noopener">去闲鱼下单 →</a></p>'); }
    if (CFG.payQr) {
      lines.push('<p><img class="pro-qr" src="' + CFG.payQr + '" alt="收款码"></p>');
    } else {
      lines.push('<div class="pro-qr-slot"><span class="pro-qr-slot-tag">收款码</span>' +
        '<b>这里会显示你的微信/支付宝收款码</b>' +
        '<i>把收款码图片保存为 pay-qr.png 放进「网站」文件夹；然后在 pro.js 顶部的 CFG 里把 payQr 改成 ./pay-qr.png</i></div>');
    }
    if (!CFG.contactWechat && !CFG.xianyuUrl) {
      lines.push('<p class="pro-warn">还没填微信号/闲鱼链接：买家扫码付款后没有联系方式领兑换码。请编辑 pro.js 顶部 CFG 的 contactWechat 或 xianyuUrl。</p>');
    }
    html += lines.join('');
    pay.innerHTML = html;
  }

  function renderLead() {
    var lead = $('#proLead');
    if (!lead) { return; }
    var info = proInfo();
    if (info) {
      lead.innerHTML = '<b>已开通</b> · 有效期至 ' + fmtDate(info.exp) + '（兑换码：' + info.code + '）';
      lead.className = 'pro-lead pro-lead-on';
    } else {
      var s = getState();
      if (s && s.code) {
        var v = verify(s.code);
        lead.textContent = v.ok ? '兑换码已过期（' + fmtDate(v.exp) + '），续费后输入新兑换码即可恢复。' : '兑换码无效，请重新输入。';
      } else {
        lead.textContent = '9.9 元起，一次开通，支持作者持续更新。选饵更全，还能记录每一次钓获。';
      }
      lead.className = 'pro-lead';
    }
  }
  function renderPro(p) {
    var info = proInfo();
    var b = $('#proEntry');
    if (b) { b.classList.toggle('is-pro', !!info); b.textContent = info ? '会员 · 已开通' : '会员'; }
    var wrap = $('#proCatchWrap');
    if (wrap) { wrap.hidden = !info; }
    renderLead();
    if (info) { renderCatches(); }
  }
  function openPanel() {
    var mask = $('#proMask');
    if (!mask) { return; }
    mask.hidden = false;
    document.body.classList.add('pro-open');
    renderPay(); renderPro();
    setTimeout(function () { var i = $('#proCode'); if (i) { i.focus(); } }, 30);
  }
  function closePanel() {
    var mask = $('#proMask');
    if (!mask) { return; }
    mask.hidden = true;
    document.body.classList.remove('pro-open');
  }

  /* ============ 兑换码激活 ============ */
  function redeem() {
    var input = $('#proCode'), msg = $('#proMsg');
    if (!input) { return; }
    var v = verify(input.value);
    if (!v.ok) { msg.textContent = v.msg; msg.className = 'pro-msg pro-msg-err'; return; }
    if (v.expired) { msg.textContent = '这个兑换码已过期（' + fmtDate(v.exp) + '）'; msg.className = 'pro-msg pro-msg-err'; return; }
    setState({ code: v.code });
    msg.textContent = '激活成功，有效期至 ' + fmtDate(v.exp) + '。谢谢支持！';
    msg.className = 'pro-msg pro-msg-ok';
    input.value = '';
    renderPro();
    if (typeof window.recommend === 'function') { try { window.recommend(); } catch (e) {} }
  }

  /* ============ 钓获记录（会员） ============ */
  function getCatches() {
    var raw = null;
    try { raw = localStorage.getItem(CFG.catchKey); } catch (e) { return []; }
    if (!raw) { return []; }
    try { var a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function setCatches(a) {
    try { localStorage.setItem(CFG.catchKey, JSON.stringify(a)); } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]);
    });
  }
  function renderCatches() {
    var list = $('#cList'), stats = $('#cStats');
    if (!list) { return; }
    var arr = getCatches();
    if (!arr.length) {
      list.innerHTML = '<p class="pro-empty">还没有记录。下次起鱼后点「记一笔」。</p>';
      if (stats) { stats.textContent = ''; }
      return;
    }
    var total = arr.length, biggest = 0, month = 0;
    var now = new Date(), ym = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    var species = {};
    arr.forEach(function (c) {
      var n = parseFloat(c.size);
      if (Number.isFinite(n) && n > biggest) { biggest = n; }
      if (String(c.date || '').slice(0, 7) === ym) { month++; }
      if (c.fish) { species[c.fish] = (species[c.fish] || 0) + 1; }
    });
    var top = Object.keys(species).sort(function (a, b) { return species[b] - species[a]; })[0] || '—';
    if (stats) {
      stats.innerHTML = '<span>共 <b>' + total + '</b> 条</span><span>本月 <b>' + month + '</b> 条</span>' +
        (biggest ? '<span>最大 <b>' + biggest + '</b> cm</span>' : '') +
        '<span>最常钓到 <b>' + esc(top) + '</b></span>';
    }
    list.innerHTML = arr.slice().reverse().map(function (c, idx) {
      return '<div class="catch-row">' +
        '<span class="catch-date">' + esc(c.date || '') + '</span>' +
        '<span class="catch-main">' + esc(c.fish || '未知鱼') + (c.size ? ' · ' + esc(c.size) + ' cm' : '') + '</span>' +
        '<span class="catch-meta">' + [c.lure ? '饵：' + esc(c.lure) : '', c.spot ? '点：' + esc(c.spot) : '', c.note ? esc(c.note) : ''].filter(Boolean).join(' / ') + '</span>' +
        '<button type="button" class="catch-del" data-i="' + (arr.length - 1 - idx) + '" aria-label="删除">删</button>' +
      '</div>';
    }).join('');
  }
  function addCatch() {
    var get = function (id) { var el = $('#' + id); return el ? el.value.trim() : ''; };
    var fish = get('cFish');
    if (!fish) { var m = $('#proMsg'); if (m) { m.textContent = '请先填鱼种'; m.className = 'pro-msg pro-msg-err'; } return; }
    var dateEl = $('#cDate');
    var date = (dateEl && dateEl.value) ? dateEl.value : todayLocal();
    var arr = getCatches();
    arr.push({ date: date, fish: fish, size: get('cSize'), lure: get('cLure'), spot: get('cSpot'), note: get('cNote') });
    setCatches(arr);
    ['cFish', 'cSize', 'cLure', 'cSpot', 'cNote'].forEach(function (id) { var el = $('#' + id); if (el) { el.value = ''; } });
    renderCatches();
  }
  function exportCatches() {
    if (!isPro()) { return; }
    var blob = new Blob([JSON.stringify(getCatches(), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '路亚钓获记录.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
  }

  /* ============ 带货（同款链接） ============ */
  var goods = null;
  function loadGoods() {
    if (typeof fetch !== 'function') { return; }
    fetch(CFG.goodsUrl).then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
      if (g) { goods = g; decorateAll(); }
    }).catch(function () {});
  }
  function decorateAll() {
    if (goods && typeof lures !== 'undefined') {
      var byName = {};
      lures.forEach(function (l) { byName[l.name] = l; });
      var cards = $$('#lureGrid .library-card, #results .result-card');
      cards.forEach(function (card) {
      if (card.getAttribute('data-goods') === '1') { return; }
      var h3 = card.querySelector('h3');
      if (!h3) { return; }
      var lure = byName[h3.textContent.trim()];
      if (!lure) { return; }
      var item = (goods.items && goods.items[lure.id]) || {};
      var url = item.url || '';
      var label = item.label || lure.name;
      var href = url || (goods.searchPrefix || CFG.searchPrefix) + encodeURIComponent(label + ' 路亚');
      var wrap = document.createElement('div');
      wrap.className = 'pro-goods';
      wrap.innerHTML = '<a class="pro-goods-link" href="' + esc(href) + '" target="_blank" rel="nofollow sponsored noopener">' +
        (url ? '🛒 看同款' : '🔍 搜同款') + '</a>' +
        (url ? '<span class="pro-goods-ad">推广</span>' : '') +
        (item.hint ? '<span class="pro-goods-hint">' + esc(item.hint) + '</span>' : '');
      card.appendChild(wrap);
        card.setAttribute('data-goods', '1');
      });
    }
    /* 选饵结果：未开通时追加一个会员提示 */
    var res = $('#results');
    if (res) {
      var has = !!res.querySelector('.pro-upsell');
      if (!isPro() && res.querySelector('.result-card')) {
        if (!has) {
          var up = document.createElement('div');
          up.className = 'pro-upsell';
          up.innerHTML = '<span>还有第 4、5 个备选方案</span><button type="button" class="pro-btn pro-btn-sm">会员解锁</button>';
          up.querySelector('button').addEventListener('click', openPanel);
          res.appendChild(up);
        }
      } else if (has) {
        var old = res.querySelector('.pro-upsell');
        if (old) { old.remove(); }
      }
    }
  }

  /* ============ 初始化 ============ */
  function init() {
    var ui = buildPanel();
    renderPay();
    ui.btn.addEventListener('click', openPanel);
    $('#proClose').addEventListener('click', closePanel);
    ui.mask.addEventListener('click', function (e) { if (e.target === ui.mask) { closePanel(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePanel(); } });
    $('#proRedeem').addEventListener('click', redeem);
    $('#proCode').addEventListener('keydown', function (e) { if (e.key === 'Enter') { redeem(); } });
    $('#cAdd').addEventListener('click', addCatch);
    $('#cExport').addEventListener('click', exportCatches);
    var dateEl = $('#cDate');
    if (dateEl) { dateEl.value = todayLocal(); }
    $('#cList').addEventListener('click', function (e) {
      var b = e.target.closest('.catch-del');
      if (!b) { return; }
      var i = +b.dataset.i;
      if (!Number.isFinite(i)) { return; }
      var arr = getCatches();
      arr.splice(i, 1);
      setCatches(arr);
      renderCatches();
    });
    renderPro();
    loadGoods();

    /* 列表 / 选饵结果变化时重新挂带货链接与会员提示 */
    ['lureGrid', 'results'].forEach(function (id) {
      var el = $('#' + id);
      if (el && window.MutationObserver) {
        new MutationObserver(function () { decorateAll(); }).observe(el, { childList: true, subtree: true });
      }
    });
    decorateAll();
    /* 已激活会员：页面加载时 app.js 先于本模块执行，这里重新算一次，选饵方案才会是 5 个 */
    if (isPro() && typeof window.recommend === 'function') {
      try { window.recommend(); } catch (e) {}
    }
    /* 直达会员页：index.html?pro=1 或 index.html#pro 自动打开会员面板 */
    try {
      if (/[?&]pro(=|&|$)/.test(location.search) || (location.hash || '').toLowerCase() === '#pro') { openPanel(); }
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.Pro = {
    isPro: isPro,
    open: openPanel,
    verify: verify
  };
})();
