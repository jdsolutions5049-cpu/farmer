 
require("dotenv").config();


const app = require("./app");

const connectDB = require("./config/db");
const { startHourlyMandiSync } = require("./cron/mandiSyncJob");

// Connect Database
connectDB();

// Start hourly mandi sync (all districts)
startHourlyMandiSync();

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(` Server running on port ${PORT}`);
});
