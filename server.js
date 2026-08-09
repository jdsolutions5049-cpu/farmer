 
require("dotenv").config();


const app = require("./app");

const connectDB = require("./config/db");
const { startHourlyMandiSync } = require("./cron/mandiSyncJob");
const Admin = require("./models/Admin");
const bcrypt = require("bcryptjs");

// Connect Database
const PORT = process.env.PORT || 3000;

async function start() {
  await connectDB();
  const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await Admin.findOneAndUpdate(
      { email: adminEmail },
      { $set: { name: "Super Admin", email: adminEmail, password: hash, role: "admin", isActive: true } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`Admin account ready: ${adminEmail}`);
  }
  startHourlyMandiSync();
  app.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));
}

start().catch(error => { console.error("Application startup failed:", error.message); process.exit(1); });
