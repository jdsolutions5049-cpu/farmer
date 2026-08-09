const cron = require("node-cron");
const { dailyMandiJob } = require("./dailyMandiJob");

let isRunning = false;

const runOnce = async () => {
  if (isRunning) {
    console.log("⏳ Mandi sync already running, skipping this run.");
    return;
  }
  isRunning = true;
  try {
    await dailyMandiJob();
  } catch (err) {
    console.error("❌ Mandi sync failed:", err.message);
  } finally {
    isRunning = false;
  }
};

const startHourlyMandiSync = () => {
  if (process.env.MANDI_CRON_ENABLED === "false") {
    console.log("ℹ️ Mandi sync disabled via MANDI_CRON_ENABLED=false");
    return;
  }

  cron.schedule("0 * * * *", runOnce);
  console.log("✅ Scheduled hourly mandi sync (every 1 hour)");

  if (process.env.MANDI_CRON_RUN_ON_START !== "false") {
    runOnce();
  }
};

module.exports = { startHourlyMandiSync };
