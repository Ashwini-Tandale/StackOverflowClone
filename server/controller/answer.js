import mongoose from "mongoose";
import question from "../models/question.js";
import user from "../models/auth.js";

const ANSWER_POINTS = 5;
const FIVE_UPVOTE_BONUS = 5;
const DOWNVOTE_PENALTY = 1;

const incrementUserPoints = async (userId, delta) => {
  if (!mongoose.Types.ObjectId.isValid(String(userId))) return;
  await user.findByIdAndUpdate(String(userId), { $inc: { points: delta } });
};

export const Askanswer = async (req, res) => {
  const { id: _id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "question unavailable" });
  }
  const { noofanswer, answerbody, useranswered, userid } = req.body;
  const authorId = String(userid ?? req.userid ?? "");
  updatenoofanswer(_id, noofanswer);

  try {
    const updatequestion = await question.findByIdAndUpdate(_id, {
      $addToSet: {
        answer: [
          {
            answerbody,
            useranswered,
            userid: authorId,
            upvote: [],
            downvote: [],
            fiveUpvoteRewardGranted: false,
          },
        ],
      },
    });
    await incrementUserPoints(authorId, ANSWER_POINTS);
    res.status(200).json({ data: updatequestion });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};
const updatenoofanswer = async (_id, noofanswer) => {
  try {
    await question.findByIdAndUpdate(_id, { $set: { noofanswer: noofanswer } });
  } catch (error) {
    console.log(error);
  }
};
export const deleteanswer = async (req, res) => {
  const { id: _id } = req.params;
  const { noofanswer, answerid } = req.body;
  if (!mongoose.Types.ObjectId.isValid(_id)) {
    return res.status(400).json({ message: "question unavailable" });
  }
  if (!mongoose.Types.ObjectId.isValid(answerid)) {
    return res.status(400).json({ message: "answer unavailable" });
  }
  updatenoofanswer(_id, noofanswer);
  try {
    const qDoc = await question.findById(_id);
    const answerDoc = qDoc?.answer?.find((ans) => String(ans._id) === String(answerid));

    const updatequestion = await question.updateOne(
      { _id },
      {
        $pull: { answer: { _id: answerid } },
      }
    );

    if (answerDoc?.userid) {
      const penalty =
        ANSWER_POINTS +
        (answerDoc.fiveUpvoteRewardGranted ? FIVE_UPVOTE_BONUS : 0);
      await incrementUserPoints(answerDoc.userid, -penalty);
    }

    res.status(200).json({ data: updatequestion });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};

export const voteanswer = async (req, res) => {
  const { id: questionId, answerId } = req.params;
  const { value } = req.body;
  const voterId = String(req.userid ?? req.body?.userid ?? "");

  if (!mongoose.Types.ObjectId.isValid(questionId)) {
    return res.status(400).json({ message: "question unavailable" });
  }
  if (!mongoose.Types.ObjectId.isValid(answerId)) {
    return res.status(400).json({ message: "answer unavailable" });
  }
  if (!["upvote", "downvote"].includes(String(value))) {
    return res.status(400).json({ message: "invalid vote value" });
  }

  try {
    const questionDoc = await question.findById(questionId);
    if (!questionDoc) {
      return res.status(404).json({ message: "question unavailable" });
    }
    const answerDoc = questionDoc.answer.id(answerId);
    if (!answerDoc) {
      return res.status(404).json({ message: "answer unavailable" });
    }

    const upindex = answerDoc.upvote.findIndex((id) => id === voterId);
    const downindex = answerDoc.downvote.findIndex((id) => id === voterId);

    if (value === "upvote") {
      if (downindex !== -1) {
        answerDoc.downvote = answerDoc.downvote.filter((id) => id !== voterId);
        // Regain point when downvote is removed (by switching to upvote)
        await incrementUserPoints(answerDoc.userid, DOWNVOTE_PENALTY);
      }
      if (upindex === -1) {
        answerDoc.upvote.push(voterId);
      } else {
        answerDoc.upvote = answerDoc.upvote.filter((id) => id !== voterId);
      }
    } else if (value === "downvote") {
      if (upindex !== -1) {
        answerDoc.upvote = answerDoc.upvote.filter((id) => id !== voterId);
      }
      if (downindex === -1) {
        answerDoc.downvote.push(voterId);
        // Apply penalty for downvote
        await incrementUserPoints(answerDoc.userid, -DOWNVOTE_PENALTY);
      } else {
        answerDoc.downvote = answerDoc.downvote.filter((id) => id !== voterId);
        // Regain point when downvote is removed
        await incrementUserPoints(answerDoc.userid, DOWNVOTE_PENALTY);
      }
    }

    const upvoteCount = answerDoc.upvote.length;
    const shouldGrant = upvoteCount >= 5;
    const hadGranted = Boolean(answerDoc.fiveUpvoteRewardGranted);

    if (shouldGrant && !hadGranted) {
      answerDoc.fiveUpvoteRewardGranted = true;
      await incrementUserPoints(answerDoc.userid, FIVE_UPVOTE_BONUS);
    } else if (!shouldGrant && hadGranted) {
      answerDoc.fiveUpvoteRewardGranted = false;
      await incrementUserPoints(answerDoc.userid, -FIVE_UPVOTE_BONUS);
    }

    await questionDoc.save();
    res.status(200).json({ data: questionDoc });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
    return;
  }
};
