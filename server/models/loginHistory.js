import mongoose from "mongoose";

const loginHistorySchema = mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  browser: { type: String },
  os: { type: String },
  device: { type: String },
  ip: { type: String },
  loginAt: { type: Date, default: Date.now },
});

export default mongoose.model("LoginHistory", loginHistorySchema);
