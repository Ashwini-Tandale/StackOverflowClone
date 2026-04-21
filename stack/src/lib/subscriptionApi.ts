import axiosInstance from "./axiosinstance";

export type Plan = {
  planCode: string;
  planName: string;
  monthlyPriceInr: number;
  dailyQuestionLimit: number;
};

export const fetchPlans = async (): Promise<Plan[]> => {
  const res = await axiosInstance.get("/subscription/plans");
  return res.data?.data ?? [];
};

export const fetchSubscriptionStatus = async () => {
  const res = await axiosInstance.get("/subscription/status");
  return res.data;
};

export const createSubscriptionOrder = async (planCode: string) => {
  const res = await axiosInstance.post("/subscription/create-order", { planCode });
  return res.data?.data;
};

export const verifySubscriptionPayment = async (payload: {
  planCode: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) => {
  const res = await axiosInstance.post("/subscription/verify", payload);
  return res.data;
};
