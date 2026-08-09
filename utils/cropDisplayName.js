const cropLabels = require("../config/cropLabels");

const normalizeCropName = value =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");

const normalizedLabels = Object.entries(cropLabels).reduce((labels, [key, value]) => {
  labels[normalizeCropName(key)] = value;
  return labels;
}, {});

const getCropLabel = cropName => {
  const name = String(cropName || "").trim();
  if (!name) return "";

  return cropLabels[name] || normalizedLabels[normalizeCropName(name)] || "";
};

const formatCropName = (cropName, lang = "en") => {
  const name = String(cropName || "").trim();
  if (!name) return "";

  const label = getCropLabel(name);
  if (lang === "mr" && label && label !== name) return `${label} (${name})`;

  return name;
};

module.exports = {
  cropLabels,
  getCropLabel,
  formatCropName
};
