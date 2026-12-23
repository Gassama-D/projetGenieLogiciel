import * as medecinsService from '../services/medecins.service.js';

// Renvoie la liste des médecins : { medecins: [...] }.
export async function lister(_request, response) {
  try {
    const medecins = await medecinsService.listerMedecins();
    response.json({ medecins });
  } catch (erreur) {
    console.error('Erreur médecins :', erreur);
    response.status(500).json({ message: 'Erreur interne du serveur.' });
  }
}
