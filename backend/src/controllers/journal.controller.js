import { listerJournal } from '../services/journal.service.js';

export async function lister(request, response) {
  try {
    return response.json(await listerJournal(request.query));
  } catch (error) {
    console.error('Erreur journal :', error);
    return response.status(500).json({ message: 'Impossible de charger le journal.' });
  }
}
