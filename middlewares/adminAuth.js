module.exports = function adminAuth(req, res, next) {
  if (!req.session.admin) {
    return res.redirect("/admin/login");
  }

  if (req.session.admin.role !== "admin") {
    return res.status(403).send("Access Denied");
  }

  next();
};
