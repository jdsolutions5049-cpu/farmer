const axios = require("axios");

const API_KEY = process.env.WEATHER_API_KEY;

/**
 * Determine weather alert for price insight (supply/price logic):
 * - HEATWAVE: temp >= 35°C → Low supply, high prices
 * - FROST: temp <= 5°C → Low supply, high prices
 * - FLOODS: Thunderstorm/heavy rain → Very low supply, very high prices
 * - RAIN: Rain expected → Supply delay, prices may increase
 * - DROUGHT: High temp + no rain (use HEATWAVE)
 * - UNSEASONAL_RAIN: Mixed rain/clear → Unstable supply
 * - GOOD_WEATHER: Clear/clouds, normal temp → Stable supply, stable prices
 */
function getWeatherAlert(current, forecast) {
  const temp = current.temperature;
  const conditions = [current.condition, ...forecast.map(d => d.condition)];
  const hasThunderstorm = conditions.some(c => c === "Thunderstorm");
  const hasRain = conditions.some(c => c === "Rain" || c === "Drizzle");
  const hasHeavyRain = conditions.some(c => c === "Rain");
  const hasSnow = conditions.some(c => c === "Snow");
  const rainCount = conditions.filter(c => c === "Rain" || c === "Drizzle" || c === "Thunderstorm").length;
  const clearCount = conditions.filter(c => c === "Clear" || c === "Clouds").length;

  // Priority order: most severe first
  if (temp >= 35) return "HEATWAVE";        // Drought/heat → low supply, high prices
  if (temp <= 5 || hasSnow) return "FROST";  // Frost/cold → low supply, high prices
  if (hasThunderstorm) return "FLOODS";      // Heavy rain/floods → very low supply
  if (hasRain && clearCount >= 3 && rainCount <= 2) return "UNSEASONAL_RAIN"; // Mixed
  if (hasRain) return "RAIN";                 // Rain → supply delay, prices up
  return "GOOD_WEATHER";                      // Normal → stable supply, stable prices
}

exports.getWeatherByCity = async (city) => {
  if (!city) throw new Error("City is required");
  
  // Mapping for districts to actual city names for Weather API
  const cityMapping = {
    "MumbaiCity": "Mumbai",
    "MumbaiSuburban": "Mumbai",
    "Raigad": "Alibag",
    "Sindhudurg": "Oros",
    "Gadchiroli": "Gadchiroli",
    "Ahilyanagar": "Ahmednagar",
    "Osmanabad": "Osmanabad", // Dharashiv
    "Chhatrapati Sambhajinagar": "Aurangabad",
    "Buldhana": "Buldana",
    "Gondia": "Gondiya",
    "Palghar": "Palghar"
  };

  const targetCity = cityMapping[city] || city;
  const encodedCity = encodeURIComponent(targetCity);
  const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodedCity},IN&appid=${API_KEY}&units=metric`;

  try {
    const response = await axios.get(url);
    const data = response.data;

    // CURRENT WEATHER
    const current = {
      temperature: data.list[0].main.temp,
      rainfall: data.list[0].rain ? "Rain" : "No rain",
      condition: data.list[0].weather[0].main
    };

    // NEXT 5 DAYS (SIMPLIFIED)
    const forecast = data.list
      .filter((_, i) => i % 8 === 0) // 1 per day
      .slice(0, 5)
      .map(day => ({
        day: new Date(day.dt_txt).toLocaleDateString("en-IN", { weekday: "short" }),
        temp: day.main.temp,
        condition: day.weather[0].main
      }));

    const alert = getWeatherAlert(current, forecast);

    return { current, forecast, alert };
  } catch (err) {
    if (err.code === 'ENOTFOUND') {
       console.warn(`Weather API DNS error for ${city}: ENOTFOUND (Check internet/DNS)`);
       return null;
    }
    console.warn(`Weather API error for ${city}: ${err.message}`);
    return null;
  }
};
