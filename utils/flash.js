const setFlash = (req, type, message, options = {}) => {
  if (!req.session) return;
  req.session.flash = {
    type,
    message,
    ...options
  };
};

module.exports = {
  setFlash
};
