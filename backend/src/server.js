require('dotenv').config();

const dns = require('dns');
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/auth');
const collectorRoutes = require('./routes/collectors');
const assignmentRoutes = require('./routes/assignments');

const dnsServers = (process.env.DNS_SERVERS || '8.8.8.8,1.1.1.1')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

dns.setServers(dnsServers);

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/collectors', collectorRoutes);
app.use('/api/assignments', assignmentRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'PureTeaAgro API is running',
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (['23502', '23514', '22001'].includes(error.code)) {
    return res.status(400).json({
      success: false,
      message: 'Request validation failed.',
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

    const port = process.env.PORT || 5000;

    app.listen(port, '0.0.0.0', () => {
      console.log(`API server running on port ${port}`);
    });
  } catch (error) {
    console.error('Unable to connect to Supabase:', error.message);
    process.exit(1);
  }
}

startServer();
