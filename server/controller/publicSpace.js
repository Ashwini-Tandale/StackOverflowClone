import mongoose from "mongoose";
import publicPost from "../models/publicPost.js";
import user from "../models/auth.js";

function getDayRangeUTC(date = new Date()) {
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
  return { start, end };
}

async function getPostingLimitForUserId(userid) {
  const u = await user.findById(userid).select("friends");
  const friendCount = u?.friends?.length ?? 0;

  if (friendCount <= 0) return { friendCount, limit: 0 };
  if (friendCount > 10) return { friendCount, limit: Infinity };
  if (friendCount >= 2) return { friendCount, limit: 2 };
  return { friendCount, limit: 1 };
}

export const getFeed = async (req, res) => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 10)));
  const skip = (page - 1) * limit;

  try {
    const [items, total] = await Promise.all([
      publicPost.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
      publicPost.countDocuments(),
    ]);
    res.status(200).json({ data: { items, page, limit, total } });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const createPost = async (req, res) => {
  const userid = req.userid;
  const { text = "", media = [], userposted } = req.body ?? {};

  try {
    const { friendCount, limit } = await getPostingLimitForUserId(userid);
    if (limit === 0) {
      return res.status(403).json({
        message: "You need at least 1 friend to post in Public Space.",
        data: { friendCount, limit },
      });
    }

    if (!userposted || typeof userposted !== "string") {
      return res.status(400).json({ message: "userposted is required" });
    }

    const normalizedMedia = Array.isArray(media)
      ? media
          .filter((m) => m && (m.type === "image" || m.type === "video") && typeof m.url === "string")
          .map((m) => ({ type: m.type, url: m.url }))
      : [];

    if (!text && normalizedMedia.length === 0) {
      return res.status(400).json({ message: "Post must have text or media" });
    }

    if (limit !== Infinity) {
      const { start, end } = getDayRangeUTC(new Date());
      const todaysCount = await publicPost.countDocuments({
        userid: String(userid),
        createdAt: { $gte: start, $lte: end },
      });
      if (todaysCount >= limit) {
        return res.status(429).json({
          message: "Daily post limit reached for your current friend count.",
          data: { friendCount, limit, todaysCount },
        });
      }
    }

    const doc = await publicPost.create({
      userid: String(userid),
      userposted,
      text,
      media: normalizedMedia,
    });
    res.status(200).json({ data: doc });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const toggleLike = async (req, res) => {
  const { id: _id } = req.params;
  const userid = String(req.userid);
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "post unavailable" });
  }
  try {
    const post = await publicPost.findById(_id);
    if (!post) return res.status(404).json({ message: "post not found" });
    const hasLiked = post.likes.includes(userid);
    post.likes = hasLiked ? post.likes.filter((x) => x !== userid) : [...post.likes, userid];
    const updated = await post.save();
    res.status(200).json({ data: updated });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const addComment = async (req, res) => {
  const { id: _id } = req.params;
  const userid = String(req.userid);
  const { body, userposted } = req.body ?? {};
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "post unavailable" });
  }
  if (!body || typeof body !== "string") {
    return res.status(400).json({ message: "body is required" });
  }
  if (!userposted || typeof userposted !== "string") {
    return res.status(400).json({ message: "userposted is required" });
  }
  try {
    const updated = await publicPost.findByIdAndUpdate(
      _id,
      { $push: { comments: { userid, userposted, body } } },
      { new: true }
    );
    res.status(200).json({ data: updated });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const sharePost = async (req, res) => {
  const { id: _id } = req.params;
  const userid = String(req.userid);
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "post unavailable" });
  }
  try {
    const post = await publicPost.findById(_id);
    if (!post) return res.status(404).json({ message: "post not found" });
    const alreadyShared = post.shares.includes(userid);
    if (!alreadyShared) {
      post.shares.push(userid);
    }
    post.shareCount = Number(post.shareCount ?? 0) + 1;
    const updated = await post.save();
    res.status(200).json({ data: updated });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const getPostingLimit = async (req, res) => {
  const userid = req.userid;
  try {
    const { friendCount, limit } = await getPostingLimitForUserId(userid);
    res.status(200).json({ data: { friendCount, limit } });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

