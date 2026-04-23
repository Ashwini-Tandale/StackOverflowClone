import crypto from "crypto";
import Razorpay from "razorpay";
import nodemailer from "nodemailer";
import user from "../models/auth.js";
import subscriptionPayment from "../models/subscriptionPayment.js";
import { PLAN_LIST, SUBSCRIPTION_PLANS } from "../config/subscriptionPlans.js";

const getIstNowParts = () => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter
    .formatToParts(new Date())
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
};

const canAcceptPaymentNow = () => {
  const { hour } = getIstNowParts();
  return hour >= 10 && hour < 11;
};

const createInvoiceId = () =>
  `INV-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

const addOneMonth = (date) => {
  const copy = new Date(date);
  copy.setMonth(copy.getMonth() + 1);
  return copy;
};

const razorpayClient = () => {
  if (
    !process.env.RAZORPAY_KEY_ID ||
    !process.env.RAZORPAY_KEY_SECRET ||
    process.env.RAZORPAY_KEY_ID === "rzp_test_xxxxx"
  ) {
    return null;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const sendInvoiceEmail = async ({ toEmail, userName, plan, payment, invoiceId }) => {
  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_PORT ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS ||
    process.env.SMTP_USER === "your_email@example.com" ||
    process.env.RAZORPAY_KEY_ID === "rzp_test_xxxxx"
  ) {
    console.log("Email service not configured or using placeholders. Skipping email.");
    return;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transporter.sendMail({
    from,
    to: toEmail,
    subject: `Subscription Invoice - ${plan.planName}`,
    text: [
      `Hi ${userName},`,
      "",
      "Your subscription payment was successful.",
      `Invoice ID: ${invoiceId}`,
      `Plan: ${plan.planName}`,
      `Amount: INR ${payment.amountInr}`,
      `Daily question limit: ${plan.dailyQuestionLimit === -1 ? "Unlimited" : plan.dailyQuestionLimit
      }`,
      `Paid at: ${new Date(payment.paidAt).toISOString()}`,
      "",
      "Thank you for subscribing.",
    ].join("\n"),
  });
};

export const getPlans = async (req, res) => {
  res.status(200).json({ data: PLAN_LIST, paymentWindowIst: "10:00-10:59" });
};

export const getSubscriptionStatus = async (req, res) => {
  try {
    const current = await user.findById(req.userid).select("subscription");
    if (!current) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({
      data: current.subscription ?? SUBSCRIPTION_PLANS.FREE,
      canPayNow: canAcceptPaymentNow(),
      paymentWindowIst: "10:00-10:59",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json("something went wrong..");
  }
};

export const createSubscriptionOrder = async (req, res) => {
  const { planCode } = req.body ?? {};
  const plan = SUBSCRIPTION_PLANS[String(planCode ?? "").toUpperCase()];
  if (!plan || plan.planCode === "FREE") {
    return res.status(400).json({ message: "Invalid paid plan selected" });
  }
  if (!canAcceptPaymentNow()) {
    return res.status(403).json({
      message: "Payments are allowed only between 10:00 AM and 11:00 AM IST.",
    });
  }
  const isTestMode = process.env.SUBSCRIPTION_TEST_MODE === "true";
  const client = razorpayClient();

  if (!client && !isTestMode) {
    return res.status(503).json({
      message: "Payment gateway is not configured on server",
    });
  }

  try {
    let order;
    if (isTestMode) {
      // Create a mock order for testing
      order = {
        id: `mock_order_${Date.now()}`,
        amount: plan.monthlyPriceInr * 100,
        currency: "INR",
      };
    } else {
      order = await client.orders.create({
        amount: plan.monthlyPriceInr * 100,
        currency: "INR",
        receipt: `sub_${req.userid}_${Date.now()}`,
        notes: {
          planCode: plan.planCode,
          userid: String(req.userid),
        },
      });
    }
    res.status(200).json({
      data: {
        orderId: order.id,
        amount: plan.monthlyPriceInr,
        currency: "INR",
        plan,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (error) {
    console.log(error);
    const providerMessage =
      error?.error?.description || error?.description || error?.message;
    res.status(500).json({
      message: providerMessage || "Unable to create payment order",
    });
  }
};

export const verifySubscriptionPayment = async (req, res) => {
  const {
    planCode,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body ?? {};
  const plan = SUBSCRIPTION_PLANS[String(planCode ?? "").toUpperCase()];
  if (!plan || plan.planCode === "FREE") {
    return res.status(400).json({ message: "Invalid paid plan selected" });
  }
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ message: "Incomplete payment details" });
  }
  const isTestMode = process.env.SUBSCRIPTION_TEST_MODE === "true";
  try {
    if (!isTestMode) {
      const expected = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");
      if (expected !== razorpay_signature) {
        return res.status(400).json({ message: "Invalid payment signature" });
      }
    }
    const currentUser = await user.findById(req.userid);
    if (!currentUser) {
      return res.status(404).json({ message: "User not found" });
    }
    const now = new Date();
    const invoiceId = createInvoiceId();
    const payment = await subscriptionPayment.create({
      userid: String(req.userid),
      planCode: plan.planCode,
      planName: plan.planName,
      amountInr: plan.monthlyPriceInr,
      invoiceId,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      paidAt: now,
    });
    currentUser.subscription = {
      planCode: plan.planCode,
      planName: plan.planName,
      dailyQuestionLimit: plan.dailyQuestionLimit,
      monthlyPriceInr: plan.monthlyPriceInr,
      status: "active",
      validFrom: now,
      validUntil: addOneMonth(now),
      lastInvoiceId: invoiceId,
    };
    await currentUser.save();

    try {
      await sendInvoiceEmail({
        toEmail: currentUser.email,
        userName: currentUser.name,
        plan,
        payment,
        invoiceId,
      });
    } catch (emailError) {
      console.error("Failed to send invoice email:", emailError);
      // We don't fail the whole request because the payment was already verified and saved
    }
    res.status(200).json({
      message: "Subscription activated successfully",
      data: {
        subscription: currentUser.subscription,
        invoiceId,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Payment verification failed" });
  }
};
