import mongoose from "mongoose";
import question from "../models/question.js";
import user from "../models/auth.js";
import { SUBSCRIPTION_PLANS } from "../config/subscriptionPlans.js";

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

const getIstDayBoundsUtc = () => {
  const now = new Date();
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const startOfIstDayUtcMs =
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate(),
      0,
      0,
      0,
      0
    ) - IST_OFFSET_MS;
  return {
    start: new Date(startOfIstDayUtcMs),
    end: new Date(startOfIstDayUtcMs + 24 * 60 * 60 * 1000 - 1),
  };
};

export const Askquestion = async (req, res) => {
  const { postquestiondata } = req.body;
  try {
    const currentUser = await user.findById(req.userid).select("name subscription");
    if (!currentUser) {
      return res.status(404).json({ message: "User unavailable" });
    }
    let activePlanCode = String(currentUser.subscription?.planCode ?? "FREE").toUpperCase();
    const now = new Date();

    // Check if subscription has expired
    if (currentUser.subscription?.validUntil && new Date(currentUser.subscription.validUntil) < now) {
      activePlanCode = "FREE";
    }

    const plan = SUBSCRIPTION_PLANS[activePlanCode] ?? SUBSCRIPTION_PLANS.FREE;
    const dailyLimit = Number(plan.dailyQuestionLimit);
    if (dailyLimit !== -1) {
      const { start, end } = getIstDayBoundsUtc();
      const todayCount = await question.countDocuments({
        userid: String(req.userid),
        askedon: { $gte: start, $lte: end },
      });
      if (todayCount >= dailyLimit) {
        return res.status(403).json({
          message: `Daily question limit reached for ${plan.planName}. Upgrade your plan to post more questions.`,
          data: {
            planCode: plan.planCode,
            planName: plan.planName,
            dailyLimit,
            usedToday: todayCount,
          },
        });
      }
    }
    const postques = new question({
      ...postquestiondata,
      userposted: postquestiondata?.userposted || currentUser.name,
      userid: String(req.userid),
    });
    await postques.save();
    res.status(200).json({ data: postques });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const getallquestion = async (req, res) => {
  try {
    const allquestion = await question.find().sort({ askedon: -1 });
    res.status(200).json({ data: allquestion });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};
export const deletequestion = async (req, res) => {
  const { id: _id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "question unavailable" });
  }
  try {
    await question.findByIdAndDelete(_id);
    res.status(200).json({ message: "question deleted" });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};
export const votequestion = async (req, res) => {
  const { id: _id } = req.params;
  const { value, userid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "question unavailable" });
  }
  try {
    const questionDoc = await question.findById(_id);
    const upindex = questionDoc.upvote.findIndex((id) => id === String(userid));
    const downindex = questionDoc.downvote.findIndex(
      (id) => id === String(userid)
    );
    if (value === "upvote") {
      if (downindex !== -1) {
        questionDoc.downvote = questionDoc.downvote.filter(
          (id) => id !== String(userid)
        );
      }
      if (upindex === -1) {
        questionDoc.upvote.push(userid);
      } else {
        questionDoc.upvote = questionDoc.upvote.filter((id) => id !== String(userid));
      }
    } else if (value === "downvote") {
      if (upindex !== -1) {
        questionDoc.upvote = questionDoc.upvote.filter((id) => id !== String(userid));
      }
      if (downindex === -1) {
        questionDoc.downvote.push(userid);
      } else {
        questionDoc.downvote = questionDoc.downvote.filter(
          (id) => id !== String(userid)
        );
      }
    }
    const questionvote = await question.findByIdAndUpdate(_id, questionDoc, { new: true });
    res.status(200).json({ data: questionvote });
  } catch (error) {
    res.status(500).json("something went wrong..");
    return;
  }
};
