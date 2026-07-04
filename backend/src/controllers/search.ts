import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import { searchService } from '../services/search.service';

export const searchAll = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { q, limit } = req.query;
    if (!q || String(q).length < 2) {
      return res.json({ success: true, data: [] });
    }
    const results = await searchService.searchAll(req.agencyId!, String(q), Number(limit) || 10);
    res.json({ success: true, data: results });
  } catch (err) { next(err); }
};
