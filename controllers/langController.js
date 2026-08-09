exports.changeLanguage = (req, res) => {
  const lang = req.params.lang;

  if (!["en", "mr"].includes(lang)) {
    return res.redirect("/");
  }

  res.cookie("lang", lang, { maxAge: 30 * 24 * 60 * 60 * 1000 });
  res.redirect(req.get("Referrer") || "/");
};
