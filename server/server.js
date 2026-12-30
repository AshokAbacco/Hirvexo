import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { login } from './auth.js';
import adminRoutes from './src/admin/routes/admin.routes.js';
import hiringTeamRoutes from './src/hiringteam/routes/hiringteam.routes.js';
import candidateRoutes from './src/candidates/routes/candidates.routes.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.post('/api/login', login()); // one login for every account
app.use('/api/admin', adminRoutes);
app.use('/api/hiringteam', hiringTeamRoutes);
app.use('/api/candidates', candidateRoutes);

app.use((req, res) => res.status(404).json({ message: 'This address does not exist.' }));

// Express knows this is the error handler because it takes four arguments.
app.use((error, req, res, next) => {
  if (error.code === 'P2002') return res.status(409).json({ message: 'This already exists.' });
  if (error.code === 'P2025') return res.status(404).json({ message: 'Not found.' });
  const status = error.status ?? 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong on the server.' : error.message });
});

const port = process.env.PORT ?? 5000;
app.listen(port, () => console.log(`Hirvexo API is running on http://localhost:${port}/api`));