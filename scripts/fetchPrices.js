#!/usr/bin/env node
/**
 * Script to fetch mandi prices from DataGov API and save to MongoDB
 * Usage: node scripts/fetchPrices.js [optional-district]
 */

require("dotenv").config();
const mongoose = require("mongoose");
const { fetchMandiPrices } = require("../services/agmarknetService");
const MandiPrice = require("../models/MandiPrice");
const maharashtraMandis = require("../config/maharashtraMandis");

async function fetchAndSavePrices(districts = null) {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const districtsToProcess = districts || Object.keys(maharashtraMandis);
    let totalSaved = 0;

    const fmtDMY = d => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${day}/${m}/${y}`;
    };

    const normalizeDateToISO = dateStr => {
      if (!dateStr) return null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
      const parts = dateStr.split("/");
      if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
      return dateStr;
    };

    const today = fmtDMY(new Date());

    for (const district of districtsToProcess) {
      await new Promise(resolve => setTimeout(resolve, 5000));

      try {
        const { records } = await fetchMandiPrices({ district, date: today });

        if (!records || records.length === 0) {
          continue;
        }

        let savedCount = 0;
        for (const record of records) {
          try {
            const minPrice = Number(record.min_price) || 0;
            const maxPrice = Number(record.max_price) || 0;
            const modalPrice = Number(record.modal_price) || 0;
            const dbDate = normalizeDateToISO(record.arrival_date);

            await MandiPrice.updateOne(
              {
                crop: record.commodity,
                mandi: record.market,
                district: record.district,
                date: dbDate
              },
              {
                crop: record.commodity,
                mandi: record.market,
                district: record.district,
                minPrice,
                maxPrice,
                modalPrice,
                jdPrice: modalPrice + 15,
                date: dbDate,
                source: "Agmarknet"
              },
              { upsert: true }
            );
            savedCount++;
          } catch (recordErr) {
            console.warn(`Error saving ${record.commodity}:`, recordErr.message);
          }
        }

        totalSaved += savedCount;
      } catch (districtErr) {
        console.error(`Error processing ${district}:`, districtErr.message);
      }
    }

    console.log(`Total prices saved: ${totalSaved}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Error:", error.message);
    process.exit(1);
  }
}

const district = process.argv[2];
if (district) {
  fetchAndSavePrices([district]);
} else {
  fetchAndSavePrices();
}
