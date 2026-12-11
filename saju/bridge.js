// 사주 카드 공방 휴대폰 판: 해석은 주역 앱과 같은 Cloudflare 워커에서 받는다.
// 열쇠(API 키)는 워커 안에만 있고, 이 파일에는 없다.
(function () {
  var WORKER = 'https://korea-oracle.hwangko.workers.dev';
  function fail(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  // 답에서 JSON만 꺼낸다: ``` 울타리, 앞뒤 말, 끝에 붙은 쉼표를 견딘다.
  function parseLoose(t) {
    var s = String(t || '').replace(/^﻿/, '').trim();
    var fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) s = fence[1].trim();
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) throw fail('invalid_json');
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); }
    catch (e) { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); }
  }

  var sample = {
    json: async function (prompt, opts) {
      opts = opts || {};
      var res, data;
      try {
        res = await fetch(WORKER, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: prompt }),
          signal: opts.signal
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw fail('cancelled');
        throw fail('worker_down');
      }
      try { data = await res.json(); } catch (e) { data = null; }
      if (res.status === 429) throw fail('rate_limited');
      if (!res.ok || !data) throw fail('worker_down', data && data.error);
      if (data.error) throw fail('upstream_error', String(data.error));
      var text = String(data.text || '');
      if (opts.onText) { try { opts.onText({ text: text }); } catch (e) {} }
      try { return parseLoose(text); } catch (e) { throw fail('invalid_json'); }
    }
  };

  var downloads = {
    save: async function (o) {
      var blob = new Blob([o.data], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = o.filename || '사주 읽기 카드.html';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.parentNode && a.parentNode.removeChild(a); }, 2000);
    }
  };

  window.claude = {
    use: function (name) {
      return Promise.resolve(name === 'sample' ? sample : name === 'downloads' ? downloads : null);
    }
  };
})();
