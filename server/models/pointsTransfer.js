import mongoose from "mongoose";

const pointsTransferSchema = mongoose.Schema(
  {
    fromUserId: { type: String, required: true },
    toUserId: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
  },
  { timestamps: true }
);

export default mongoose.model("pointsTransfer", pointsTransferSchema);

