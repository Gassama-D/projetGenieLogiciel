// Adapte les sessions signées et, uniquement en développement, les en-têtes de test à l'identité interne.
import { normaliserRole } from './permissions.js';
import { verifyToken } from '../services/auth.service.js';

export function attachDevelopmentIdentity(request, _response, next) {
  const authorization = request.headers.authorization || '';
  if (authorization.startsWith('Bearer ')) {
    const session = verifyToken(authorization.slice(7));
    if (session) {
      request.user = {
        id: Number(session.sub),
        role: normaliserRole(session.role),
        medecinId: session.medecinId ?? null,
        patientId: session.patientId ?? null,
      };
      return next();
    }
  }

  // Les en-têtes restent disponibles pour les tests locaux, jamais en production.
  if (process.env.NODE_ENV === 'production') return next();
  const role = request.headers['x-user-role'];
  if (role) {
    const numberHeader = (name) => {
      const value = Number(request.headers[name]);
      return Number.isInteger(value) && value > 0 ? value : null;
    };

    request.user = {
      role: normaliserRole(role),
      id: numberHeader('x-user-id'),
      medecinId: numberHeader('x-medecin-id'),
      patientId: numberHeader('x-patient-id'),
    };
  }
  return next();
}
