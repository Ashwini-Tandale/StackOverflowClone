export const SUBSCRIPTION_PLANS = {
  FREE: {
    planCode: "FREE",
    planName: "Free Plan",
    monthlyPriceInr: 0,
    dailyQuestionLimit: 1,
  },
  BRONZE: {
    planCode: "BRONZE",
    planName: "Bronze Plan",
    monthlyPriceInr: 100,
    dailyQuestionLimit: 5,
  },
  SILVER: {
    planCode: "SILVER",
    planName: "Silver Plan",
    monthlyPriceInr: 300,
    dailyQuestionLimit: 10,
  },
  GOLD: {
    planCode: "GOLD",
    planName: "Gold Plan",
    monthlyPriceInr: 1000,
    dailyQuestionLimit: -1,
  },
};

export const PLAN_LIST = Object.values(SUBSCRIPTION_PLANS);
