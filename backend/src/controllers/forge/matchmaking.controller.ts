// ============================================================
// NOXEL Forge™ — Matchmaking Controller
// backend/src/controllers/forge/matchmaking.controller.ts
// ============================================================

import { Request, Response } from 'express';
import { getRecommendedPartners } from '../../services/forge/matchmaking.service';

export async function getSuggestions(req: Request, res: Response): Promise<void> {
  const userId = (req as any).userId;
  // ?limit=abc gave NaN (slice(0, NaN) = empty list) and a negative limit cut the end of the list: 1 to 50, default 20
  const demande = parseInt(String(req.query.limit ?? ''), 10);
  const limit = Number.isFinite(demande) ? Math.min(Math.max(demande, 1), 50) : 20;

  try {
    const suggestions = await getRecommendedPartners(userId, limit);
    res.json({ suggestions, total: suggestions.length });
  } catch (err) {
    console.error('Matchmaking error:', err);
    res.status(500).json({ error: 'Erreur lors du calcul des recommandations.' });
  }
}
