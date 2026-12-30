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
