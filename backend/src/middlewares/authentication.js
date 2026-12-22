// Adapte les en-têtes de développement à la forme d'identité utilisée par les contrôleurs.
// Cette passerelle sera remplacée par le middleware JWT/cookie quand le login définitif sera livré.
import { normaliserRole } from './permissions.js';

export function attachDevelopmentIdentity(request, _response, next) {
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
