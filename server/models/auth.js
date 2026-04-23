import mongoose from "mongoose";

const userschema = mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  password: { type: String, required: true },
  phone: { type: String, sparse: true, unique: true, trim: true },
  passwordResetToken: { type: String },
  passwordResetExpires: { type: Date },
  lastPasswordResetRequestAt: { type: Date },
  about: { type: String },
  tags: { type: [String] },
  points: { type: Number, default: 0 },
  // User ids (strings) this user is connected with
  friends: { type: [String], default: [] },
  subscription: {
    planCode: { type: String, default: "FREE" },
    planName: { type: String, default: "Free Plan" },
    dailyQuestionLimit: { type: Number, default: 1 },
    monthlyPriceInr: { type: Number, default: 0 },
    status: { type: String, default: "active" },
    validFrom: { type: Date },
    validUntil: { type: Date },
    lastInvoiceId: { type: String },
  },
  preferredLanguage: {
    type: String,
    enum: ["en", "es", "hi", "pt", "zh", "fr"],
    default: "en",
  },
  languageChangeOtp: {
    codeHash: { type: String },
    expiresAt: { type: Date },
    pendingLanguage: { type: String, enum: ["en", "es", "hi", "pt", "zh", "fr"] },
    channel: { type: String, enum: ["email", "mobile"] },
    destination: { type: String },
    requestedAt: { type: Date },
  },
  loginOtp: {
    codeHash: { type: String },
    expiresAt: { type: Date },
  },
  joinDate: { type: Date, default: Date.now },
});
export default mongoose.model("user", userschema);
