import axiosInstance from "@/lib/axiosinstance";

export async function addFriend(userId: string, friendId: string) {
  const res = await axiosInstance.post(`/user/${userId}/friends/${friendId}`);
  return res.data.data as { user: any; friend: any };
}

export async function removeFriend(userId: string, friendId: string) {
  const res = await axiosInstance.delete(`/user/${userId}/friends/${friendId}`);
  return res.data.data as { user: any; friend: any };
}

export async function fetchFriendCount(userId: string) {
  const res = await axiosInstance.get(`/user/${userId}/friends/count`);
  return res.data.data as { friendCount: number };
}
