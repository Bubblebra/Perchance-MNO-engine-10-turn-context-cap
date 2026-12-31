// ==UserScript==
// @name         Perchance MNO - Standalone Capped Memory (Visible Mobile UI)
// @namespace    http://tampermonkey.net
// @version      1.3
// @description  Summarizes dropped turns past 10 into a 2500-char capped memory log with a mobile-safe UI.
// @match        *://perchance.org/*
// @match        *://*.perchance.org/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';
    const MAX_TURNS = 10, MAX_MEM = 2500;
    const topWin = (() => { try { return window.top.document ? window.top : window; } catch { return window; } })();
    const MEM_KEY = 'mno_mem_' + topWin.location.pathname;
    const HASH_KEY = 'mno_hash_' + topWin.location.pathname;

    let endpoint = null, headers = { 'Content-Type': 'application/json' }, template = null, busy = false;
    const getMem = () => topWin.localStorage.getItem(MEM_KEY) || '';
    const setMem = (t) => { topWin.localStorage.setItem(MEM_KEY, t.trim()); updateBadge(); };
    const getHashes = () => { try { return JSON.parse(topWin.localStorage.getItem(HASH_KEY) || '[]'); } catch { return []; } };
    const isGen = (u) => { const s = typeof u === 'string' ? u : (u?.url || ''); return s.includes('text-generation') || s.includes('/generate'); };
    const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h) + s.charCodeAt(i) | 0; return '' + h; };

    function initUI() {
        const doc = topWin.document;
        if (!doc?.body || doc.getElementById('mno-mem-btn')) return;
        const btn = doc.createElement('button');
        btn.id = 'mno-mem-btn';
        btn.style.cssText = 'position:fixed;top:52px;left:8px;background:rgba(15,23,42,0.88);color:#60a5fa;border:1px solid #3b82f6;font:11px monospace;padding:4px 8px;border-radius:6px;z-index:2147483647;opacity:0.85;';
        btn.onclick = openModal;
        doc.body.appendChild(btn);
        updateBadge();
    }

    function updateBadge(txt) {
        const btn = topWin.document?.getElementById('mno-mem-btn');
        if (btn) btn.textContent = txt || `Mem: ${getMem().length}/${MAX_MEM}c`;
    }

    function openModal() {
        const doc = topWin.document;
        if (!doc || doc.getElementById('mno-mem-modal')) return;
        const box = doc.createElement('div');
        box.id = 'mno-mem-modal';
        box.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100dvh;max-height:100%;box-sizing:border-box;background:rgba(0,0,0,0.92);z-index:2147483647;display:flex;flex-direction:column;padding:12px;font-family:monospace;overflow:hidden;';

        const ta = doc.createElement('textarea');
        ta.value = getMem();
        ta.placeholder = 'Memories from turns past #10 appear here...';
        ta.style.cssText = 'flex:1;min-height:0;width:100%;box-sizing:border-box;background:#111827;color:#f3f4f6;border:1px solid #374151;border-radius:6px;padding:10px;font-size:13px;resize:none;';

        const row = doc.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;margin-top:8px;flex-shrink:0;width:100%;box-sizing:border-box;';
        const mkBtn = (label, bg, fn) => { const b = doc.createElement('button'); b.textContent = label; b.style.cssText = `flex:1;padding:10px;background:${bg};color:#fff;border:none;border-radius:6px;font-weight:bold;`; b.onclick = fn; return b; };

        row.append(
            mkBtn('Save', '#2563eb', () => { setMem(ta.value.slice(0, MAX_MEM)); box.remove(); }),
            mkBtn('Clear', '#7f1d1d', () => { if (topWin.confirm('Clear memory?')) { setMem(''); topWin.localStorage.removeItem(HASH_KEY); box.remove(); } }),
            mkBtn('Close', '#374151', () => box.remove())
        );
        box.append(ta, row);
        doc.body.appendChild(box);
    }

    async function summarize(turn) {
        if (!endpoint || !template || busy) return;
        const h = hashStr(turn), hashes = getHashes();
        if (hashes.includes(h)) return;
        busy = true; updateBadge('Mem: saving...');
        try {
            const prompt = `Summarize key permanent facts or plot outcomes from this RPG turn in ONE concise bullet (max 18 words):\n\n${turn.slice(0, 2000)}\n\n-`;
            const body = JSON.parse(JSON.stringify(template));
            if (body.instruction !== undefined) body.instruction = prompt;
            if (body.prompt !== undefined) body.prompt = prompt;
            if (Array.isArray(body.messages)) body.messages = [{ role: 'user', content: prompt }];
            if (body.startWith !== undefined) body.startWith = '-';

            const raw = await (await origFetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) })).text();
            let line = '';
            try { const j = JSON.parse(raw); line = (j.text || j.output || j.result || j.choices?.[0]?.message?.content || '').trim(); } catch { line = raw.trim(); }
            line = line.split('\n')[0].replace(/^[-•*]\s*/, '').trim();

            if (line.length > 5) {
                hashes.push(h); if (hashes.length > 200) hashes.shift();
                topWin.localStorage.setItem(HASH_KEY, JSON.stringify(hashes));
                let next = getMem() ? `${getMem()}\n- ${line}` : `- ${line}`;
                while (next.length > MAX_MEM && next.includes('\n')) next = next.slice(next.indexOf('\n') + 1);
                setMem(next.slice(-MAX_MEM));
            }
        } catch {} finally { busy = false; updateBadge(); }
    }

    function process(str, url, hdrs) {
        if (typeof str !== 'string' || str.length < 500) return str;
        try {
            const p = JSON.parse(str);
            if (p._memJob) { delete p._memJob; return JSON.stringify(p); }
            if (typeof p.startWith === 'string' && p.startWith.trim().startsWith('{')) return str;

            endpoint = typeof url === 'string' ? url : (url?.url || endpoint);
            if (hdrs) headers = hdrs;
            template = JSON.parse(str); template._memJob = true;

            const k = p.prompt ? 'prompt' : (p.instruction ? 'instruction' : null);
            if (!k || typeof p[k] !== 'string') return str;
            const parts = p[k].split(/(?=\[Logic Check:\s*Persona\s*T\d)/g);
            if (parts.length > MAX_TURNS + 1) setTimeout(() => summarize(parts[1]), 4000);
            if (getMem()) { p[k] = parts[0] + `\n\n[STORY MEMORY]\n${getMem()}\n\n` + parts.slice(1).join(''); return JSON.stringify(p); }
            return str;
        } catch { return str; }
    }

    const origFetch = window.fetch;
    window.fetch = function (r, c) { initUI(); if (c?.body && isGen(r)) c.body = process(c.body, r, c.headers); return origFetch.apply(this, arguments); };
    const origOpen = XMLHttpRequest.prototype.open, origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) { this._mUrl = isGen(u) ? u : null; return origOpen.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function (b) { initUI(); if (this._mUrl && b) b = process(b, this._mUrl, null); return origSend.call(this, b); };
    if (window === topWin) { window.addEventListener('DOMContentLoaded', initUI); setTimeout(initUI, 1500); }
})();
