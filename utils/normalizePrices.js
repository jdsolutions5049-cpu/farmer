module.exports = function normalize({
  raw,
  mandi,
  district,
  date
}) {
  return raw.map(r => ({
    crop: r.Commodity || r.crop,
    mandi,
    district,
    minPrice: Number(r.Min || r.min),
    maxPrice: Number(r.Max || r.max),
    modalPrice: Number(r.Modal || r.modal),
    jdPrice: Number(r.Modal || r.modal) + 15,
    date
  }));
};
