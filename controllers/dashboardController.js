const axios = require("axios");

const weatherService = require("../services/weatherService");
const generateSmartMessage = require("../utils/smartMessage");
const maharashtraMandis = require("../config/maharashtraMandis");
const locationLabels = require("../config/locationLabels");
const { cropLabels, formatCropName } = require("../utils/cropDisplayName");
const { formatPricePerKg } = require("../utils/priceDisplay");
const MandiPrice = require("../models/MandiPrice");
const SellRequest = require("../models/SellRequest");
const crops = require("../config/crops");
const Crop = require("../models/Crop");
const mandiSources = require('../config/mandiSources');

const escapeRegex = value =>
  String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildMandiRegex = mandi => {
  const mandiName = String(mandi || "").trim();
  if (!mandiName) return null;

  const compactName = mandiName
    .replace(/\s+/g, " ")
    .trim();

  const baseName = compactName
    .replace(/\(.*?\)/g, "")
    .replace(/\bAPMC\b/gi, "")
    .replace(/\bMarket\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!baseName) {
    return new RegExp(`^${escapeRegex(compactName)}$`, "i");
  }

  return new RegExp(
    `^(?:${escapeRegex(compactName)}|${escapeRegex(baseName)}(?:\\s*\\(.*?\\))?(?:\\s+(?:APMC|Market))?(?:\\s*\\(.*?\\))?)$`,
    "i"
  );
};

const fmtAPIDate = d => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${day}/${m}/${y}`;
};

const normalizeDate = dateStr => {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

  const parts = dateStr.split("/");
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }

  return dateStr;
};

const getWeatherCropAdvice = (weather, localCropNames = [], lang = "en") => {
  const alert = weather?.alert || "GOOD_WEATHER";
  const currentTemp = Number(weather?.current?.temperature || 0);
  const localCrops = localCropNames.length
    ? localCropNames.slice(0, 8)
    : ["Onion", "Tomato", "Potato", "Wheat", "Rice", "Soybean"];

  const adviceByAlert = {
    HEATWAVE: {
      title: lang === "mr" ? "अति उष्णतेचा पिकांवर ताण येऊ शकतो" : "High heat can stress crops",
      cropImpact: lang === "mr" ? "भाजीपाला, फळे आणि पालेभाज्यांमधील ओलावा वेगाने कमी होऊ शकतो. सिंचनाची मागणी वाढू शकते आणि सावलीशिवाय काढणी केलेले उत्पादन लवकर खराब होऊ शकते." : "Vegetables, fruits and leafy crops may lose moisture faster. Irrigation demand can increase and harvested produce can spoil quickly without shade.",
      sellAdvice: lang === "mr" ? "काढणीसाठी तयार असलेल्या भाज्या आणि फळे सकाळी लवकर विका. नाशवंत माल जास्त दिवस ठेवू नका कारण गरम हवामानात गुणवत्ता खराब होऊ शकते." : "Sell ready-to-harvest vegetables and fruits early in the day. Avoid holding perishable stock for many days because quality can drop in hot weather.",
      marketSignal: lang === "mr" ? "उष्णता कायम राहिल्यास पुरवठा कमी होऊ शकतो, त्यामुळे ताज्या मालाचे भाव वाढू शकतात." : "Supply may reduce if heat continues, so prices can move upward for fresh produce.",
      priority: lang === "mr" ? "उच्च" : "High"
    },
    FROST: {
      title: lang === "mr" ? "कमी तापमानाचा धोका" : "Cold weather risk",
      cropImpact: lang === "mr" ? "तरुण रोपे, भाज्या आणि फळपिकांची वाढ मंदावू शकते किंवा थंडीमुळे इजा होऊ शकते. नर्सरी आणि संवेदनशील पिकांचे रात्री संरक्षण करा." : "Young plants, vegetables and fruit crops may face slow growth or cold injury. Keep nurseries and sensitive crops protected at night.",
      sellAdvice: lang === "mr" ? "गुणवत्तेचे नुकसान होण्यापूर्वी काढणी केलेली नाशवंत पिके विका. साठवणूक सुरक्षित असेल तरच कोरडे धान्य आणि कडधान्ये ठेवा." : "Sell mature perishable crops before quality damage. Hold only dry grains and pulses if storage is safe.",
      marketSignal: lang === "mr" ? "ताज्या भाज्यांचा पुरवठा कमी होऊ शकतो, ज्यामुळे भावांना आधार मिळू शकतो." : "Fresh vegetable supply can tighten, which may support prices.",
      priority: lang === "mr" ? "उच्च" : "High"
    },
    FLOODS: {
      title: lang === "mr" ? "अतिवृष्टी किंवा वादळाचा धोका" : "Heavy rain or storm risk",
      cropImpact: lang === "mr" ? "पाणी साचल्यामुळे मुळांचे नुकसान होऊ शकते, काढणीस उशीर होऊ शकतो आणि वाहतूक कठीण होऊ शकते. काढणी केलेल्या उत्पादनास बुरशी किंवा सडण्याचा धोका असू शकतो." : "Waterlogging can damage roots, delay harvest and make transport difficult. Recently harvested produce may face fungal or rot risk.",
      sellAdvice: lang === "mr" ? "रस्ते उघडे असल्यास काढणी केलेली नाशवंत पिके लवकर विका. पाऊस कमी होईपर्यंत आणि उत्पादन व्यवस्थित वाळवता येईपर्यंत कोरड्या पिकांची काढणी लांबणीवर टाका." : "Sell harvested perishable crops quickly if roads are open. Delay harvesting dry crops until rain reduces and produce can be dried properly.",
      marketSignal: lang === "mr" ? "वाहतुकीस उशीर झाल्यामुळे बाजारपेठेतील आवक कमी होऊ शकते, त्यामुळे भावांमध्ये चढ-उतार होऊ शकतात." : "Market arrivals may fall because transport is delayed, so prices can become volatile.",
      priority: lang === "mr" ? "उच्च" : "High"
    },
    RAIN: {
      title: lang === "mr" ? "पावसामुळे काढणी आणि वाहतुकीवर परिणाम होऊ शकतो" : "Rain may affect harvest and transport",
      cropImpact: lang === "mr" ? "पाऊस उभ्या पिकांसाठी उपयुक्त आहे, परंतु यामुळे फवारणी, वाळवणे आणि काढणीस उशीर होऊ शकतो. साठवलेला माल झाकून ठेवणे आवश्यक आहे." : "Rain is useful for standing crops, but it can delay spraying, drying and harvesting. Stored produce must be kept covered.",
      sellAdvice: lang === "mr" ? "मुसळधार पावसापूर्वी नाशवंत पिके विका. धान्य, कडधान्ये आणि तेलबियांसाठी, चांगल्या भावासाठी ओलावा कमी होईपर्यंत थांबा." : "Sell perishable crops before heavy rain. For grains, pulses and oilseeds, wait until moisture is low enough for better price.",
      marketSignal: lang === "mr" ? "जवळपासच्या मंडईंमध्ये भाज्यांचा पुरवठा कमी झाल्यामुळे भाव वाढू शकतात." : "Short supply delays can increase prices for vegetables in nearby mandis.",
      priority: lang === "mr" ? "मध्यम" : "Medium"
    },
    UNSEASONAL_RAIN: {
      title: lang === "mr" ? "अवकाळी पावसामुळे पिकांच्या गुणवत्तेवर परिणाम होऊ शकतो" : "Mixed weather can disturb crop quality",
      cropImpact: lang === "mr" ? "स्वच्छ हवामान नंतर अचानक पावसामुळे रोगाचा धोका वाढू शकतो आणि फुलोरा, फळे आणि वाळवण्याच्या पिकांवर परिणाम होऊ शकतो." : "Sudden rain after clear weather can increase disease risk and affect flowering, fruits and drying crops.",
      sellAdvice: lang === "mr" ? "काढणी केलेले उत्पादन झाकलेल्या जागी हलवा आणि गुणवत्तेस संवेदनशील असलेली पिके लवकर विका. धान्य विकण्यापूर्वी ओलावा तपासा." : "Move harvested produce to covered storage and sell quality-sensitive crops sooner. Check moisture before selling grains.",
      marketSignal: lang === "mr" ? "आवक आणि गुणवत्ता बदलू शकत असल्याने भाव वेगाने बदलू शकतात." : "Prices may change quickly because arrivals and quality can vary.",
      priority: lang === "mr" ? "मध्यम" : "Medium"
    },
    GOOD_WEATHER: {
      title: lang === "mr" ? "शेतीकामासाठी हवामान स्थिर दिसते" : "Weather looks stable for farm work",
      cropImpact: lang === "mr" ? "सामान्य हवामान काढणी, वाहतूक आणि नियमित पीक देखभालीस मदत करते. नेहमीप्रमाणे सिंचन आणि कीड तपासणी सुरू ठेवा." : "Normal weather supports harvesting, transport and regular crop care. Continue irrigation and pest checks as usual.",
      sellAdvice: lang === "mr" ? "माल विकण्यापूर्वी मंडईतील भावांचा कल पहा. साठवणूक चांगली असल्यास तुम्ही कोरडी पिके ठेवू शकता, परंतु नाशवंत पिके ताजेपणावर आधारित विका." : "Use mandi price trend before selling. You can hold dry crops if storage is good, but sell perishable crops based on freshness.",
      marketSignal: lang === "mr" ? "पुरवठा स्थिर राहण्याची शक्यता आहे, त्यामुळे भाव प्रामुख्याने मागणीनुसार बदलू शकतात." : "Supply is likely stable, so prices may move mainly with demand.",
      priority: lang === "mr" ? "सामान्य" : "Normal"
    }
  };

  const advice = adviceByAlert[alert] || adviceByAlert.GOOD_WEATHER;
  const cropNotes = localCrops.map(cropName => {
    const name = String(cropName || "").trim();
    const lower = name.toLowerCase();
    let note = lang === "mr" ? "विक्रीचा निर्णय घेण्यापूर्वी हवामान आणि मंडईतील भाव पहा." : "Watch weather and mandi price before deciding to sell.";

    if (["tomato", "onion", "potato", "beans", "beetroot", "drumstick", "chilli"].some(c => lower.includes(c))) {
      note = alert === "GOOD_WEATHER"
        ? (lang === "mr" ? "ताजेपणा आणि सध्याच्या मंडईच्या भावानुसार विक्री करा." : "Sell by freshness and current mandi rate.")
        : (lang === "mr" ? "नाशवंत पीक: जलद विक्री किंवा झाकलेल्या साठवणुकीला प्राधान्य द्या." : "Perishable crop: prefer quick sale or covered storage.");
    } else if (["wheat", "rice", "maize", "jowar", "bajra", "gram", "tur", "moong", "urad", "soybean", "groundnut"].some(c => lower.includes(c))) {
      note = ["RAIN", "FLOODS", "UNSEASONAL_RAIN"].includes(alert)
        ? (lang === "mr" ? "कोरडे पीक: जास्त ओलावा असताना विक्री टाळा; वाळवून सुरक्षित साठवणूक करा." : "Dry crop: avoid selling with high moisture; dry and store safely.")
        : (lang === "mr" ? "कोरडे पीक: साठवणूक सुरक्षित असल्यास आणि भाव कमी असल्यास विक्रीसाठी थांबू शकता." : "Dry crop: selling can wait if storage is safe and price is low.");
    } else if (["banana", "pomegranate", "orange"].some(c => lower.includes(c))) {
      note = ["HEATWAVE", "RAIN", "FLOODS", "UNSEASONAL_RAIN"].includes(alert)
        ? (lang === "mr" ? "फळ पीक: गुणवत्ता टिकवण्यासाठी काढणी केल्यास लवकर विक्री करा." : "Fruit crop: sell quickly if harvested to protect quality.")
        : (lang === "mr" ? "फळ पीक: प्रतवारी आणि मागणीनुसार काढणी आणि विक्री करा." : "Fruit crop: harvest and sell by grade and demand.");
    } else if (["sugarcane", "cotton"].some(c => lower.includes(c))) {
      note = ["RAIN", "FLOODS", "UNSEASONAL_RAIN"].includes(alert)
        ? (lang === "mr" ? "काढलेला माल कोरडा ठेवा आणि मुसळधार पावसाळ्यात वाहतूक टाळा." : "Keep harvested material dry and avoid transport during heavy rain.")
        : (lang === "mr" ? "मजूर, वाहतूक आणि भावाच्या आसपास काढणी आणि विक्रीचे नियोजन करा." : "Plan harvest and sale around labour, transport and rate.");
    }

    return { name, note };
  });

  return {
    ...advice,
    alert,
    temperature: currentTemp,
    crops: cropNotes
  };
};

const getLocalWeatherCrops = async district => {
  if (!district) return [];

  const districtRegex = new RegExp("^" + escapeRegex(district) + "$", "i");
  const records = await MandiPrice.find({ district: { $regex: districtRegex } })
    .sort({ date: -1, createdAt: -1 })
    .limit(80)
    .lean();

  return [...new Set(records.map(record => record.crop).filter(Boolean))];
};

// Format: YYYY-MM-DD (DB canonical)
const fmtISO = d => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// Format: DD/MM/YYYY (Agmarknet API arrival_date)
const fmtDMY = d => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${day}/${m}/${y}`;
};

const countUniqueCropsByMandi = records => {
  const mandiCropMap = new Map();

  for (const record of records) {
    const mandi = String(record.market || record.mandi || "").trim();
    const crop = String(record.commodity || record.crop || "").trim();
    if (!mandi || !crop) continue;

    if (!mandiCropMap.has(mandi)) {
      mandiCropMap.set(mandi, new Set());
    }
    mandiCropMap.get(mandi).add(crop.toLowerCase());
  }

  return mandiCropMap;
};

const getSessionLocation = req => {
  const savedLocation = req.session.user?.location;
  const defaultLocation = {
    district: "Pune",
    state: "Maharashtra",
    mandi: "Pune APMC"
  };

  if (savedLocation && typeof savedLocation === "object" && savedLocation.district) {
    return {
      district: savedLocation.district,
      state: savedLocation.state || "Maharashtra",
      mandi: savedLocation.mandi || (maharashtraMandis[savedLocation.district]?.[0] || defaultLocation.mandi)
    };
  }

  if (typeof savedLocation === "string" && savedLocation.trim()) {
    const district = savedLocation.trim();
    return {
      district,
      state: "Maharashtra",
      mandi: maharashtraMandis[district]?.[0] || defaultLocation.mandi
    };
  }

  return defaultLocation;
};

const getPublicLocation = req => {
  if (req.query.district) {
    const district = String(req.query.district).trim();
    return {
      district,
      state: "Maharashtra",
      mandi: maharashtraMandis[district]?.[0] || "Pune APMC"
    };
  }

  if (req.session.user) return getSessionLocation(req);

  return {
    district: "Pune",
    state: "Maharashtra",
    mandi: "Pune APMC"
  };
};

const getLatestDateForMandi = async ({ district, mandi }) => {
  if (!district || !mandi) return null;
  const districtRegex = new RegExp("^" + escapeRegex(district) + "$", "i");
  const mandiRegex = buildMandiRegex(mandi);
  const latestDoc = await MandiPrice.findOne({
    district: { $regex: districtRegex },
    ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {})
  })
    .sort({ createdAt: -1, date: -1 })
    .lean();

  return latestDoc?.date || null;
};

const fetchAndStoreTodayPricesForDistrict = async district => {
  if (!district) return 0;
  const { fetchMandiPrices } = require("../services/agmarknetService");
  const todayDMY = fmtDMY(new Date());
  const { records = [] } = await fetchMandiPrices({
    district,
    date: todayDMY,
    allowLatestFallback: false
  });

  for (const record of records) {
    const minPrice = Number(record.min_price) || 0;
    const maxPrice = Number(record.max_price) || 0;
    const modalPrice = Number(record.modal_price) || 0;
    const dbDate = normalizeDate(record.arrival_date);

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
  }

  return records.length;
};

const MIN_CROPS_PER_MANDI = 10;

/**
 * FARMER DASHBOARD
 */
exports.renderFarmerDashboard = async (req, res) => {

  // =? LOCATION (SESSION OR DEFAULT)
  const location = getSessionLocation(req);
  if (req.session.user) req.session.user.location = location;

    const today = new Date();
    const todayFormatted = fmtISO(today);
    const todayFormattedDMY = fmtDMY(today);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayFormatted = fmtISO(yesterday);
    const yesterdayFormattedDMY = fmtDMY(yesterday);

    const savedCrops = await Crop.find().lean();
    const savedCropMap = new Map(savedCrops.map(crop => [crop.key || crop.name, crop]));
    const cropCatalog = crops
      .map(crop => savedCropMap.get(crop.crop) || crop)
      .filter(crop => crop.isActive !== false)
      .map(crop => ({ crop: crop.name || crop.crop, displayName: crop.displayName, image: crop.image }));
    const builtInNames = new Set(crops.map(crop => crop.crop));
    savedCrops.forEach(crop => {
      if (crop.isActive !== false && !builtInNames.has(crop.key || crop.name)) cropCatalog.push({ crop: crop.name, displayName: crop.displayName, image: crop.image });
    });
    let cropsWithPrices = [];
    try {
      console.log(`?? Fetching prices for district: ${location.district}, mandi: ${location.mandi}`);
      const districtRegex = new RegExp("^" + escapeRegex(location.district) + "$", "i");
      const mandiRegex = buildMandiRegex(location.mandi);

      // 1. Get today's records for this district + mandi
      let todayRecords = await MandiPrice.find({
        district: { $regex: districtRegex },
        ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
        // Support both old (DD/MM/YYYY) and new (YYYY-MM-DD) stored formats
        date: { $in: [todayFormatted, todayFormattedDMY] }
      }).lean();

      console.log(`?? Found ${todayRecords.length} price records for district + mandi (Today)`);

      // Refresh when the selected mandi has fewer than the requested minimum.
      // The final allowlist filter below ensures vegetables/unapproved crops
      // are never shown even if the API returns them.
      const allowedTodayCropCount = new Set(
        todayRecords
          .map(record => String(record.crop || "").toLowerCase().trim())
          .filter(name => cropCatalog.some(crop => {
            const configured = crop.crop.toLowerCase();
            return name === configured || name.includes(configured) || configured.includes(name);
          }))
      ).size;
      if (allowedTodayCropCount < MIN_CROPS_PER_MANDI) {
        try {
          const saved = await fetchAndStoreTodayPricesForDistrict(location.district);
          console.log(`?? Fetched & saved ${saved} records for ${location.district} (Today)`);
          todayRecords = await MandiPrice.find({
            district: { $regex: districtRegex },
            ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
            date: { $in: [todayFormatted, todayFormattedDMY] }
          }).lean();
        } catch (fetchErr) {
          console.warn("?? Unable to fetch today's prices:", fetchErr.message);
        }
      }

      if (todayRecords.length === 0) {
        const latestDate = await getLatestDateForMandi({
          district: location.district,
          mandi: location.mandi
        });
        if (latestDate) {
          todayRecords = await MandiPrice.find({
            district: { $regex: districtRegex },
            ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
            date: latestDate
          }).lean();
          console.log(`?? Falling back to latest mandi date ${latestDate} with ${todayRecords.length} records`);
        }
      }

      // 2. Get yesterday's records for trend comparison
      const yesterdayRecords = await MandiPrice.find({
        district: { $regex: districtRegex },
        ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
        date: { $in: [yesterdayFormatted, yesterdayFormattedDMY] }
      }).lean();

      const selectBestRecordByCrop = records => {
        const recordMap = new Map();

        for (const record of records) {
          const cropName = record.crop;
          if (!recordMap.has(cropName) || record.modalPrice > recordMap.get(cropName).modalPrice) {
            recordMap.set(cropName, record);
          }
        }

        return recordMap;
      };

      const todayCropMap = selectBestRecordByCrop(todayRecords);
      const yesterdayCropMap = selectBestRecordByCrop(yesterdayRecords);
      const cropNames = Array.from(todayCropMap.keys());

      cropsWithPrices = cropNames.map(cropName => {
        const todayRecord = todayCropMap.get(cropName) || null;
        const yesterdayRecord = yesterdayCropMap.get(cropName) || null;

        // Keyword alias map — handles mandi API names that don't exactly match config
        const cropAliasMap = {
          "onion": "Onion",
          "tomato": "Tomato",
          "sweet potato": "Sweet Potato",
          "potato": "Potato",
          "brinjal": "Brinjal",
          "wheat": "Wheat",
          "rice": "Rice",
          "maize": "Maize",
          "jowar": "Jowar",
          "bajra": "Bajra",
          "bajari": "Bajra",
          "ragi": "Ragi",
          "nachani": "Ragi",
          "moong": "Moong",
          "mung": "Moong",
          "green gram": "Moong",
          "tur": "Tur",
          "arhar": "Tur",
          "urad": "Urad",
          "black gram": "Urad",
          "masur": "Masur",
          "lentil": "Lentil",
          "gram": "Gram",
          "chana": "Gram",
          "bengal gram": "Gram",
          "soybean": "Soybean",
          "soya": "Soybean",
          "groundnut": "Groundnut",
          "ground nut seed": "Groundnut",
          "peanut": "Groundnut",
          "cotton": "Cotton",
          "sugarcane": "Sugarcane",
          "chilly capsicum": "Capsicum",
          "green chilli": "Green Chilli",
          "dry chillies": "Chilli",
          "chilli": "Chilli",
          "chilly": "Chilli",
          "capsicum": "Capsicum",
          "cabbage": "Cabbage",
          "kobi": "Cabbage",
          "kobhi": "Cabbage",
          "cauliflower": "Cauliflower",
          "phulkobi": "Cauliflower",
          "phool gobi": "Cauliflower",
          "flower": "Cauliflower",
          "carrot": "Carrot",
          "radish": "Radish",
          "beetroot": "Beetroot",
          "beatroot": "Beetroot",
          "kakadi": "Cucumber",
          "cucumbar": "Cucumber",
          "cucumber": "Cucumber",
          "bitter gourd": "Bitter Gourd",
          "karela": "Bitter Gourd",
          "ridgeguard": "Ridge Gourd",
          "ridge gourd": "Ridge Gourd",
          "dodka": "Ridge Gourd",
          "snake gourd": "Snake Gourd",
          "drumstick": "Drumstick",
          "ladies finger": "Ladies Finger",
          "bhindi": "Ladies Finger",
          "okra": "Ladies Finger",
          "beans": "Beans",
          "french beans": "French Beans",
          "cluster beans": "Cluster Beans",
          "guar": "Guar",
          "gaur": "Guar",
          "gavar": "Guar",
          "spinach": "Spinach",
          "palak": "Spinach",
          "methi": "Methi",
          "fenugreek": "Methi",
          "coriander": "Coriander",
          "mint": "Mint",
          "banana": "Banana",
          "pomegranate": "Pomegranate",
          "orange": "Orange",
          "mango": "Mango",
          "papaya": "Papaya",
          "guava": "Guava",
          "pineapple": "Pineapple",
          "watermelon": "Watermelon",
          "water melon": "Watermelon",
          "lemon": "Lemon",
          "sweet lime": "Mousambi",
          "mousambi": "Mousambi",
          "lime": "Lime",
          "custard apple": "Custard Apple",
          "apple": "Apple",
          "grapes": "Grapes",
          "chikoo": "Chikoo",
          "sapota": "Chikoo",
          "amla": "Amla",
          "gooseberry": "Amla",
          "turmeric": "Turmeric",
          "ginger": "Ginger",
          "garlic": "Garlic",
          "cumin": "Cumin",
          "jeera": "Cumin",
          "mustard": "Mustard",
          "safflower": "Safflower",
          "sesamum": "Sesamum",
          "sesame": "Sesamum",
          "til": "Sesamum",
          "sunflower": "Sunflower",
          "barley": "Barley",
          "gur": "Gur",
          "jaggery": "Gur",
          "tamarind": "Tamarind",
          "green peas": "Green Peas",
          "peas": "Green Peas",
          "cowpea": "Cowpea",
        };

        // Find image from config — alias map first, then exact, then fuzzy
        const cropNameLower = cropName.toLowerCase().trim();

        // 1. Check alias map (handles "Onion Big", "Dry Chillies", "Urad Black" etc.)
        let matchedCropName = null;
        for (const [keyword, canonical] of Object.entries(cropAliasMap)) {
          if (cropNameLower.includes(keyword)) {
            matchedCropName = canonical;
            break;
          }
        }

        let cropConfig = matchedCropName
          ? cropCatalog.find(c => c.crop === matchedCropName)
          : null;

        // 2. Exact match
        if (!cropConfig) {
          cropConfig = cropCatalog.find(c => c.crop.toLowerCase() === cropNameLower);
        }
        // 3. Config name inside mandi name (e.g. "Chilli" in "Dry Chillies")
        if (!cropConfig) {
          cropConfig = cropCatalog.find(c => cropNameLower.includes(c.crop.toLowerCase()));
        }
        // 4. Mandi name inside config name
        if (!cropConfig) {
          cropConfig = cropCatalog.find(c => c.crop.toLowerCase().includes(cropNameLower));
        }

        const image = cropConfig ? cropConfig.image : "/images/logo.png";
        const todayPrice = todayRecord ? todayRecord.modalPrice : 0;
        const yesterdayPrice = yesterdayRecord ? yesterdayRecord.modalPrice : 0;

        // Calculate trend only when both days exist
        let trend = "same";
        if (todayPrice > 0 && yesterdayPrice > 0) {
          if (todayPrice > yesterdayPrice) trend = "up";
          else if (todayPrice < yesterdayPrice) trend = "down";
        }

        return {
          name: cropName,
          crop: cropName,
          allowed: Boolean(cropConfig),
          image,
          minPrice: todayRecord?.minPrice || 0,
          maxPrice: todayRecord?.maxPrice || 0,
          modalPrice: todayPrice || 0,
          jdPrice:
            todayRecord?.jdPrice ||
            (todayPrice > 0
              ? todayPrice + 15
              : 0),
          mandi: todayRecord?.mandi || location.mandi,
          updated: todayRecord?.date || todayFormatted,
          trend,
          yesterdayPrice
        };
      })
        .filter(crop => crop.allowed && (crop.modalPrice > 0 || crop.jdPrice > 0))
        .sort((a, b) => {
          const aHasToday = a.updated === todayFormatted || a.updated === todayFormattedDMY;
          const bHasToday = b.updated === todayFormatted || b.updated === todayFormattedDMY;

          if (aHasToday !== bHasToday) {
            return aHasToday ? -1 : 1;
          }

          return (b.modalPrice || 0) - (a.modalPrice || 0);
        });

      console.log(`? Mapped ${cropsWithPrices.length} unique crops`);

    } catch (err) {
      console.error("=? Error fetching crop prices:", err.message);
      // Fallback to crops config without prices
      cropsWithPrices = cropCatalog.map(crop => ({
        name: crop.crop,
        image: crop.image,
        price: "N/A",
        minPrice: 0,
        maxPrice: 0,
        modalPrice: 0,
        jdPrice: 0,
        mandi: location.mandi,
        updated: "N/A"
      }));
    }

  // <& WEATHER
  let weather = null;
  let weatherAlert = "NORMAL";

  try {
    weather = await weatherService.getWeatherByCity(location.district);
    weatherAlert = weather?.alert || "NORMAL";
  } catch (err) {
    console.error("Weather API error:", err.message);
  }

  // =? SMART MESSAGE (weather ? supply ? price insight)
  const lang = req.cookies.lang || "en";
  const smartMessage = generateSmartMessage(weatherAlert, lang);

  // =? FARMER'S SELL REQUESTS (for pickup status)
  const sellRequests = req.session.user
    ? await SellRequest.find({ farmerId: req.session.user.id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean()
    : [];

  res.render("farmer/dashboard", {
    user: req.session.user || null,
    crops: cropsWithPrices,
    sellRequests,
    location,
    weather,
    weatherAlert,
    smartMessage,
    maharashtraMandis,
    locationLabels,
    cropLabels,
    formatCropName,
    formatPricePerKg,
    lang
  });
};

/**
 * =? GPS LOCATION DETECTION
 */
exports.detectLocation = async (req, res) => {
  const { lat, lon } = req.body;

  try {
    const geoRes = await axios.get(
      "https://nominatim.openstreetmap.org/reverse",
      {
        params: { format: "json", lat, lon },
        headers: {
          "User-Agent": "JD-Solution/1.0 (Info@jdsolutionss.com)"
        },
        timeout: 5000
      }
    );

    const address = geoRes.data.address || {};
    const district =
      address.state_district ||
      address.county ||
      address.city ||
      "Pune";

    const mandiList = maharashtraMandis[district] || ["Nearest Local APMC"];

    req.session.user.location = {
      district,
      state: address.state || "Maharashtra",
      mandi: mandiList[0] // default first mandi
    };

    res.json({ success: true });

  } catch (err) {
    console.warn("GPS failed ? fallback location");

  const location = {
  district: req.session.user.location?.district || "Pune",
  state: req.session.user.location?.state || "Maharashtra",
  mandi: req.session.user.location?.mandi || "Pune APMC"
};
    res.json({ success: true });
  }
};

/**
 *  MANUAL LOCATION + MANDI UPDATE
 */
exports.updateLocation = (req, res) => {
  const { district, mandi } = req.body;

  req.session.user.location = {
    district,
    state: "Maharashtra",
    mandi
  };

  res.json({ success: true });
};

/**
 * =? FETCH MANDI PRICES (on-demand API endpoint)
 */
exports.fetchPrices = async (req, res) => {
  const { district, mandi, todayOnly } = req.body;
  const MIN_CROPS_PER_MANDI = 10;
  const MAX_LOOKBACK_DAYS = 10;
  
  if (!district) {
    return res.status(400).json({ 
      success: false, 
      message: "District is required" 
    });
  }

  try {
    const { fetchMandiPrices } = require("../services/agmarknetService");

    console.log(`=
 Fetching prices on-demand for ${district}...`);
    
    const districtsToFetch = district === "ALL" 
      ? Object.keys(maharashtraMandis) 
      : [district];

    let totalSaved = 0;
    let errors = [];

    for (const d of districtsToFetch) {
      try {
        const mandiCropMap = new Map();
        const offsets = todayOnly ? [0] : Array.from({ length: MAX_LOOKBACK_DAYS }, (_, i) => i);

        for (const offset of offsets) {
          const fetchDate = new Date();
          fetchDate.setDate(fetchDate.getDate() - offset);

          const result = await fetchMandiPrices({
            district: d,
            date: fmtAPIDate(fetchDate),
            allowLatestFallback: false
          });
          const records = result.records || [];

          for (const record of records) {
            const minPrice = Number(record.min_price) || 0;
            const maxPrice = Number(record.max_price) || 0;
            const modalPrice = Number(record.modal_price) || 0;
            const dbDate = normalizeDate(record.arrival_date);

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
            totalSaved++;
          }

          for (const [mandiName, cropSet] of countUniqueCropsByMandi(records).entries()) {
            if (!mandiCropMap.has(mandiName)) {
              mandiCropMap.set(mandiName, new Set());
            }

            for (const crop of cropSet) {
              mandiCropMap.get(mandiName).add(crop);
            }
          }

          if (todayOnly) break;

          if (
            mandiCropMap.size > 0 &&
            Array.from(mandiCropMap.values()).every(
              cropSet => cropSet.size >= MIN_CROPS_PER_MANDI
            )
          ) {
            break;
          }
        }
      } catch (err) {
        console.error(`Error fetching/saving for ${d}:`, err.message);
        errors.push({ district: d, error: err.message });
      }
    }

    let todayCount = null;
    let latestDate = null;
    let latestCount = null;
    if (mandi) {
      const todayFormatted = fmtISO(new Date());
      const todayFormattedDMY = fmtDMY(new Date());
      const districtRegex = new RegExp("^" + escapeRegex(district) + "$", "i");
      const mandiRegex = buildMandiRegex(mandi);
      todayCount = await MandiPrice.countDocuments({
        district: { $regex: districtRegex },
        ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
        date: { $in: [todayFormatted, todayFormattedDMY] }
      });

      if (todayOnly && todayCount === 0) {
        try {
          await fetchMandiPrices({
            district,
            date: fmtAPIDate(new Date()),
            allowLatestFallback: true
          }).then(async result => {
            const records = result.records || [];
            for (const record of records) {
              const minPrice = Number(record.min_price) || 0;
              const maxPrice = Number(record.max_price) || 0;
              const modalPrice = Number(record.modal_price) || 0;
              const dbDate = normalizeDate(record.arrival_date);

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
            }
          });
        } catch (fallbackErr) {
          console.warn("Latest fallback fetch failed:", fallbackErr.message);
        }

        latestDate = await getLatestDateForMandi({ district, mandi });
        if (latestDate) {
          latestCount = await MandiPrice.countDocuments({
            district: { $regex: districtRegex },
            ...(mandiRegex ? { mandi: { $regex: mandiRegex } } : {}),
            date: latestDate
          });
        }
      }
    }

    res.json({
      success: true,
      message: todayOnly
        ? "Fetched today's mandi rates"
        : `Successfully processed ${districtsToFetch.length} districts with mandi backfill`,
      totalSaved,
      todayCount,
      latestDate,
      latestCount,
      errors: errors.length > 0 ? errors : null
    });

  } catch (error) {
    console.error("=? Error fetching prices:", error.message);
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to fetch prices" 
    });
  }
};

exports.renderWeatherForecast = async (req, res, next) => {
  try {
    const districtOptions = Object.keys(maharashtraMandis);
    const shouldAskLocation = !req.query.district;
    const location = getPublicLocation(req);
    if (req.session.user && req.query.district) {
      req.session.user.location = location;
    }
    const lang = (req.getLocale() || "en").toLowerCase();

    if (shouldAskLocation) {
      return res.render("weather/forecast", {
        user: req.session.user || null,
        location,
        weather: null,
        nextDays: [],
        locationLabels,
        cropLabels,
        formatCropName,
        districtOptions,
        askLocation: true,
        lang,
        cropWeatherAdvice: null,
        currentPage: "weather"
      });
    }

    const weather = await weatherService.getWeatherByCity(location.district);
    const forecast = weather?.forecast || [];
    const conditionLabels = {
      Clear: "स्वच्छ",
      Clouds: "ढगाळ",
      Rain: "पाऊस",
      Drizzle: "रिमझिम पाऊस",
      Thunderstorm: "वादळी पाऊस",
      Snow: "थंडी"
    };
    const rainLabels = {
      Rain: "पाऊस आहे",
      "No rain": "पाऊस नाही"
    };
    const dayLabels = {
      Sun: "रवि",
      Mon: "सोम",
      Tue: "मंगळ",
      Wed: "बुध",
      Thu: "गुरु",
      Fri: "शुक्र",
      Sat: "शनि"
    };
    const labelCondition = value =>
      lang === "mr" ? (conditionLabels[value] || value) : value;
    const labelRain = value =>
      lang === "mr" ? (rainLabels[value] || value) : value;

    const displayWeather = weather
      ? {
          ...weather,
          current: {
            ...weather.current,
            conditionLabel: labelCondition(weather.current.condition),
            rainfallLabel: labelRain(weather.current.rainfall)
          }
        }
      : null;
    const nextDays = (forecast.length > 3 ? forecast.slice(1, 4) : forecast.slice(0, 3))
      .map(day => ({
        ...day,
        dayLabel: lang === "mr" ? (dayLabels[day.day] || day.day) : day.day,
        conditionLabel: labelCondition(day.condition)
      }));
    const localCropNames = await getLocalWeatherCrops(location.district);
    const cropWeatherAdvice = getWeatherCropAdvice(weather, localCropNames, lang);

    res.render("weather/forecast", {
      user: req.session.user || null,
      location,
      weather: displayWeather,
      nextDays,
      locationLabels,
      cropLabels,
      formatCropName,
      districtOptions,
      askLocation: false,
      lang,
      cropWeatherAdvice,
      currentPage: "weather"
    });
  } catch (err) {
    next(err);
  }
};


// DEBUG: return recent saved mandi prices for a district (logged-in)
exports.debugMandiPrices = async (req, res) => {
  try {
    const district = req.query.district || req.session.user?.location?.district || 'Pune';
    const docs = await MandiPrice.find({ district })
      .sort({ date: -1, createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ success: true, count: docs.length, docs });
  } catch (err) {
    console.error('Debug mandi-prices error', err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};
