const express = require("express");
const { login, verifyLoginOtp, resendLoginOtp } = require("../controllers/authController");
const { rateLimit } = require("../utils/rateLimit");
const router  = express.Router();

// Basic brute-force / spam guards on top of the password-lockout and OTP cooldown
// already enforced inside the controller.
const loginLimiter  = rateLimit({ windowMs: 15 * 60000, max: 20 });
const otpLimiter     = rateLimit({ windowMs: 15 * 60000, max: 20 });

router.post("/login",       loginLimiter, login);
router.post("/verify-otp",  otpLimiter,   verifyLoginOtp);
router.post("/resend-otp",  otpLimiter,   resendLoginOtp);

module.exports = router;
