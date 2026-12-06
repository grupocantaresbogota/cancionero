/* Imita google.script.run con fetch hacia Apps Script. Se carga antes que la aplicación. */
(function () {
  'use strict';
  var API = String(window.CANTARES_API || '').trim();
  var LETRAS = '4.14';
  var LISTA = ['usuarios', 'entrar', 'visita', 'letras', 'leer', 'escribir', 'versiones', 'historial', 'respaldoEstado', 'respaldoAhora', 'pinesEstado', 'fijarPin', 'exigirPin'];
  function pedir(fn, args) {
    if (!API) return Promise.reject(new Error('Falta la dirección del servidor en config.js.'));
    return fetch(API, {
      method: 'POST', redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args })
    }).then(function (r) { if (!r.ok) throw 0; return r.json(); }, function () { throw 0; })
      .catch(function () { throw new Error('No hay conexión con el servidor.'); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error(String((d && d.error) || 'Respuesta no válida.').replace(/^(Error|Exception):\s*/, ''));
        return d.r;
      });
  }
  function llamar(fn, args) {
    if (fn === 'pantallaLetras') return fetch('letras.html', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('No hay conexión con el servidor.'); return r.text(); }, function () { throw new Error('No hay conexión con el servidor.'); });
    if (fn === 'versiones') return pedir(fn, args).then(function (v) { v.letras = LETRAS; v.sobrante = false; return v; });
    if (LISTA.indexOf(fn) < 0) return Promise.reject(new Error('Función no disponible.'));
    return pedir(fn, args);
  }
  function corredor(ok, no) {
    return new Proxy({}, { get: function (_, n) {
      if (n === 'withSuccessHandler') return function (f) { return corredor(f, no); };
      if (n === 'withFailureHandler') return function (f) { return corredor(ok, f); };
      return function () {
        llamar(String(n), Array.prototype.slice.call(arguments)).then(function (r) { if (ok) ok(r); }, function (e) { if (no) no(e); else console.error(e); });
      };
    } });
  }
  window.google = { script: { get run() { return corredor(); } } };
})();
/* Instalación y uso sin señal */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
