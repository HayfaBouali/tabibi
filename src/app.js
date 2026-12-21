import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.routes.js';
import { authenticate, authorize } from './middlewares/auth.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import specialitesRoutes from './routes/specialites.routes.js';
import doctorsRoutes from './routes/doctors.routes.js';
import adminRoutes from './routes/admin.routes.js';
import agendaRoutes from './routes/agenda.routes.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import waitlistRoutes from './routes/waitlist.routes.js';
import planningRoutes from './routes/planning.routes.js';
import notesRoutes from './routes/notes.routes.js';
const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'tabibi-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/specialites', specialitesRoutes);
app.use('/api/doctors/me', agendaRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/planning', planningRoutes);
app.use('/api/appointments', notesRoutes);
app.use('/api/waitlist', waitlistRoutes);



app.use(notFound);
app.use(errorHandler);

export default app;
