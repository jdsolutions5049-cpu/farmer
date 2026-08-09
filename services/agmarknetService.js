const axios = require("axios");

const RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";
const BASE_URL = `https://api.data.gov.in/resource/${RESOURCE_ID}`;

async function fetchMandiPrices({ district, date, allowLatestFallback = true }) {
  try {
    const params = {
      "api-key": process.env.DATA_GOV_API_KEY,
      format: "json",
      limit: 1000,
      "filters[state]": "Maharashtra",
      "filters[district]": district
    };

    if (date) {
      params["filters[arrival_date]"] = date;
    }

    let res = await axios.get(BASE_URL, {
      params,
      headers: {
        Accept: "application/json",
        "User-Agent": "JD-Solution/1.0"
      },
      timeout: 30000
    });

    if (allowLatestFallback && date && (!res.data.records || res.data.records.length === 0)) {
      delete params["filters[arrival_date]"];

      res = await axios.get(BASE_URL, {
        params,
        headers: {
          Accept: "application/json",
          "User-Agent": "JD-Solution/1.0"
        },
        timeout: 30000
      });
    }

    return { records: res.data.records || [], raw: res.data };
  } catch (error) {
    console.error("fetchMandiPrices error:", {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      responseData: error.response?.data,
      url: error.config?.url,
      params: error.config?.params
    });
    throw error;
  }
}

module.exports = { fetchMandiPrices };
