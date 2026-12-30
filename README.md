# Perchance MNO — 10-Turn Context Cap (Keep Images & Memories)

Perchance's MNO RPG engine caps input context at ~7,000 tokens. On complex worlds with lots of trackers and rules, long sessions (15+ turns) can cause context overflow and rule drift.

This lightweight userscript trims raw chat history older than 10 turns from the background AI prompt while keeping:
* **100% of your on-screen text and generated images** (nothing is deleted from your scrollback)
* **All world rules, trackers, and MNO auto-memories** intact
* **Zero lag** on image generation

---

### How to Install

#### Step 1: Get a Userscript Manager
* **Desktop (Chrome / Edge / Firefox / Brave):** Install the free [Tampermonkey](https://tampermonkey.net) extension.
* **Android:** Chrome on Android does not support extensions. Download [Firefox for Android](https://google.com), tap **⋮ (Menu) → Extensions**, and install **Tampermonkey**.

#### Step 2: Install the Script
* **1-Click Install:** If you created `mno-context-cap.user.js` in this repo, click its **Raw** link here: `[👉 Install Userscript](https://raw.githubusercontent.com/Bubblebra/Perchance-MNO-engine-10-turn-context-cap/refs/heads/main/mno-context-cap.user.js)`
* **Manual Install:** Open Tampermonkey → **Create a new script** (`+`), paste the code below, and press **Save**.

// ==UserScript==
// @name         Perchance MNO - Fast Text-Only Context Cap
// @namespace    http://tampermonkey.net
// @version      3.1
// @description  Trims only text-generation requests past 10 turns with a lightweight status tag.
// @match        *://perchance.org/*
// @match        *://*.perchance.org/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const MAX_TURNS = 10;

    function updateTag(text) {
        if (!document.body) return;
        let tag = document.getElementById('mno-cap-tag');
        if (!tag) {
            tag = document.createElement('div');
            tag.id = 'mno-cap-tag';
            tag.style.cssText = 'position:fixed;bottom:6px;right:6px;background:rgba(0,0,0,0.75);color:#4ade80;font:10px monospace;padding:3px 6px;border-radius:4px;z-index:999999;pointer-events:none;';
            document.body.appendChild(tag);
        }
        tag.textContent = text;
    }

    function isTextGenUrl(url) {
        if (!url) return false;
        const u = typeof url === 'string' ? url : (url.url || '');
        return u.includes('text-generation') || u.includes('/generate');
    }

    function trimBodyString(bodyStr) {
        if (typeof bodyStr !== 'string' || bodyStr.length < 2000) return bodyStr;
        try {
            const payload = JSON.parse(bodyStr);
            let modified = false;
            let totalTurns = 0;

            if (Array.isArray(payload.messages)) {
                const systemMsgs = payload.messages.filter(m => m.role === 'system');
                const chatMsgs = payload.messages.filter(m => m.role !== 'system');
                totalTurns = chatMsgs.length;
                if (chatMsgs.length > MAX_TURNS) {
                    payload.messages = [...systemMsgs, ...chatMsgs.slice(-MAX_TURNS)];
                    modified = true;
                }
            }

            const field = payload.prompt ? 'prompt' : (payload.instruction ? 'instruction' : null);
            if (field && typeof payload[field] === 'string') {
                const parts = payload[field].split(/(?=\[Logic Check:)/g);
                totalTurns = Math.max(0, parts.length - 1);
                if (parts.length > MAX_TURNS + 1) {
                    payload[field] = parts[0] + parts.slice(-MAX_TURNS).join('');
                    modified = true;
                }
            }

            if (totalTurns > 0) {
                updateTag(modified ? `Cap: ${MAX_TURNS}/${totalTurns} turns` : `Cap: ${totalTurns}/${MAX_TURNS} turns`);
            }

            return modified ? JSON.stringify(payload) : bodyStr;
        } catch (e) {
            return bodyStr;
        }
    }

    const origFetch = window.fetch;
    window.fetch = function (resource, config) {
        if (config && config.body && isTextGenUrl(resource)) {
            config.body = trimBodyString(config.body);
        }
        return origFetch.apply(this, arguments);
    };

    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
        this._isTextGen = isTextGenUrl(url);
        return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function (body) {
        if (this._isTextGen && body) {
            body = trimBodyString(body);
        }
        return origSend.call(this, body);
    };
})();
