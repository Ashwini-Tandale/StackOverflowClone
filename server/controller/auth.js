import mongoose from "mongoose";
import crypto from "crypto";
import user from "../models/auth.js";
import pointsTransfer from "../models/pointsTransfer.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { UAParser } from "ua-parser-js";
import LoginHistory from "../models/loginHistory.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const LANGUAGE_OTP_TTL_MS = 10 * 60 * 1000;
const SUPPORTED_LANGUAGES = new Set(["en", "es", "hi", "pt", "zh", "fr"]);
const MOBILE_OTP_LANGUAGES = new Set(["en", "es", "hi", "pt", "zh"]);
const LOGIN_OTP_TTL_MS = 5 * 60 * 1000;

const normalizePhone = (value) => String(value).replace(/\D/g, "");

const hashResetToken = (token) =>
  crypto.createHash("sha256").update(token, "utf8").digest("hex");

const hashOtpCode = (code) =>
  crypto.createHash("sha256").update(code, "utf8").digest("hex");

const buildOtpMessage = (code, language, channel) => {
  const channelLabel = channel === "email" ? "email" : "mobile";
  return `Your OTP to switch app language to ${language.toUpperCase()} is ${code}. It expires in 10 minutes. Requested via ${channelLabel}.`;
};

const sendEmailOtp = async (to, message, subject = "Verification OTP") => {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || smtpUser;
  if (!smtpHost || !smtpUser || !smtpPass || !from) {
    throw new Error("SMTP config missing");
  }
  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465, // true for 465, false for other ports
    auth: { user: smtpUser, pass: smtpPass },
    tls: {
      rejectUnauthorized: false // Often needed for local dev/gmail
    }
  });
  await transporter.sendMail({
    from,
    to,
    subject,
    text: message,
  });
};

const sendMobileOtp = async (phone, message) => {
  // Integrate your SMS provider here (Twilio/Fast2SMS/etc).
  // For now, this logs in server and returns success so local development can continue.
  console.log(`[SMS OTP] to ${phone}: ${message}`);
};

const trackLogin = async (req, userId) => {
  try {
    const ua = req.headers["user-agent"];
    const parser = new UAParser(ua);
    const result = parser.getResult();

    const ip = req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress;

    let deviceType = result.device.type || "Desktop";
    if (deviceType === "Desktop" && result.os.name && ["Windows", "Mac OS", "Linux"].includes(result.os.name)) {
      deviceType = "Laptop/Desktop";
    }

    await LoginHistory.create({
      userId,
      browser: `${result.browser.name || "Unknown"} ${result.browser.version || ""}`.trim(),
      os: `${result.os.name || "Unknown"} ${result.os.version || ""}`.trim(),
      device: deviceType,
      ip: ip,
    });
  } catch (error) {
    console.error("Error tracking login history:", error);
  }
};

export const Signup = async (req, res) => {
  const { name, email, password, phone } = req.body;
  try {
    const exisitinguser = await user.findOne({ email });
    if (exisitinguser) {
      return res.status(404).json({ message: "User already exist" });
    }
    let normalizedPhone;
    if (phone != null && String(phone).trim() !== "") {
      normalizedPhone = normalizePhone(phone);
      if (!normalizedPhone) {
        return res.status(400).json({ message: "Invalid phone number" });
      }
      const phoneTaken = await user.findOne({ phone: normalizedPhone });
      if (phoneTaken) {
        return res.status(404).json({ message: "Phone already registered" });
      }
    }
    const hashpassword = await bcrypt.hash(password, 12);
    const newuser = await user.create({
      name,
      email,
      password: hashpassword,
      ...(normalizedPhone ? { phone: normalizedPhone } : {}),
      preferredLanguage: "en",
    });
    const token = jwt.sign(
      { email: newuser.email, id: String(newuser._id) },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Track login on signup
    await trackLogin(req, newuser._id);

    res.status(200).json({ data: newuser, token });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};

export const requestLanguageSwitchOtp = async (req, res) => {
  try {
    const id = String(req.userid ?? "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const language = String(req.body?.language ?? "").trim().toLowerCase();
    if (!SUPPORTED_LANGUAGES.has(language)) {
      return res.status(400).json({ message: "Unsupported language" });
    }
    const existing = await user.findById(id);
    if (!existing) {
      return res.status(404).json({ message: "User unavailable" });
    }
    if (existing.preferredLanguage === language) {
      return res.status(200).json({
        message: "Language already active",
        data: { preferredLanguage: existing.preferredLanguage },
      });
    }

    const channel = language === "fr" ? "email" : "mobile";
    if (channel === "email" && !existing.email) {
      return res
        .status(400)
        .json({ message: "Email is required for French language verification" });
    }
    if (channel === "mobile") {
      if (!MOBILE_OTP_LANGUAGES.has(language)) {
        return res.status(400).json({ message: "Invalid language for mobile OTP" });
      }
      if (!existing.phone) {
        return res
          .status(400)
          .json({ message: "Phone number is required for this language switch" });
      }
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const message = buildOtpMessage(otpCode, language, channel);
    if (channel === "email") {
      await sendEmailOtp(existing.email, message, "Language change verification OTP");
    } else {
      await sendMobileOtp(existing.phone, message);
    }

    existing.languageChangeOtp = {
      codeHash: hashOtpCode(otpCode),
      expiresAt: new Date(Date.now() + LANGUAGE_OTP_TTL_MS),
      pendingLanguage: language,
      channel,
      destination: channel === "email" ? existing.email : existing.phone,
      requestedAt: new Date(),
    };
    await existing.save();

    const isProd = process.env.NODE_ENV === "production";
    return res.status(200).json({
      message: `OTP sent to your ${channel === "email" ? "email" : "mobile number"}`,
      data: {
        channel,
        pendingLanguage: language,
        ...(isProd ? {} : { devOtp: otpCode }),
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json("something went wrong..");
  }
};

export const verifyLanguageSwitchOtp = async (req, res) => {
  try {
    const id = String(req.userid ?? "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const language = String(req.body?.language ?? "").trim().toLowerCase();
    const otp = String(req.body?.otp ?? "").trim();
    if (!SUPPORTED_LANGUAGES.has(language)) {
      return res.status(400).json({ message: "Unsupported language" });
    }
    if (!otp || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "A valid 6-digit OTP is required" });
    }
    const existing = await user.findById(id);
    if (!existing) {
      return res.status(404).json({ message: "User unavailable" });
    }
    const pending = existing.languageChangeOtp;
    if (!pending?.codeHash || !pending?.pendingLanguage || !pending?.expiresAt) {
      return res.status(400).json({ message: "No pending language change OTP" });
    }
    if (pending.pendingLanguage !== language) {
      return res.status(400).json({ message: "OTP was requested for a different language" });
    }
    if (new Date(pending.expiresAt).getTime() < Date.now()) {
      existing.languageChangeOtp = undefined;
      await existing.save();
      return res.status(400).json({ message: "OTP expired. Please request a new one." });
    }
    if (hashOtpCode(otp) !== pending.codeHash) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    existing.preferredLanguage = language;
    existing.languageChangeOtp = undefined;
    await existing.save();

    return res.status(200).json({
      message: "Language updated successfully",
      data: { preferredLanguage: existing.preferredLanguage },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json("something went wrong..");
  }
};

export const forgotPassword = async (req, res) => {
  const { email, phone } = req.body;
  const emailTrim = email != null ? String(email).trim() : "";
  const phoneTrim = phone != null ? String(phone).trim() : "";
  const hasEmail = emailTrim.length > 0;
  const hasPhone = phoneTrim.length > 0;
  if ((hasEmail && hasPhone) || (!hasEmail && !hasPhone)) {
    return res.status(400).json({
      message: "Provide either email or phone number, not both.",
    });
  }
  try {
    let existing;
    if (hasEmail) {
      existing = await user.findOne({ email: emailTrim });
    } else {
      const n = normalizePhone(phoneTrim);
      if (!n) {
        return res.status(400).json({ message: "Invalid phone number" });
      }
      existing = await user.findOne({ phone: n });
    }
    if (!existing) {
      return res
        .status(404)
        .json({ message: "No account found with that email or phone." });
    }
    if (existing.lastPasswordResetRequestAt) {
      const elapsed =
        Date.now() -
        new Date(existing.lastPasswordResetRequestAt).getTime();
      if (elapsed < ONE_DAY_MS) {
        return res.status(429).json({
          message:
            "You can only request a password reset once per day. Please try again tomorrow.",
        });
      }
    }
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(rawToken);
    existing.passwordResetToken = tokenHash;
    existing.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    existing.lastPasswordResetRequestAt = new Date();
    await existing.save();
    res.status(200).json({
      message:
        "Use the reset code below to choose a new password. (In production this would be sent by email or SMS.)",
      resetToken: rawToken,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    return res
      .status(400)
      .json({ message: "Reset code and new password are required." });
  }
  if (String(newPassword).length < 8) {
    return res
      .status(400)
      .json({ message: "Password must be at least 8 characters." });
  }
  try {
    const tokenHash = hashResetToken(String(token).trim());
    const existing = await user.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });
    if (!existing) {
      return res
        .status(400)
        .json({ message: "Invalid or expired reset code. Request a new one." });
    }
    existing.password = await bcrypt.hash(newPassword, 12);
    existing.passwordResetToken = undefined;
    existing.passwordResetExpires = undefined;
    await existing.save();
    res.status(200).json({ message: "Password updated. You can log in now." });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const Login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const exisitinguser = await user.findOne({ email });
    if (!exisitinguser) {
      return res.status(404).json({ message: "User does not exist" });
    }

    const ispasswordcrct = await bcrypt.compare(
      password,
      exisitinguser.password
    );
    if (!ispasswordcrct) {
      return res.status(400).json({ message: "Invalid password" });
    }

    // Browser detection for conditional auth
    const ua = req.headers["user-agent"];
    const parser = new UAParser(ua);
    const browserName = parser.getBrowser().name;
    const deviceType = parser.getDevice().type;

    // Mobile time restriction check
    const isMobile = deviceType === "mobile" || deviceType === "tablet";
    if (isMobile) {
      const now = new Date();
      const hour = now.getHours();
      if (hour < 10 || hour >= 13) {
        return res.status(403).json({
          message: "Mobile access is only allowed between 10:00 AM and 01:00 PM."
        });
      }
    }

    const isMicrosoftBrowser = ["Edge", "IE"].includes(browserName);

    if (browserName === "Chrome") {
      const otpCode = String(crypto.randomInt(100000, 1000000));
      const otpHash = hashOtpCode(otpCode);

      exisitinguser.loginOtp = {
        codeHash: otpHash,
        expiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS),
      };
      await exisitinguser.save();

      const message = `Your login verification code is ${otpCode}. It expires in 5 minutes.`;
      const isProd = process.env.NODE_ENV === "production";

      // In a real app, sendEmailOtp would be called here.
      // Reusing sendEmailOtp logic if configured, otherwise log.
      try {
        await sendEmailOtp(exisitinguser.email, message, "Login Verification Code");
      } catch (err) {
        console.log("Email service error:", err.message);
        console.log("LOGIN OTP (fallback):", otpCode);
      }

      return res.status(200).json({
        otpRequired: true,
        email: exisitinguser.email,
        ...(isProd ? {} : { devOtp: otpCode }),
        message: "OTP sent to your email for verification (Chrome detected)"
      });
    }

    if (isMicrosoftBrowser) {
      // Direct login for Microsoft browsers
      const token = jwt.sign(
        { email: exisitinguser.email, id: String(exisitinguser._id) },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
      );
      await trackLogin(req, exisitinguser._id);
      return res.status(200).json({ data: exisitinguser, token });
    }

    // Edge or others - direct login
    const token = jwt.sign(
      { email: exisitinguser.email, id: String(exisitinguser._id) },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Track login
    await trackLogin(req, exisitinguser._id);

    res.status(200).json({ data: exisitinguser, token });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};
export const getallusers = async (req, res) => {
  try {
    const alluser = await user.find();
    res.status(200).json({ data: alluser });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};

export const getMe = async (req, res) => {
  try {
    const id = String(req.userid ?? "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const me = await user
      .findById(id)
      .select("-password -passwordResetToken -passwordResetExpires");
    if (!me) {
      return res.status(404).json({ message: "User unavailable" });
    }
    res.status(200).json({ data: me });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const searchUsers = async (req, res) => {
  try {
    const q = String(req.query.q ?? "").trim();
    if (!q) {
      return res.status(400).json({ message: "Search query (q) is required" });
    }
    const users = await user
      .find({
        $or: [
          { name: { $regex: q, $options: "i" } },
          { email: { $regex: q, $options: "i" } },
        ],
      })
      .select("_id name email about tags points joinDate");

    res.status(200).json({ data: users });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const transferPoints = async (req, res) => {
  try {
    const fromUserId = String(req.userid);
    const { toUserId, amount } = req.body ?? {};
    const toId = String(toUserId ?? "");
    const amt = Number(amount);

    if (!mongoose.Types.ObjectId.isValid(fromUserId)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (!mongoose.Types.ObjectId.isValid(toId)) {
      return res.status(400).json({ message: "Recipient unavailable" });
    }
    if (fromUserId === toId) {
      return res.status(400).json({ message: "Cannot transfer to yourself" });
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ message: "Transfer amount must be > 0" });
    }

    const sender = await user.findById(fromUserId);
    if (!sender) {
      return res.status(404).json({ message: "Sender unavailable" });
    }
    const receiver = await user.findById(toId);
    if (!receiver) {
      return res.status(404).json({ message: "Recipient unavailable" });
    }

    const senderPoints = Number(sender.points ?? 0);
    if (senderPoints <= 10) {
      return res.status(403).json({
        message: "You need more than 10 points to transfer points",
      });
    }
    if (amt > senderPoints) {
      return res.status(400).json({ message: "Insufficient points" });
    }

    // Try transaction first if possible, fallback if not (common in local dev)
    try {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await user.findByIdAndUpdate(
            fromUserId,
            { $inc: { points: -amt } },
            { new: true, session }
          );
          await user.findByIdAndUpdate(
            toId,
            { $inc: { points: amt } },
            { new: true, session }
          );
          await pointsTransfer.create(
            [{ fromUserId, toUserId: toId, amount: amt }],
            { session }
          );
        });
      } finally {
        session.endSession();
      }
    } catch (e) {
      // If transactions are not supported, do it without session
      if (
        String(e?.message).includes("Transaction numbers are only allowed") ||
        String(e?.message).includes("sessions are not supported")
      ) {
        await user.findByIdAndUpdate(fromUserId, { $inc: { points: -amt } });
        await user.findByIdAndUpdate(toId, { $inc: { points: amt } });
        await pointsTransfer.create({ fromUserId, toUserId: toId, amount: amt });
      } else {
        throw e;
      }
    }

    const [senderAfter, receiverAfter] = await Promise.all([
      user.findById(fromUserId).select("_id name points"),
      user.findById(toId).select("_id name points"),
    ]);

    res.status(200).json({
      data: {
        from: senderAfter,
        to: receiverAfter,
        amount: amt,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};
export const updateprofile = async (req, res) => {
  const { id: _id } = req.params;
  const { name, about, tags } = req.body.editForm;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }
  try {
    const updateprofile = await user.findByIdAndUpdate(
      _id,
      { $set: { name: name, about: about, tags: tags } },
      { new: true }
    );
    res.status(200).json({ data: updateprofile });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const addFriend = async (req, res) => {
  const { id: _id, friendId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }
  if (!mongoose.Types.ObjectId.isValid(friendId)) {
    return res.status(400).json({ message: "Friend unavailable" });
  }
  if (String(_id) === String(friendId)) {
    return res.status(400).json({ message: "Cannot add yourself" });
  }
  try {
    const [updatedUser, updatedFriend] = await Promise.all([
      user.findByIdAndUpdate(
        _id,
        { $addToSet: { friends: String(friendId) } },
        { new: true }
      ),
      user.findByIdAndUpdate(
        friendId,
        { $addToSet: { friends: String(_id) } },
        { new: true }
      ),
    ]);
    res.status(200).json({ data: { user: updatedUser, friend: updatedFriend } });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const removeFriend = async (req, res) => {
  const { id: _id, friendId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }
  if (!mongoose.Types.ObjectId.isValid(friendId)) {
    return res.status(400).json({ message: "Friend unavailable" });
  }
  try {
    const [updatedUser, updatedFriend] = await Promise.all([
      user.findByIdAndUpdate(
        _id,
        { $pull: { friends: String(friendId) } },
        { new: true }
      ),
      user.findByIdAndUpdate(
        friendId,
        { $pull: { friends: String(_id) } },
        { new: true }
      ),
    ]);
    res.status(200).json({ data: { user: updatedUser, friend: updatedFriend } });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const getFriendCount = async (req, res) => {
  const { id: _id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "User unavailable" });
  }
  try {
    const u = await user.findById(_id).select("friends");
    const friendCount = u?.friends?.length ?? 0;
    res.status(200).json({ data: { friendCount } });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const getLoginHistory = async (req, res) => {
  try {
    const id = String(req.userid ?? "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const history = await LoginHistory.find({ userId: id }).sort({ loginAt: -1 });
    res.status(200).json({ data: history });
  } catch (error) {
    console.error(error);
    res.status(500).json("something went wrong..");
  }
};

export const verifyLoginOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const exisitinguser = await user.findOne({ email });
    if (!exisitinguser || !exisitinguser.loginOtp) {
      return res.status(400).json({ message: "No pending login verification found" });
    }

    if (new Date(exisitinguser.loginOtp.expiresAt).getTime() < Date.now()) {
      exisitinguser.loginOtp = undefined;
      await exisitinguser.save();
      return res.status(400).json({ message: "OTP expired. Please login again." });
    }

    if (hashOtpCode(otp) !== exisitinguser.loginOtp.codeHash) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    // Clear OTP and login
    exisitinguser.loginOtp = undefined;
    await exisitinguser.save();

    const token = jwt.sign(
      { email: exisitinguser.email, id: String(exisitinguser._id) },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // Track login
    await trackLogin(req, exisitinguser._id);

    res.status(200).json({ data: exisitinguser, token });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const resendLoginOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const exisitinguser = await user.findOne({ email });
    if (!exisitinguser) {
      return res.status(404).json({ message: "User does not exist" });
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtpCode(otpCode);

    exisitinguser.loginOtp = {
      codeHash: otpHash,
      expiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS),
    };
    await exisitinguser.save();

    const message = `Your new login verification code is ${otpCode}. It expires in 5 minutes.`;
    const isProd = process.env.NODE_ENV === "production";

    try {
      await sendEmailOtp(exisitinguser.email, message, "Login Verification Code");
    } catch (err) {
      console.log("Email service error:", err.message);
      console.log("RESEND LOGIN OTP (fallback):", otpCode);
    }

    res.status(200).json({
      message: "OTP resent successfully",
      ...(isProd ? {} : { devOtp: otpCode })
    });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

