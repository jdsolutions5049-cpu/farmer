require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");
const connectDB = require("./config/db");

const createAdmin = async () => {
  await connectDB();

  const email = "admin@jdsolution.com";
  const password = "admin123";

  try {
    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      console.log("Admin user already exists");
    } else {
      const hashedPassword = await bcrypt.hash(password, 10);
      await Admin.create({
        name: "Super Admin",
        email,
        password: hashedPassword,
        role: "admin",
        isActive: true
      });
      console.log(" Admin user created successfully");
      console.log(`Email: ${email}`);
      console.log(`Password: ${password}`);
    }
  } catch (err) {
    console.error("Error creating admin:", err);
  } finally {
    mongoose.connection.close();
  }
};

createAdmin();
