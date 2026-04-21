import mongoose from "mongoose";

const subscriptionPaymentSchema = mongoose.Schema(
  {
    userid: { type: String, required: true, index: true },
    planCode: { type: String, required: true },
    planName: { type: String, required: true },
    amountInr: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    provider: { type: String, default: "razorpay" },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    razorpaySignature: { type: String },
    invoiceId: { type: String, required: true },
    status: { type: String, default: "paid" },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("subscriptionPayment", subscriptionPaymentSchema);
