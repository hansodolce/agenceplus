import { Request, Response, NextFunction } from 'express';

export async function submitContact(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, email, subject, message } = req.body;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ error: 'Tous les champs sont requis.' });
    }

    console.log('--- Contact Message ---');
    console.log('Name:', name);
    console.log('Email:', email);
    console.log('Subject:', subject);
    console.log('Message:', message);
    console.log('--- End ---');

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}
