import Mainlayout from "@/layout/Mainlayout";
import { useAuth } from "@/lib/AuthContext";
import {
  createSubscriptionOrder,
  fetchPlans,
  fetchSubscriptionStatus,
  Plan,
  verifySubscriptionPayment,
} from "@/lib/subscriptionApi";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import Script from "next/script";

declare global {
  interface Window {
    Razorpay: any;
  }
}

const displayLimit = (dailyQuestionLimit: number) =>
  dailyQuestionLimit === -1 ? "Unlimited" : `${dailyQuestionLimit} / day`;

const SubscriptionsPage = () => {
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlanCode, setCurrentPlanCode] = useState<string>("FREE");
  const [canPayNow, setCanPayNow] = useState<boolean>(false);
  const [loadingPlanCode, setLoadingPlanCode] = useState<string | null>(null);

  const sortedPlans = useMemo(
    () =>
      [...plans].sort((a, b) => Number(a.monthlyPriceInr) - Number(b.monthlyPriceInr)),
    [plans]
  );

  const loadPageData = async () => {
    try {
      const [planList, statusRes] = await Promise.all([
        fetchPlans(),
        fetchSubscriptionStatus(),
      ]);
      setPlans(planList);
      setCurrentPlanCode(statusRes?.data?.planCode ?? "FREE");
      setCanPayNow(Boolean(statusRes?.canPayNow));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Unable to load subscriptions");
    }
  };

  useEffect(() => {
    if (!user) return;
    loadPageData();
  }, [user]);

  const startPayment = async (planCode: string) => {
    if (!user) {
      toast.error("Please login first");
      return;
    }
    setLoadingPlanCode(planCode);
    try {
      const order = await createSubscriptionOrder(planCode);

      // Check if it's a mock order (Test Mode)
      if (order.orderId.startsWith("mock_")) {
        toast.info("Test Mode: Bypassing Razorpay checkout...");
        await verifySubscriptionPayment({
          planCode,
          razorpay_order_id: order.orderId,
          razorpay_payment_id: "mock_payment_" + Date.now(),
          razorpay_signature: "mock_signature",
        });
        toast.success("Test Payment successful. Subscription updated.");
        await loadPageData();
        return;
      }

      if (!window.Razorpay) {
        toast.error("Razorpay SDK not loaded");
        return;
      }
      const rz = new window.Razorpay({
        key: order.razorpayKeyId,
        amount: order.amount * 100,
        currency: order.currency,
        name: "StackOverflow Clone",
        description: `${order.plan.planName} subscription`,
        order_id: order.orderId,
        handler: async (response: any) => {
          await verifySubscriptionPayment({
            planCode,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          toast.success("Payment successful. Subscription updated.");
          await loadPageData();
        },
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
        },
      });
      rz.open();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Failed to start payment");
    } finally {
      setLoadingPlanCode(null);
    }
  };

  return (
    <Mainlayout>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="max-w-5xl mx-auto px-2">
        <h1 className="text-2xl font-semibold mb-2">Subscriptions</h1>
        <p className="text-sm text-gray-600 mb-6">
          Payments are allowed only between 10:00 AM and 11:00 AM IST.
        </p>
        {!canPayNow && (
          <div className="mb-6 rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            Payment window is currently closed. Please try again between 10:00 AM and
            11:00 AM IST.
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {sortedPlans.map((plan) => {
            const isCurrent = plan.planCode === currentPlanCode;
            const isFree = plan.monthlyPriceInr === 0;
            return (
              <div key={plan.planCode} className="rounded border bg-white p-4 shadow-sm">
                <div className="mb-3">
                  <h2 className="text-lg font-semibold">{plan.planName}</h2>
                  <p className="text-sm text-gray-600">
                    Question posting: {displayLimit(plan.dailyQuestionLimit)}
                  </p>
                </div>
                <p className="text-2xl font-bold mb-4">
                  {isFree ? "Free" : `INR ${plan.monthlyPriceInr}/month`}
                </p>
                {isCurrent ? (
                  <button
                    className="w-full rounded bg-gray-300 px-3 py-2 text-sm font-medium text-gray-700"
                    disabled
                  >
                    Current Plan
                  </button>
                ) : isFree ? (
                  <button
                    className="w-full rounded bg-gray-200 px-3 py-2 text-sm font-medium text-gray-600"
                    disabled
                  >
                    Default Plan
                  </button>
                ) : (
                  <button
                    className="w-full rounded bg-blue-600 px-3 py-2 text-sm font-medium text-white disabled:bg-blue-300"
                    disabled={!canPayNow || loadingPlanCode === plan.planCode}
                    onClick={() => startPayment(plan.planCode)}
                  >
                    {loadingPlanCode === plan.planCode ? "Processing..." : "Pay & Subscribe"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Mainlayout>
  );
};

export default SubscriptionsPage;
