import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import mongoose from "mongoose";
import userroutes from "./routes/auth.js"
import questionroute from "./routes/question.js"
import answerroutes from "./routes/answer.js"
import publicSpaceRoutes from "./routes/publicSpace.js"
import subscriptionRoutes from "./routes/subscription.js"
const app = express();
dotenv.config();
app.use(express.json({ limit: "30mb", extended: true }));
app.use(express.urlencoded({ limit: "30mb", extended: true }));
app.use(cors());
app.get("/", (req, res) => {
  res.send("Stackoverflow clone is running perfect");
});
app.use('/user',userroutes)
app.use('/question',questionroute)
app.use('/answer',answerroutes)
app.use('/public', publicSpaceRoutes)
app.use('/subscription', subscriptionRoutes)
const PORT = process.env.PORT || 5000;
const databaseurl =
  process.env.MONGODB_URL ||
  process.env.MONGODB_URI ||
  process.env.MONGO_URL ||
  process.env.MONGO_URI;

if (!databaseurl) {
  console.error(
    "❌ MongoDB connection error: Missing env var. Set one of MONGODB_URL / MONGODB_URI / MONGO_URL / MONGO_URI in server/.env"
  );
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error("❌ JWT_SECRET is missing in server/.env (required to sign and verify tokens)");
  process.exit(1);
}

mongoose
  .connect(databaseurl, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log("✅ Connected to MongoDB");
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
  });
