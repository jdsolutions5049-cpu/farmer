const { setFlash } = require("../utils/flash");

exports.isLoggedIn = (req, res, next) => {
  if (!req.session.user) {
    // Return JSON for API/fetch requests (e.g. sell-crop)
    const wantsJson =
      req.xhr ||
      req.headers.accept?.includes("application/json") ||
      req.headers["content-type"]?.includes("application/json");
    if (wantsJson) {
      return res.status(401).json({ message: "Please log in to continue" });
    }
    setFlash(req, "error", "You must be signed in first!", {
      key: "must_sign_in_first"
    });
    return res.redirect("/auth/login");
  }
  next();
};
