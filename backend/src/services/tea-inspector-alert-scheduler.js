const cron = require('node-cron');
const TeaInspectorAlertsService = require('./tea-inspector-alerts-service');

function runUpcomingVisitAlertJob() {
  return TeaInspectorAlertsService.createUpcomingVisitAlerts();
}

function scheduleUpcomingVisitAlertJob() {
  return cron.schedule(
    '0 7 * * *',
    () => {
      runUpcomingVisitAlertJob().catch((error) => {
        console.error('Unable to create upcoming visit alerts:', error);
      });
    },
    { timezone: 'Asia/Colombo' },
  );
}

module.exports = {
  runUpcomingVisitAlertJob,
  scheduleUpcomingVisitAlertJob,
};
