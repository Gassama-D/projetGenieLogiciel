// Les modules de données importent services/api.js, qui lit `window.location` dès son chargement.
// Node n'a pas de navigateur : on fournit ici un `window` minimal. À importer EN PREMIER dans les tests.
globalThis.window ??= { location: { hostname: 'localhost', protocol: 'http:' } };
globalThis.sessionStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
