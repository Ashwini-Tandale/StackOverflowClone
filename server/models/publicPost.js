import mongoose from "mongoose";

const mediaSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["image", "video"], required: true },
    url: { type: String, required: true }, // can be a remote URL or a data URL
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    userid: { type: String, required: true },
    userposted: { type: String, required: true },
    body: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const publicPostSchema = new mongoose.Schema(
  {
    userid: { type: String, required: true },
    userposted: { type: String, required: true },
    text: { type: String, default: "" },
    media: { type: [mediaSchema], default: [] },
    likes: { type: [String], default: [] }, // user ids
    shares: { type: [String], default: [] }, // user ids who shared (at least once)
    shareCount: { type: Number, default: 0 },
    comments: { type: [commentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model("publicPost", publicPostSchema);

