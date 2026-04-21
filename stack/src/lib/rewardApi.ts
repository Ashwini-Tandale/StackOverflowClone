import axiosInstance from "@/lib/axiosinstance";

/** Current user profile (no password) — includes `points`. */
export async function fetchMe() {
  const res = await axiosInstance.get("/user/me");
  return res.data.data;
}

export async function transferPoints(toUserId: string, amount: number) {
  const res = await axiosInstance.post("/user/points/transfer", {
    toUserId,
    amount,
  });
  return res.data.data as {
    from: { _id: string; name: string; points: number };
    to: { _id: string; name: string; points: number };
    amount: number;
  };
}

export async function searchUsers(query: string) {
  const res = await axiosInstance.get("/user/search", {
    params: { q: query },
  });
  return res.data.data as Array<{
    _id: string;
    name: string;
    email: string;
    points: number;
  }>;
}

export async function voteAnswer(
  questionId: string,
  answerId: string,
  value: "upvote" | "downvote"
) {
  const res = await axiosInstance.patch(`/answer/vote/${questionId}/${answerId}`, {
    value,
  });
  return res.data.data;
}

