const cron = require('node-cron');
const TeaInspectorAlertsService = require('./tea-inspector-alerts-service');

function runUpcomingVisitAlertJob() {
  return TeaInspectorAlertsService.createUpcomingVisitAlerts();
}

function runScheduledAlertJob() {
  return TeaInspectorAlertsService.sendScheduledAlerts();
}

function scheduleUpcomingVisitAlertJob() {
  const upcomingTask = cron.schedule(
    '0 7 * * *',
    () => {
      runUpcomingVisitAlertJob().catch((error) => {
        console.error('Unable to create upcoming visit alerts:', error);
      });
    },
    { timezone: 'Asia/Colombo' },
  );
  cron.schedule(
    '* * * * *',
    () => {
      runScheduledAlertJob().catch((error) => {
        console.error('Unable to send scheduled alerts:', error);
      });
    },
    { timezone: 'Asia/Colombo' },
  );
  return upcomingTask;
}

module.exports = {
  runUpcomingVisitAlertJob,
  scheduleUpcomingVisitAlertJob,
  runScheduledAlertJob,
};
