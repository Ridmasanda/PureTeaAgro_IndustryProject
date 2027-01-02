require('dotenv').config();

const dns = require('node:dns');
const express = require('express');
const cors = require('cors');
const path = require('node:path');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/auth');
const fieldOfficerRoutes = require('./routes/field-officers');
const fieldDiaryRoutes = require('./routes/field-diaries');
const leafCollectionRoutes = require('./routes/leaf-collections');
const collectorRoutes = require('./routes/collectors');
const assignmentRoutes = require('./routes/assignments');
const teaLandRoutes = require('./routes/tea-lands');
const agrochemicalApplicationRoutes = require('./routes/agrochemical-applications');
const harvestEligibilityRoutes = require('./routes/harvest-eligibility');
const approvedAgrochemicalRoutes = require('./routes/approved-agrochemicals');
const sectorStatusRoutes = require('./routes/sector-statuses');
const greenLeafCollectionRoutes = require('./routes/green-leaf-collections');
const factoryGreenLeafCollectionRoutes = require('./routes/factory-green-leaf-collections');
const factoryFieldDiaryRoutes = require('./routes/factory-field-diaries');
const factoryChemicalOrderRoutes = require('./routes/factory-chemical-orders');
const factoryProcessingBatchRoutes = require('./routes/factory-processing-batches');
const factoryDispatchRoutes = require('./routes/factory-dispatches');
const factoryTraceabilityRoutes = require('./routes/factory-traceability');
const factoryReportRoutes = require('./routes/factory-reports');
const notificationRoutes = require('./routes/notifications');
const { uploadDirectory } = require('./middleware/green-leaf-photo-upload');
const teaInspectorRoutes = require('./routes/tea-inspector');
const correctiveProofRoutes = require('./routes/corrective-proofs');
const { scheduleUpcomingVisitAlertJob } = require('./services/tea-inspector-alert-scheduler');

const dnsServers = (process.env.DNS_SERVERS || '8.8.8.8,1.1.1.1')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

dns.setServers(dnsServers);

const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads/green-leaf', express.static(path.join(uploadDirectory)));
app.use('/api/auth', authRoutes);
app.use('/api/field-officers', fieldOfficerRoutes);
app.use('/api/field-diaries', fieldDiaryRoutes);
app.use('/api/leaf-collections', leafCollectionRoutes);
app.use('/api/collectors', collectorRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/tea-lands', teaLandRoutes);
app.use('/api/agrochemical-applications', agrochemicalApplicationRoutes);
app.use('/api/harvest-eligibility', harvestEligibilityRoutes);
app.use('/api/approved-agrochemicals', approvedAgrochemicalRoutes);
app.use('/api/tea-land-sectors', sectorStatusRoutes);
app.use('/api/green-leaf-collections', greenLeafCollectionRoutes);
app.use('/api/factory-officer/green-leaf-collections', factoryGreenLeafCollectionRoutes);
app.use('/api/factory-officer/field-diaries', factoryFieldDiaryRoutes);
app.use('/api/factory-officer/chemical-orders', factoryChemicalOrderRoutes);
app.use('/api/factory-officer/processing-batches', factoryProcessingBatchRoutes);
app.use('/api/factory-officer/dispatches', factoryDispatchRoutes);
app.use('/api/factory-officer/traceability', factoryTraceabilityRoutes);
app.use('/api/factory-officer/reports', factoryReportRoutes);
app.use('/api/notifications', notificationRoutes);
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

  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'Request payload exceeds the 5 MB limit.',
    });
  }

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
