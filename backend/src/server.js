require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/auth');
const teaLandRoutes = require('./routes/tea-lands');
const agrochemicalApplicationRoutes = require('./routes/agrochemical-applications');
const harvestEligibilityRoutes = require('./routes/harvest-eligibility');
const approvedAgrochemicalRoutes = require('./routes/approved-agrochemicals');
const sectorStatusRoutes = require('./routes/sector-statuses');
const collectorRoutes = require('./routes/collectors');
const teaInspectorRoutes = require('./routes/tea-inspector');
const correctiveProofRoutes = require('./routes/corrective-proofs');
const { scheduleUpcomingVisitAlertJob } = require('./services/tea-inspector-alert-scheduler');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/tea-lands', teaLandRoutes);
app.use('/api/agrochemical-applications', agrochemicalApplicationRoutes);
app.use('/api/harvest-eligibility', harvestEligibilityRoutes);
app.use('/api/approved-agrochemicals', approvedAgrochemicalRoutes);
app.use('/api/tea-land-sectors', sectorStatusRoutes);
app.use('/api/collectors', collectorRoutes);
app.use('/api/tea-inspector', teaInspectorRoutes);
app.use('/api/farmer', correctiveProofRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'PureTeaAgro API is running',
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if ([403, 404].includes(error.statusCode)) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (['22001', '23502', '23503', '23514', '22P02'].includes(error.code)) {
    return res.status(400).json({
      success: false,
      message: 'Request validation failed.',
      errors: ['One or more fields are invalid.'],
    });
  }

  return res.status(500).json({
    success: false,
    message: 'Internal server error.',
  });
});

async function startServer() {
  try {
    await connectDB();

    if (process.env.NODE_ENV !== 'test') {
      scheduleUpcomingVisitAlertJob();
    }

    const port = process.env.PORT || 5000;

    app.listen(port, '0.0.0.0', () => {
      console.log(`API server running on port ${port}`);
    });
  } catch (error) {
    console.error('Unable to connect to Supabase PostgreSQL:', error.message);
    process.exit(1);
  }
}

startServer();
