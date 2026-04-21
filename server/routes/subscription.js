import express from "express";
import auth from "../middleware/auth.js";
import {
  createSubscriptionOrder,
  getPlans,
  getSubscriptionStatus,
  verifySubscriptionPayment,
} from "../controller/subscription.js";

const router = express.Router();

router.get("/plans", getPlans);
router.get("/status", auth, getSubscriptionStatus);
router.post("/create-order", auth, createSubscriptionOrder);
router.post("/verify", auth, verifySubscriptionPayment);

export default router;
