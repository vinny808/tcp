/* v113: light password screen. Keeps casual visitors out; it is not real security (the code is public).
   The passphrase itself is not stored here, only its SHA-256 hash. Once unlocked, a device stays unlocked.
   To change the passphrase: put the SHA-256 of "tcp-medrec:" + new passphrase (lower case) in GATE_HASH. */
(function () {
  var GATE_HASH = "5b0a82c7fd14ba0bf9dd008febba7e6fca29e04c040bb5c8184fd5aef5057192";
  var KEY = "tcp-gate";
  var ok = false;
  try { ok = localStorage.getItem(KEY) === GATE_HASH; } catch (e) { ok = false; }
  try { if (!ok && sessionStorage.getItem(KEY) === GATE_HASH) ok = true; } catch (e) {}
  if (ok) return;
  var root = document.documentElement;
  root.classList.add("tcp-locked");
  var style = document.createElement("style");
  style.textContent = "html.tcp-locked body>*:not(#tcp-gate){display:none!important}"
    + "#tcp-gate{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#16305a;z-index:2147483647;font:16px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}"
    + "#tcp-gate form{background:#fff;color:#16213a;padding:28px 26px;border-radius:14px;width:min(360px,88vw);box-shadow:0 10px 40px rgba(0,0,0,.3)}"
    + "#tcp-gate h1{font-size:20px;margin:0 0 6px}#tcp-gate p{margin:0 0 14px;color:#4a5570;font-size:14px}"
    + "#tcp-gate input{width:100%;box-sizing:border-box;font-size:17px;padding:10px 12px;border:1.5px solid #9aa5bd;border-radius:8px}"
    + "#tcp-gate button{margin-top:12px;width:100%;font-size:16px;font-weight:600;padding:11px;border:0;border-radius:8px;background:#0f766e;color:#fff;cursor:pointer}"
    + "#tcp-gate .err{color:#b42318;font-size:14px;min-height:20px;margin:8px 0 0}";
  document.head.appendChild(style);
  function hash(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  }
  function show() {
    if (document.getElementById("tcp-gate")) return;
    var wrap = document.createElement("div");
    wrap.id = "tcp-gate";
    wrap.innerHTML = '<form autocomplete="off"><h1>Discharge Med Rec</h1><p>Enter the passphrase. This device will remember it.</p>'
      + '<input id="tcp-gate-pass" type="password" autocomplete="current-password" aria-label="Passphrase" autofocus>'
      + '<button type="submit">Unlock</button><div class="err" role="alert"></div></form>';
    document.body.appendChild(wrap);
    var form = wrap.querySelector("form");
    var input = wrap.querySelector("input");
    var err = wrap.querySelector(".err");
    input.focus();
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!window.crypto || !crypto.subtle) { err.textContent = "This browser cannot check the passphrase here. Open the site over https."; return; }
      hash("tcp-medrec:" + input.value.trim().toLowerCase()).then(function (h) {
        if (h !== GATE_HASH) { err.textContent = "That passphrase is not right."; input.select(); return; }
        try { localStorage.setItem(KEY, h); } catch (e) { try { sessionStorage.setItem(KEY, h); } catch (e2) {} }
        root.classList.remove("tcp-locked");
        wrap.remove();
        document.dispatchEvent(new CustomEvent("tcp-unlocked"));
      });
    });
  }
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
})();
