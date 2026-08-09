/**
 * SMS service for sending OTP.
 * - If MSG91_AUTH_KEY is set: sends OTP via MSG91 (India) SendOTP API.
 * - Otherwise: returns devOtp so the app can show it on the verify page (for testing).
 */

const axios = require("axios");

const MSG91_SEND_OTP_URL = "https://control.msg91.com/api/v5/flow/";
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

/**
 * Validate OTP: must be exactly 6 numeric digits.
 * Throws an error if invalid.
 */
function validateOtp(otp) {
  const value = String(otp).trim();
  if (!/^\d{6}$/.test(value)) {
    const err = new Error("Invalid OTP format: expected 6 numeric digits");
    err.name = "OtpValidationError";
    throw err;
  }
  return value;
}

function normalizeMobile(mobile) {
  const value = String(mobile || "").trim();
  if (!INDIAN_MOBILE_REGEX.test(value)) {
    const err = new Error("Invalid mobile number: expected a 10-digit Indian mobile number");
    err.name = "MobileValidationError";
    throw err;
  }
  return `91${value}`;
}

function maskConfigValue(value) {
  if (!value) return "";
  if (value.length <= 8) return "*".repeat(value.length);
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

/**
 * Send OTP to mobile via SMS (when configured) or return OTP for dev display.
 * @param {string} mobile - 10-digit Indian mobile number
 * @param {string} otp - 6-digit OTP
 * @returns {Promise<{ sent: boolean, configured?: boolean, requestId?: string, devOtp?: string, error?: string }>}
 */
async function sendOtpSms(mobile, otp) {
  const normalizedOtp = validateOtp(otp);
  const mobileWithCountry = normalizeMobile(mobile);

  const authKeySource = process.env.MSG91_AUTH_KEY ?? process.env.MSG91_AUTHKEY;
  const authKey = (authKeySource || "").trim();

  if (!authKey) {
    console.error("MSG91_AUTH_KEY is missing in environment variables.");
    return { sent: false, configured: false, error: "SMS configuration missing (authkey)", devOtp: normalizedOtp };
  }

  const templateId = (process.env.MSG91_TEMPLATE_ID || "").trim();
  if (!templateId) {
    return { sent: false, configured: false, error: "SMS configuration missing (template_id)", devOtp: normalizedOtp };
  }

  try {
    const payload = {
      template_id: templateId,
      recipients: [
        {
          mobiles: mobileWithCountry,
          OTP: normalizedOtp
        }
      ]
    };

    const res = await axios.post(MSG91_SEND_OTP_URL, payload, {
      timeout: 10000,
      headers: {
        accept: "application/json",
        authkey: authKey,
        "content-type": "application/json"
      }
    });
    const data = res.data;

    if (data && data.type === "success") {
      const requestId = data.request_id || data.message || "";
      console.log(
        `MSG91 OTP accepted: requestId=${requestId || "n/a"} template=${maskConfigValue(templateId)} mobile=${mobileWithCountry}`
      );
      return { sent: true, configured: true, requestId };
    }

    const errMsg =
      data?.message || (typeof data === "string" ? data : "MSG91 unknown response");

    if (typeof errMsg === "string" && errMsg.toLowerCase().includes("authentication")) {
      return { sent: false, configured: true, error: "MSG91 authentication failed. Check MSG91_AUTH_KEY.", devOtp: normalizedOtp };
    }

    console.warn("MSG91 OTP not sent:", errMsg);
    return { sent: false, configured: true, error: String(errMsg), devOtp: normalizedOtp };
  } catch (err) {
    const body = err.response?.data;
    const msg = body?.message || (typeof body === "string" ? body : err.message);
    const status = err.response?.status;
    console.error("MSG91 OTP send error:", status, msg || err.message);

    if (status === 400) {
      console.error(`MSG91 template config: MSG91_TEMPLATE_ID=${maskConfigValue(templateId)}`);
      return {
        sent: false,
        configured: true,
        error: "MSG91 template_id is missing, incorrect, or archived. Verify MSG91_TEMPLATE_ID in the MSG91 SendOTP template panel.",
        devOtp: normalizedOtp
      };
    }

    if (status === 401 || status === 403 || /auth/i.test(String(msg))) {
      return { sent: false, configured: true, error: "MSG91 authentication failed. Verify MSG91_AUTH_KEY.", devOtp: normalizedOtp };
    }

    if (body && typeof body === "object") {
      console.error("MSG91 full response:", JSON.stringify(body));
    }

    return { sent: false, configured: true, error: String(msg || err.message), devOtp: normalizedOtp };
  }
}

module.exports = { sendOtpSms, validateOtp };
