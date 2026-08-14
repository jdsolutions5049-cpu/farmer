const CLOUD = `https://res.cloudinary.com/duyxccrqc/image/upload/f_auto,q_auto,w_400,c_fill`;
const LOGO = `/images/logo.png`;

// Allowlist for farmer-facing mandi crop fetching. Vegetables and unrelated
// spices/commodities are intentionally excluded.
const entries = [
  ["Wheat", "Cereal", "1778579975419_ghx8r1"], ["Rice", "Cereal", "1778579980689_chazje"],
  ["Jowar", "Cereal", "1778579949140_blgvbw"], ["Bajra", "Cereal", "1778579958350_za62pf"],
  ["Maize", "Cereal", "1778579943577_bw4wid"], ["Barley", "Cereal"],
  ["Tur", "Pulse", "1778580914485_l9dtlp"], ["Gram", "Pulse", "Bengal_Gram_Gram_Whole_klqrdg"],
  ["Moong", "Pulse", "1778581144052_tnevha"], ["Urad", "Pulse"], ["Masur", "Pulse", "Lentil_Masur_Whole_bythrx"],
  ["Soybean", "Oilseed", "1778580892567_bdupui"], ["Groundnut", "Oilseed", "1778580898875_rmyddx"],
  ["Sesamum", "Oilseed", "Sesamum_odzeyy"], ["Sunflower", "Oilseed"], ["Safflower", "Oilseed", "Safflower_cyndve"],
  ["Mustard", "Oilseed", "Mustard_hpeku0"], ["Cotton", "Cash Crop", "1778580881774_hhdkgo"],
  ["Sugarcane", "Cash Crop"], ["Turmeric", "Cash Crop", "Turmeric_owhlvz"], ["Ginger", "Cash Crop"],
  ["Banana", "Fruit"], ["Pomegranate", "Fruit", "Dalim_nesyuu"], ["Orange", "Fruit"], ["Apple", "Fruit", "Apple_ncc03z"],
  ["Grapes", "Fruit", "Grapes_ztkyy4"], ["Mango", "Fruit", "Mango_s9uzir"], ["Papaya", "Fruit", "Papaya_fejre1"],
  ["Guava", "Fruit", "Guava_gclgru"], ["Pineapple", "Fruit", "Pineapple_cvwkro"], ["Watermelon", "Fruit", "Water_Melon_dawzor"],
  ["Lemon", "Fruit", "Lemon_vwi3jt"], ["Lime", "Fruit", "Lime_j7mxlz"], ["Mousambi", "Fruit", "Mousambi_Sweet_Lime_wavczj"],
  ["Chikoo", "Fruit", "Chikoo_Sapota_popz54"], ["Custard Apple", "Fruit", "Custard_Apple_l2q4ew"],
  ["Amla", "Fruit", "Amla_Indian_Gooseberry_ncogmi"], ["Ber", "Fruit", "Ber_Indian_Jujube_wwvqmo"]
];

module.exports = entries.map(([crop, category, image]) => ({
  crop, category, image: image ? `${CLOUD}/${image}` : LOGO,
  ...(crop === "Jowar" ? { displayName: "Jowar (Sorghum)" } : {})
}));
