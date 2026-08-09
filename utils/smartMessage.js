/**
 * Smart Price Insight based on Weather -> Supply -> Price Logic:
 *
 * Weather Condition    | Supply    | Price in Mandi
 * ---------------------|-----------|------------------
 * Good weather         | High      | Low / Stable
 * Drought/Heatwave     | Low       | High
 * Floods/Heavy rain    | Very Low  | Very High
 * Heatwave/Frost       | Low       | High
 * Unseasonal rain      | Unstable  | Unstable
 */

const messages = {
  en: {
    GOOD_WEATHER:
      "Good weather expected. Supply normal. Prices likely to remain stable.",
    HEATWAVE:
      "High heat expected. Supply may drop. Consider early selling.",
    FROST:
      "Cold/frost expected. Supply may reduce. Prices may rise.",
    FLOODS:
      "Heavy rain expected. Supply likely to drop sharply. Prices may rise significantly.",
    RAIN:
      "Rain expected. Harvest may delay. Prices may increase.",
    UNSEASONAL_RAIN:
      "Unseasonal rain expected. Supply unpredictable. Prices may fluctuate.",
    FALLBACK:
      "Check weather for price insight. Market conditions may vary."
  },
  mr: {
    GOOD_WEATHER:
      "चांगले हवामान अपेक्षित. पुरवठा सामान्य. भाव स्थिर राहण्याची शक्यता.",
    HEATWAVE:
      "उष्णता अपेक्षित. पुरवठा कमी होऊ शकतो. लवकर विक्रीचा विचार करा.",
    FROST:
      "थंडी/गारवा अपेक्षित. पुरवठा कमी होऊ शकतो. भाव वाढू शकतात.",
    FLOODS:
      "जोरदार पाऊस अपेक्षित. पुरवठा खूप कमी होऊ शकतो. भाव लक्षणीयरीत्या वाढू शकतात.",
    RAIN:
      "पाऊस अपेक्षित. कापणी विलंब होऊ शकते. भाव वाढू शकतात.",
    UNSEASONAL_RAIN:
      "अकाली पाऊस अपेक्षित. पुरवठा अनिश्चित. भाव चढउतार होऊ शकतात.",
    FALLBACK:
      "किंमत अंतर्दृष्टीसाठी हवामान तपासा. बाजार परिस्थिती बदलू शकते."
  }
};

module.exports = function generateSmartMessage(weatherAlert, lang = "en") {
  const t = messages[lang] || messages.en;
  const key = weatherAlert && t[weatherAlert] ? weatherAlert : "FALLBACK";
  return t[key];
};
