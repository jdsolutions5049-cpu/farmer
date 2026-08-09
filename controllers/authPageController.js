exports.renderLogin = (req, res) => {
  if (req.session.user) {
    return res.redirect("/farmer/dashboard");
  }

  res.render("auth/login");
};

exports.renderSignup = (req, res) => {
  if (req.session.user) {
    return res.redirect("/farmer/dashboard");
  }

  res.render("auth/signup");
};

exports.renderVerifyOtp = (req, res) => {
  const { mobile, role, name, location } = req.query;
  res.render("auth/verifyOtp", { mobile, role, name, location });
};
