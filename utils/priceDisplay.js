const marathiDigits = {
  0: "०",
  1: "१",
  2: "२",
  3: "३",
  4: "४",
  5: "५",
  6: "६",
  7: "७",
  8: "८",
  9: "९"
};

const toMarathiDigits = value =>
  String(value).replace(/[0-9]/g, digit => marathiDigits[digit]);

const trimPrice = value => {
  const fixed = Number(value).toFixed(2);
  return fixed.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
};

const formatPricePerKg = (pricePerQuintal, lang = "en") => {
  const price = Number(pricePerQuintal);
  if (!Number.isFinite(price) || price <= 0) return "";

  // Convert from Quintal (100kg) to 1kg
  const perKg = trimPrice(price / 100);
  if (lang === "mr") return `₹${toMarathiDigits(perKg)} / किलो`;

  return `Rs. ${perKg} / kg`;
};

module.exports = {
  formatPricePerKg,
  toMarathiDigits
};
