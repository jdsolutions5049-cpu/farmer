const mongoose = require("mongoose");
const MandiPrice = require("../models/MandiPrice");
const { fetchMandiPrices: fetchFromAPI } = require("../services/agmarknetService");
const maharashtraMandis = require("../config/maharashtraMandis");

/**
 * Daily job to fetch mandi prices from DataGov API and save to MongoDB
 */
async function dailyMandiJob() {
  try {
    const districts = Object.keys(maharashtraMandis);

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

    for (const district of districts) {
      await new Promise(resolve => setTimeout(resolve, 5000));

      try {
        const { records } = await fetchFromAPI({
          district,
          date: today,
          allowLatestFallback: false
        });

        if (records.length === 0) continue;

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
          } catch (recordErr) {
            console.warn(`Error saving record for ${record.commodity}:`, recordErr.message);
          }
        }
      } catch (districtErr) {
        console.error(`Error processing ${district}:`, districtErr.message);
      }
    }

    console.log("Daily mandi job completed successfully");
  } catch (error) {
    console.error("Fatal error in daily mandi job:", error.message);
  }
}

module.exports = { dailyMandiJob };
