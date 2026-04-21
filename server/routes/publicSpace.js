import express from "express";
import auth from "../middleware/auth.js";
import {
  addComment,
  createPost,
  getFeed,
  getPostingLimit,
  sharePost,
  toggleLike,
} from "../controller/publicSpace.js";

const router = express.Router();

router.get("/feed", auth, getFeed);
router.get("/limit", auth, getPostingLimit);
router.post("/post", auth, createPost);
router.patch("/post/:id/like", auth, toggleLike);
router.post("/post/:id/comment", auth, addComment);
router.post("/post/:id/share", auth, sharePost);

export default router;

