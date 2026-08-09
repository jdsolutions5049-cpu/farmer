require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const SellRequest = require("./models/SellRequest");
const BuyerOrder = require("./models/BuyerOrder");
const MandiPrice = require("./models/MandiPrice");
const WeatherAlert = require("./models/WeatherAlert");
const Log = require("./models/Log");

const seed = async () => {
  await connectDB();

  console.log(" Clearing old data (except Admin)...");
  await User.deleteMany({ role: { $ne: "admin" } });
  await SellRequest.deleteMany({});
  await BuyerOrder.deleteMany({});
  await MandiPrice.deleteMany({});
  await WeatherAlert.deleteMany({});
  await Log.deleteMany({});

  console.log("🌱 Seeding Users...");
  const farmers = await User.create([
    { name: "Ramesh Patil", mobile: "9988776655", role: "farmer", location: "Pune", isVerified: true },
    { name: "Suresh Deshmukh", mobile: "9988776644", role: "farmer", location: "Nashik", isVerified: true },
    { name: "Ganesh Jadhav", mobile: "9988776633", role: "farmer", location: "Nagpur", isVerified: false },
    { name: "Vijay Shinde", mobile: "9988776622", role: "farmer", location: "Satara", isVerified: true },
    { name: "Ashok More", mobile: "9988776611", role: "farmer", location: "Solapur", isVerified: true },
  ]);

  const buyers = await User.create([
    { name: "BigBasket Hub", mobile: "8877665544", role: "buyer", location: "Mumbai", isVerified: true },
    { name: "Reliance Fresh", mobile: "8877665533", role: "buyer", location: "Pune", isVerified: true },
    { name: "Local Mandi Trader", mobile: "8877665522", role: "buyer", location: "Nagpur", isVerified: false },
  ]);

  console.log("🌱 Seeding Sell Requests...");
  await SellRequest.create([
    { farmerId: farmers[0]._id, farmerName: farmers[0].name, mobile: farmers[0].mobile, crop: "Onion", quantity: 50, district: "Pune", mandi: "Pune APMC", status: "REQUESTED" },
    { farmerId: farmers[1]._id, farmerName: farmers[1].name, mobile: farmers[1].mobile, crop: "Tomato", quantity: 30, district: "Nashik", mandi: "Nashik APMC", status: "APPROVED" },
    { farmerId: farmers[3]._id, farmerName: farmers[3].name, mobile: farmers[3].mobile, crop: "Soybean", quantity: 100, district: "Satara", mandi: "Satara APMC", status: "PICKED" },
    { farmerId: farmers[4]._id, farmerName: farmers[4].name, mobile: farmers[4].mobile, crop: "Potato", quantity: 40, district: "Solapur", mandi: "Solapur APMC", status: "PAID" },
    { farmerId: farmers[0]._id, farmerName: farmers[0].name, mobile: farmers[0].mobile, crop: "Wheat", quantity: 20, district: "Pune", mandi: "Pune APMC", status: "REQUESTED" },
  ]);

  console.log("🌱 Seeding Buyer Orders...");
  await BuyerOrder.create([
    { buyerId: buyers[0]._id, buyerName: buyers[0].name, mobile: buyers[0].mobile, crop: "Onion", quantity: 20, pricePerUnit: 2000, totalAmount: 40000, deliveryAddress: { district: "Mumbai", city: "Andheri" }, status: "PENDING" },
    { buyerId: buyers[1]._id, buyerName: buyers[1].name, mobile: buyers[1].mobile, crop: "Tomato", quantity: 10, pricePerUnit: 1500, totalAmount: 15000, deliveryAddress: { district: "Pune", city: "Kothrud" }, status: "CONFIRMED" },
    { buyerId: buyers[0]._id, buyerName: buyers[0].name, mobile: buyers[0].mobile, crop: "Soybean", quantity: 50, pricePerUnit: 4000, totalAmount: 200000, deliveryAddress: { district: "Mumbai", city: "Vashi" }, status: "SHIPPED" },
  ]);

  console.log("🌱 Seeding Market Prices...");
  await MandiPrice.create([
    { crop: "Onion", district: "Pune", mandi: "Pune APMC", minPrice: 1500, maxPrice: 2500, modalPrice: 2000, jdPrice: 2015, date: new Date().toISOString().split('T')[0] },
    { crop: "Tomato", district: "Nashik", mandi: "Nashik APMC", minPrice: 1000, maxPrice: 1800, modalPrice: 1400, jdPrice: 1415, date: new Date().toISOString().split('T')[0] },
    { crop: "Soybean", district: "Satara", mandi: "Satara APMC", minPrice: 3800, maxPrice: 4200, modalPrice: 4000, jdPrice: 4015, date: new Date().toISOString().split('T')[0] },
  ]);

  console.log("🌱 Seeding Weather Alerts...");
  await WeatherAlert.create([
    { district: "Nagpur", alertType: "HEATWAVE", message: "Extreme heatwave expected in next 2 days. Protect crops.", severity: "HIGH" },
    { district: "Pune", alertType: "HEAVY_RAIN", message: "Heavy rainfall predicted. Ensure drainage.", severity: "MEDIUM" },
  ]);

  console.log("🌱 Seeding Logs...");
  await Log.create([
    { action: "LOGIN", performedBy: "Super Admin", role: "admin", details: "Admin logged in" },
    { action: "UPDATE_PRICE", performedBy: "Super Admin", role: "admin", details: "Updated Onion price to 2015" },
    { action: "CREATE_ALERT", performedBy: "Super Admin", role: "admin", details: "Created Heatwave alert for Nagpur" },
  ]);

  console.log("✅ Database Seeded Successfully!");
  mongoose.connection.close();
};

seed();
