const express = require("express");
const cookieParser = require("cookie-parser");
const i18n = require("i18n");
const path = require("path");
const app = express();
const session = require("express-session");
const langMiddleware = require("./middlewares/langMiddleware");
const adminRoutes = require("./routes/admin");

i18n.configure({
  locales: ["en", "mr"],
  directory: path.join(__dirname, "locales"),
  defaultLocale: "en",
  cookie: "lang",
  autoReload: true,
  updateFiles: false,
  syncFiles: false
});

 
 
 
// Crop images are converted to a data URL by the admin form (max 2 MB).
app.use(express.json({ limit: "3mb" }));
app.use(express.urlencoded({ extended: true, limit: "3mb" }));
app.use(cookieParser());
app.use(i18n.init);
app.use(langMiddleware); 
app.use(
  session({
    secret: "jd_solution_secret_key",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 day
  })
);

app.use((req, res, next) => {
  res.locals.flash = req.session?.flash || null;
  if (req.session?.flash) {
    delete req.session.flash;
  }
  next();
});
 
 
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

 
app.use(express.static(path.join(__dirname, "public")));

 
app.use("/", require("./routes/index"));
app.use("/", require("./routes/lang"));
app.use("/", require("./routes/authPages"));
app.use("/auth", require("./routes/auth"));
app.use("/", require("./routes/dashboard"));
app.use("/", require("./routes/sell"));
app.use("/admin", adminRoutes);

// 404 Handler
app.all(/(.*)/, (req, res, next) => {
  // Ignore common browser/technical requests to avoid log pollution
  if (req.originalUrl === '/favicon.ico' || req.originalUrl.startsWith('/.well-known')) {
    return res.status(404).end();
  }

  const AppError = require("./utils/AppError");
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Global Error Handler
const globalErrorHandler = require("./middlewares/errorMiddleware");
app.use(globalErrorHandler);

module.exports = app;
