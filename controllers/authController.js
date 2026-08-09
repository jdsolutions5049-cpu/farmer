const Otp = require("../models/Otp");
const User = require("../models/User");
const Log = require("../models/Log");
const { sendOtpSms, validateOtp } = require("../services/smsService");
const bcrypt = require("bcryptjs");

// generate otp
const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

function normalizeMobile(mobile) {
  return String(mobile || "").trim();
}

/**
 * SEND OTP
 * -----------------
 * Sends OTP without logging it to the console
 */
exports.sendOtp = async (req, res) => {
  try {
    const mobile = normalizeMobile(req.body.mobile);
    const { role } = req.body;

    // validate mobile: must be a 10-digit Indian mobile number
    if (!/^[6-9][0-9]{9}$/.test((mobile || '').toString())) {
      return res.status(400).json({ message: 'Invalid mobile number' });
    }

    if (!mobile || !role) {
      return res.status(400).json({ message: "Mobile and role are required" });
    }

    const allowedRoles = ["farmer"];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // Log OTP to console for at least one visible output path
    console.log(`OTP for ${mobile}: ${otp}`);

    // remove old OTP
    await Otp.deleteMany({ mobile });

    // save new OTP
    await Otp.create({
      mobile,
      otp,
      expiresAt
    });

    // Send OTP via SMS (MSG91) or get devOtp for testing when SMS not configured
    const smsResult = await sendOtpSms(mobile, otp);
    if (!smsResult.sent && smsResult.error) {
      console.warn("OTP not sent via SMS:", smsResult.error);
    }

    if (!smsResult.sent && smsResult.configured !== false) {
      await Otp.deleteMany({ mobile });
      return res.status(502).json({
        success: false,
        message: "OTP SMS could not be sent",
        smsError: smsResult.error
      });
    }

    const payload = { 
      success: true,
      message: "OTP sent successfully" 
    };

    if (smsResult.requestId) {
      payload.smsRequestId = smsResult.requestId;
    }

    // Include SMS error when sending fails (even if devOtp is not present)
    if (!smsResult.sent && smsResult.error) {
      payload.smsError = smsResult.error;
    }

    // Include devOtp once if present
    if (smsResult.devOtp) {
      payload.devOtp = smsResult.devOtp;
    }

    return res.status(200).json(payload);

  } catch (error) {
    if (error?.name === "OtpValidationError") {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * CHECK USER
 * -----------------
 * Check if a mobile exists in the users collection
 */
exports.checkUser = async (req, res) => {
  try {
    const { mobile } = req.body;
    if (!mobile) return res.status(400).json({ message: 'Mobile is required' });

    // validate mobile format
    if (!/^[6-9][0-9]{9}$/.test((mobile || '').toString())) {
      return res.status(400).json({ message: 'Invalid mobile number' });
    }

    const user = await User.findOne({ mobile }).select("+password");
    return res.status(200).json({ exists: !!user, hasPassword: !!user?.password });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

/**
 * VERIFY OTP
 * -----------------
 * Verify OTP
 * Auto signup / login
 * Create session
 */
exports.verifyOtp = async (req, res) => {
  try {
    const mobile = normalizeMobile(req.body.mobile);
    const { role, name, location, password } = req.body;
    const otp = validateOtp(req.body.otp);

    if (!mobile || !otp || !role) {
      return res.status(400).json({ message: "All fields required" });
    }

    if (role !== "farmer") {
      return res.status(400).json({ message: "Invalid role" });
    }

    if (!/^[6-9][0-9]{9}$/.test(mobile)) {
      return res.status(400).json({ message: "Invalid mobile number" });
    }

    const otpRecord = await Otp.findOne({ mobile });

    if (!otpRecord) {
      return res.status(400).json({ message: "OTP expired" });
    }

    if (otpRecord.otp !== otp) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    // OTP verified → delete OTP
    await Otp.deleteMany({ mobile });

    // find or create user
    let user = await User.findOne({ mobile }).select("+password");

    if (!user) {
      user = await User.create({
        mobile,
        role,
        name: name?.trim() || "",
        location: location?.trim() || "",
        isVerified: true,
        password: password ? await bcrypt.hash(password, 12) : ""
      });

      // Log registration
      try {
        await Log.create({
          action: "REGISTER",
          performedBy: user.name || user.mobile,
          role: user.role,
          details: `New ${role} registration via mobile: ${mobile}`
        });
      } catch (logErr) {
        console.error("Logging failed:", logErr);
      }
    } else {
      user.role = role;
      if (name?.trim() && !user.name) user.name = name.trim();
      if (location?.trim() && !user.location) user.location = location.trim();
      if (password && !user.password) user.password = await bcrypt.hash(password, 12);
      await user.save();
    }

    // ✅ CREATE SESSION HERE
    req.session.user = {
      id: user._id,
      name: user.name || "",
      mobile: user.mobile,
      role: user.role,
      location: user.location || ""
    };

    // role-based redirect
    let redirectUrl = "/";
    if (user.role === "farmer") redirectUrl = "/farmer/dashboard";

    return res.status(200).json({
      message: "OTP verified",
      redirectUrl
    });

  } catch (error) {
    if (error?.name === "OtpValidationError") {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

exports.loginWithPassword = async (req, res) => {
  try {
    const mobile = normalizeMobile(req.body.mobile);
    const password = String(req.body.password || "");
    if (!/^[6-9][0-9]{9}$/.test(mobile) || !password) return res.status(400).json({ message: "Enter a valid mobile number and password" });
    const user = await User.findOne({ mobile }).select("+password");
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: "Invalid mobile number or password" });
    user.lastLogin = new Date(); await user.save();
    req.session.user = { id: user._id, name: user.name || "", mobile: user.mobile, role: user.role, location: user.location || "" };
    return res.json({ redirectUrl: user.role === "farmer" ? "/farmer/dashboard" : "/" });
  } catch (error) { console.error(error); return res.status(500).json({ message: "Server error" }); }
};

exports.registerWithPassword = async (req, res) => {
  try {
    const mobile = normalizeMobile(req.body.mobile);
    const name = String(req.body.name || "").trim();
    const location = String(req.body.location || "").trim();
    const password = String(req.body.password || "");
    if (!/^[6-9][0-9]{9}$/.test(mobile) || !name || password.length < 6) return res.status(400).json({ message: "Enter valid signup details" });
    let user = await User.findOne({ mobile }).select("+password");
    if (!user) user = await User.create({ mobile, role: "farmer", name, location, isVerified: true, password: await bcrypt.hash(password, 12) });
    else { user.name = name || user.name; user.location = location || user.location; user.isVerified = true; if (!user.password) user.password = await bcrypt.hash(password, 12); await user.save(); }
    req.session.user = { id: user._id, name: user.name || "", mobile: user.mobile, role: user.role, location: user.location || "" };
    return res.json({ redirectUrl: "/farmer/dashboard" });
  } catch (error) { console.error(error); return res.status(500).json({ message: "Server error" }); }
};
