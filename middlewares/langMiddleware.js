module.exports = (req, res, next) => {
  const lang = req.cookies?.lang || "en";

  res.locals.t = typeof req.__ === "function" ? (key) => req.__(key) : (key) => key;
  res.locals.currentLang = lang;
  res.locals.lang = lang;

  next();
};
