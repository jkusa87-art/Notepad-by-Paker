/* Dane logowania Google dla synchronizacji. W repozytorium puste: wpisuje je budowanie wydania z sekretów GitHuba (tools/google-config.cjs).
   Bez nich program działa normalnie, tylko nie pokazuje synchronizacji. */
(function (root, value) { if (typeof module === 'object' && module.exports) module.exports = value; else root.PAKER_GOOGLE = value; })(typeof self !== 'undefined' ? self : this, { id: '', key: '' });
