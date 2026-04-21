import axiosInstance from "@/lib/axiosinstance";

export type PublicMedia = { type: "image" | "video"; url: string };

export type PublicComment = {
  _id: string;
  userid: string;
  userposted: string;
  body: string;
  createdAt: string;
};

export type PublicPost = {
  _id: string;
  userid: string;
  userposted: string;
  text: string;
  media: PublicMedia[];
  likes: string[];
  shares: string[];
  shareCount: number;
  comments: PublicComment[];
  createdAt: string;
};

export async function fetchPublicFeed(page = 1, limit = 10) {
  const res = await axiosInstance.get("/public/feed", { params: { page, limit } });
  return res.data.data as { items: PublicPost[]; page: number; limit: number; total: number };
}

export async function fetchPostingLimit() {
  const res = await axiosInstance.get("/public/limit");
  return res.data.data as { friendCount: number; limit: number };
}

export async function createPublicPost(payload: { text?: string; media?: PublicMedia[]; userposted: string }) {
  const res = await axiosInstance.post("/public/post", payload);
  return res.data.data as PublicPost;
}

export async function togglePublicLike(postId: string) {
  const res = await axiosInstance.patch(`/public/post/${postId}/like`);
  return res.data.data as PublicPost;
}

export async function addPublicComment(postId: string, payload: { body: string; userposted: string }) {
  const res = await axiosInstance.post(`/public/post/${postId}/comment`, payload);
  return res.data.data as PublicPost;
}

export async function sharePublicPost(postId: string) {
  const res = await axiosInstance.post(`/public/post/${postId}/share`);
  return res.data.data as PublicPost;
}

