import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { dbState } from '../services/database.js';
import { requireAuth, signToken } from '../utilities/auth.js';
import { validateBody } from '../utilities/validation.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', validateBody(loginSchema), (req, res) => {
  const { email, password } = req.validated;
  const user = dbState.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.is_active);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken(user);
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      department: user.department,
      is_demo_data: user.is_demo_data,
    },
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

router.get('/demo-accounts', (_req, res) => {
  res.json({
    isDemoData: true,
    accounts: dbState.users.map((u) => ({
      email: u.email,
      full_name: u.full_name,
      role: u.role,
      department: u.department,
    })),
  });
});

export default router;
