/* Puente del cancionero publicado: imita google.script.run y habla por fetch con la API de Apps Script */
(function () {
  'use strict';
  var API = String(window.CANTARES_API || '').trim();
  var CLAVE = 'cantares_pub_sesion';
  function leer() {
    var donde = [window.sessionStorage, window.localStorage];
    for (var i = 0; i < 2; i++) {
      try { var s = JSON.parse(donde[i].getItem(CLAVE)); if (s && s.token && s.api === API) return s; } catch (e) {}
    }
    return null;
  }
  function guardar(s, recordar) {
    try { sessionStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE); } catch (e) {}
    if (s) try { (recordar ? localStorage : sessionStorage).setItem(CLAVE, JSON.stringify(s)); } catch (e) {}
  }
  var sesion = leer();
  var quien = sesion ? { admin: sesion.rol === 'admin', nombre: sesion.rol === 'admin' ? '' : sesion.nombre } : { admin: false, nombre: '' };
  window.CANTARES = quien;

  function llamar(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (!API) return Promise.reject(new Error('Falta la dirección del servidor en config.js.'));
    return fetch(API, {
      method: 'POST', redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: fn, args: args })
    }).then(function (r) {
      if (!r.ok) throw new Error('http');
      return r.json();
    }).catch(function () {
      throw new Error('No hay conexión con el servidor.');
    }).then(function (d) {
      if (!d || !d.ok) throw new Error(String((d && d.error) || 'Respuesta no válida.').replace(/^(Error|Exception):\s*/, ''));
      return d.r;
    });
  }
  var vencio = function (e) { return /SESION/.test(String(e && e.message)); };

  var NOMBRES = ['getAll', 'saveAll', 'roomPush', 'roomPull', 'stemsLista', 'stemsPista', 'stemsEstado', 'stemsGuardar'];
  function corredor(ok, no) {
    var o = {
      withSuccessHandler: function (f) { return corredor(f, no); },
      withFailureHandler: function (f) { return corredor(ok, f); }
    };
    NOMBRES.forEach(function (nombre) {
      o[nombre] = function () {
        if (!sesion) return; /* sin ingreso no se pide nada */
        var args = Array.prototype.slice.call(arguments);
        llamar('letras', sesion.token, nombre, args).then(
          function (r) { if (ok) ok(r); },
          function (e) { if (vencio(e)) pedirIngreso('Tu sesión terminó. Vuelve a ingresar.'); if (no) no(e); });
      };
    });
    return o;
  }
  window.google = { script: { get run() { return corredor(); } } };

  /* ---------- ingreso mínimo (el definitivo llega en la etapa 2) ---------- */
  function el(tag, props) {
    var e = Object.assign(document.createElement(tag), props || {});
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) e.append(arguments[i]);
    return e;
  }
  function salir() { guardar(null); location.reload(); }
  function pedirIngreso(nota) {
    if (document.getElementById('ingreso')) return;
    var esAdmin = false;
    var titulo = el('h2', { textContent: 'Ingreso de integrantes' });
    var lista = el('select', { id: 'usuario', disabled: true }, el('option', { value: '', textContent: 'Cargando nombres…' }));
    var fila = el('label', null, 'Usuario', lista);
    var clave = el('input', { id: 'clave', type: 'password', required: true, autocomplete: 'current-password', autocapitalize: 'none' });
    var recordar = el('input', { id: 'recordar', type: 'checkbox', checked: true });
    var error = el('p', { className: 'ing-error', textContent: nota || '' }); error.setAttribute('role', 'alert');
    var boton = el('button', { type: 'submit', className: 'ing-entrar', textContent: 'Entrar' });
    var cambio = el('button', { type: 'button', className: 'ing-cambio', textContent: 'Administrador' });
    cambio.onclick = function () {
      esAdmin = !esAdmin; fila.hidden = esAdmin; recordar.checked = !esAdmin; clave.value = ''; error.textContent = '';
      titulo.textContent = esAdmin ? 'Acceso administrador' : 'Ingreso de integrantes';
      cambio.textContent = esAdmin ? 'Volver' : 'Administrador';
    };
    var form = el('form', null, el('h1', { textContent: 'Grupo Cantares' }), titulo, fila, el('label', null, 'Clave', clave),
      el('label', { className: 'ing-check' }, recordar, 'Recordarme en este dispositivo'), error, boton, cambio);
    var capa = el('div', { id: 'ingreso' }, form);
    form.onsubmit = function (ev) {
      ev.preventDefault();
      if (!esAdmin && !lista.value) { error.textContent = 'Elige tu nombre.'; return; }
      boton.disabled = true; boton.textContent = 'Entrando…'; error.textContent = '';
      llamar('entrar', esAdmin ? 'admin' : 'grupo', clave.value, esAdmin ? null : lista.value).then(function (s) {
        var antes = sesion;
        s.api = API; guardar(s, recordar.checked);
        /* Si es la misma persona, se sigue sin recargar para no perder lo que estaba sin guardar */
        if (antes && antes.uid && antes.rol === s.rol && antes.nombre === s.nombre) { sesion = s; capa.remove(); }
        else location.reload();
      }, function (e) { error.textContent = e.message; boton.disabled = false; boton.textContent = 'Entrar'; });
    };
    document.body.append(capa);
    llamar('usuarios').then(function (n) {
      lista.replaceChildren(el('option', { value: '', textContent: n.length ? 'Elige tu nombre' : 'No hay integrantes registrados' }));
      n.forEach(function (x) { lista.append(el('option', { value: x, textContent: x })); });
      lista.disabled = !n.length;
    }, function (e) { error.textContent = e.message; });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!sesion) return pedirIngreso();
    var barra = el('div', { id: 'barra-sesion' },
      el('span', { textContent: sesion.rol === 'admin' ? 'Administrador' : 'Hola, ' + sesion.nombre }),
      el('button', { type: 'button', textContent: 'Cerrar sesión', onclick: salir }));
    document.body.prepend(barra);
    llamar('visita', sesion.token).catch(function (e) { if (vencio(e)) pedirIngreso('Tu sesión terminó. Vuelve a ingresar.'); });
  });
})();
