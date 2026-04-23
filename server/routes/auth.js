import express from "express";
import {
  getallusers,
  getMe,
  Login,
  Signup,
  forgotPassword,
  resetPassword,
  updateprofile,
  addFriend,
  removeFriend,
  getFriendCount,
  searchUsers,
  transferPoints,
  requestLanguageSwitchOtp,
  verifyLanguageSwitchOtp,
  getLoginHistory,
  verifyLoginOtp,
  resendLoginOtp,
} from "../controller/auth.js";

const router = express.Router();
import auth from "../middleware/auth.js";
router.post("/signup", Signup);
router.post("/login", Login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/getalluser", getallusers);
router.get("/me", auth, getMe);
router.get("/search", auth, searchUsers);
router.patch("/update/:id", auth, updateprofile);
router.post("/:id/friends/:friendId", auth, addFriend);
router.delete("/:id/friends/:friendId", auth, removeFriend);
router.get("/:id/friends/count", auth, getFriendCount);
router.post("/points/transfer", auth, transferPoints);
router.post("/language/request-otp", auth, requestLanguageSwitchOtp);
router.post("/language/verify-otp", auth, verifyLanguageSwitchOtp);
router.get("/login-history", auth, getLoginHistory);
router.post("/verify-login-otp", verifyLoginOtp);
router.post("/resend-login-otp", resendLoginOtp);
export default router;
