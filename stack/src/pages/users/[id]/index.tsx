import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import Mainlayout from "@/layout/Mainlayout";
import { useAuth } from "@/lib/AuthContext";
import axiosInstance from "@/lib/axiosinstance";
import { createPublicPost, fetchPostingLimit } from "@/lib/publicSpaceApi";
import { searchUsers, transferPoints } from "@/lib/rewardApi";
import { addFriend, removeFriend } from "@/lib/userSocialApi";
import { Calendar, Edit, Plus, UserMinus, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
const getUserData = (id: string) => {
  const users = {
    "1": {
      id: 1,
      name: "John Doe",
      joinDate: "2019-03-15",
      about:
        "Full-stack developer with 8+ years of experience in JavaScript, React, and Node.js. Passionate about clean code and helping others learn programming. I enjoy working on open-source projects and contributing to the developer community.",
      tags: [
        "javascript",
        "react",
        "node.js",
        "typescript",
        "python",
        "mongodb",
      ],
    },
  };
  return users[id as keyof typeof users] || users["1"];
};
const UserProfilePage = () => {
  const { user, refreshSession } = useAuth();
  const router = useRouter();
  const { id } = router.query;
  const [users, setusers] = useState<any>(null);
  const [loading, setloading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: users?.name || "",
    about: users?.about || "",
    tags: users?.tags || [],
  });
  const [newTag, setNewTag] = useState("");
  const [friendBusy, setFriendBusy] = useState(false);
  const [limitInfo, setLimitInfo] = useState<{
    friendCount: number;
    limit: number;
  } | null>(null);
  const [quickText, setQuickText] = useState("");
  const [quickPosting, setQuickPosting] = useState(false);
  const [transferQuery, setTransferQuery] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);

  useEffect(() => {
    const fetchuser = async () => {
      try {
        const res = await axiosInstance.get("/user/getalluser");
        const matcheduser = res.data.data.find(
          (u: any) => String(u._id) === String(id)
        );
        setusers(matcheduser);
      } catch (error) {
        console.log(error);
      } finally {
        setloading(false);
      }
    };
    fetchuser();
  }, [id]);

  const profileId = typeof id === "string" ? id : Array.isArray(id) ? id[0] : "";

  useEffect(() => {
    if (!user?._id || !profileId || String(user._id) !== String(profileId)) {
      setLimitInfo(null);
      return;
    }
    (async () => {
      try {
        const lim = await fetchPostingLimit();
        setLimitInfo(lim);
      } catch {
        setLimitInfo(null);
      }
    })();
  }, [user, profileId]);

  if (loading) {
    return (
      <Mainlayout>
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
      </Mainlayout>
    );
  }
  if (!users) {
    return <div className="text-center text-gray-500 mt-4">No user found.</div>;
  }

  const handleSaveProfile = async () => {
    try {
      const res = await axiosInstance.patch(`/user/update/${user?._id}`, {
        editForm,
      });
      if (res.data.data) {
        const updatedUser = {
          ...users,
          name: editForm.name,
          about: editForm.about,
          tags: editForm.tags,
        };

        setusers(updatedUser);
        setIsEditing(false);
        toast.success("Profile updated successfully!");
      }
    } catch (error) {
      console.log(error);
      toast.error("Something went wrong");
    }
  };

  const handleAddTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !editForm.tags.includes(trimmedTag)) {
      setEditForm({ ...editForm, tags: [...editForm.tags, trimmedTag] });
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditForm({
      ...editForm,
      tags: editForm.tags.filter((tag: any) => tag !== tagToRemove),
    });
  };

  const currentUserId = user?._id;
  const isOwnProfile = Boolean(
    profileId && currentUserId && String(profileId) === String(currentUserId)
  );
  const isFriend =
    Array.isArray(users.friends) &&
    currentUserId &&
    users.friends.map(String).includes(String(currentUserId));

  const canQuickPost =
    limitInfo != null && limitInfo.limit !== 0 && isOwnProfile && user?.name;

  const onAddFriend = async () => {
    if (!currentUserId || !profileId || isOwnProfile) return;
    setFriendBusy(true);
    try {
      const { user: me, friend: them } = await addFriend(
        String(currentUserId),
        String(profileId)
      );
      setusers(them);
      const stored = localStorage.getItem("user");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (String(parsed._id) === String(me._id)) {
          localStorage.setItem("user", JSON.stringify({ ...parsed, friends: me.friends }));
        }
      }
      toast.success(`You are now friends with ${them.name}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Could not add friend");
    } finally {
      setFriendBusy(false);
    }
  };

  const onRemoveFriend = async () => {
    if (!currentUserId || !profileId || isOwnProfile) return;
    setFriendBusy(true);
    try {
      const { user: me, friend: them } = await removeFriend(
        String(currentUserId),
        String(profileId)
      );
      setusers(them);
      const stored = localStorage.getItem("user");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (String(parsed._id) === String(me._id)) {
          localStorage.setItem("user", JSON.stringify({ ...parsed, friends: me.friends }));
        }
      }
      toast.success("Removed from friends");
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Could not remove friend");
    } finally {
      setFriendBusy(false);
    }
  };

  const onQuickPost = async () => {
    if (!canQuickPost || !user?.name) return;
    const body = quickText.trim();
    if (!body) {
      toast.error("Write something to post");
      return;
    }
    setQuickPosting(true);
    try {
      await createPublicPost({ text: body, userposted: user.name });
      setQuickText("");
      toast.success("Posted to Public Space");
      const lim = await fetchPostingLimit();
      setLimitInfo(lim);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Could not post");
    } finally {
      setQuickPosting(false);
    }
  };

  const onSearchUsers = async () => {
    const q = transferQuery.trim();
    if (!q) {
      toast.error("Enter a name or email to search");
      return;
    }
    setSearching(true);
    try {
      const rows = await searchUsers(q);
      const filtered = rows.filter((u) => String(u._id) !== String(user?._id));
      setSearchResults(filtered);
      if (!filtered.length) {
        toast.info("No users found for this search");
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Search failed");
    } finally {
      setSearching(false);
    }
  };

  const onTransferPoints = async () => {
    if (!selectedRecipient?._id) {
      toast.error("Select a user to transfer points");
      return;
    }
    const amount = Number(transferAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Transfer amount must be greater than 0");
      return;
    }

    setTransferBusy(true);
    try {
      const data = await transferPoints(String(selectedRecipient._id), amount);
      if (isOwnProfile) {
        setusers((prev: any) => ({ ...prev, points: data.from.points }));
      }
      setSearchResults((prev) =>
        prev.map((u) =>
          String(u._id) === String(data.to._id) ? { ...u, points: data.to.points } : u
        )
      );
      setSelectedRecipient((prev: any) =>
        prev && String(prev._id) === String(data.to._id)
          ? { ...prev, points: data.to.points }
          : prev
      );
      setTransferAmount("");
      await refreshSession();
      toast.success(`Transferred ${data.amount} points to ${data.to.name}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Could not transfer points");
    } finally {
      setTransferBusy(false);
    }
  };

  return (
    <Mainlayout>
      <div className="max-w-6xl">
        {/* User Header */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 mb-8">
          <Avatar className="w-24 h-24 lg:w-32 lg:h-32">
            <AvatarFallback className="text-2xl lg:text-3xl">
              {users.name
                .split(" ")
                .map((n: any) => n[0])
                .join("")}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold text-gray-800 mb-1">
                  {users.name}
                </h1>
              </div>

              {isOwnProfile && (
                <Dialog open={isEditing} onOpenChange={setIsEditing}>
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 bg-transparent"
                    >
                      <Edit className="w-4 h-4" />
                      Edit Profile
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white text-gray-900">
                    <DialogHeader>
                      <DialogTitle>Edit Profile</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6 py-4">
                      {/* Basic Information */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">
                          Basic Information
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <Label htmlFor="name">Display Name</Label>
                            <Input
                              id="name"
                              value={editForm.name}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  name: e.target.value,
                                })
                              }
                              placeholder="Your display name"
                            />
                          </div>
                        </div>
                      </div>
                      {/* About Section */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">About</h3>
                        <div>
                          <Label htmlFor="about">About Me</Label>
                          <Textarea
                            id="about"
                            value={editForm.about}
                            onChange={(e) =>
                              setEditForm({
                                ...editForm,
                                about: e.target.value,
                              })
                            }
                            placeholder="Tell us about yourself, your experience, and interests..."
                            className="min-h-32"
                          />
                        </div>
                      </div>

                      {/* Tags/Skills Section */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold">
                          Skills & Technologies
                        </h3>

                        <div className="space-y-3">
                          <div className="flex gap-2">
                            <Input
                              value={newTag}
                              onChange={(e) => setNewTag(e.target.value)}
                              placeholder="Add a skill or technology"
                              onKeyPress={(e) =>
                                e.key === "Enter" && handleAddTag()
                              }
                            />
                            <Button
                              onClick={handleAddTag}
                              variant="outline"
                              size="sm"
                              className="bg-orange-600 text-white"
                            >
                              <Plus className="w-4 h-4" />
                            </Button>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {editForm.tags.map((tag: any) => {
                              return (
                                <Badge
                                  key={tag}
                                  variant="secondary"
                                  className="bg-orange-100 text-orange-800 flex items-center gap-1"
                                >
                                  {tag}
                                  <button
                                    onClick={() => handleRemoveTag(tag)}
                                    className="ml-1 hover:text-red-600"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </Badge>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex justify-end gap-3 pt-4 border-t">
                        <Button
                          variant="outline"
                          onClick={() => setIsEditing(false)}
                          className="bg-white text-gray-800 hover:text-gray-900"
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={handleSaveProfile}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-4">
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-1" />
                Member since{" "}
                {new Date(users.joinDate).toISOString().split("T")[0]}
              </div>
              <div className="flex items-center">
                <span className="font-semibold text-blue-700">{users.points ?? 0}</span>
                <span className="ml-1">points</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center space-x-6 text-sm">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-yellow-500 rounded-full mr-2"></div>
                <span className="font-semibold">5</span>
                <span className="text-gray-600 ml-1">gold badges</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-gray-400 rounded-full mr-2"></div>
                <span className="font-semibold">23</span>
                <span className="text-gray-600 ml-1">silver badges</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-amber-600 rounded-full mr-2"></div>
                <span className="font-semibold">45</span>
                <span className="text-gray-600 ml-1">bronze badges</span>
              </div>
            </div>
          </div>
        </div>

        {!user && (
          <Card className="mb-6 border-gray-200 bg-gray-50/60">
            <CardContent className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-gray-700">
              <span>Log in to add friends and post in Public Space.</span>
              <Button size="sm" variant="secondary" asChild>
                <Link href="/auth">Log in</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {user && (
          <Card className="mb-6 border-blue-100 bg-blue-50/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {isOwnProfile ? "Public Space" : "Friends"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-700">
              {!isOwnProfile && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p>
                    {isFriend
                      ? `You and ${users.name} are friends.`
                      : `Add ${users.name} as a friend to unlock posting limits in Public Space.`}
                  </p>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {!isFriend ? (
                      <Button
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={onAddFriend}
                        disabled={friendBusy}
                      >
                        <UserPlus className="w-4 h-4 mr-1" />
                        {friendBusy ? "…" : "Add friend"}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={onRemoveFriend}
                        disabled={friendBusy}
                        className="border-red-200 text-red-700 hover:bg-red-50"
                      >
                        <UserMinus className="w-4 h-4 mr-1" />
                        {friendBusy ? "…" : "Remove friend"}
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" asChild>
                      <Link href="/public">Open Public Space</Link>
                    </Button>
                  </div>
                </div>
              )}

              {isOwnProfile && (
                <div className="space-y-3">
                  <p>
                    {limitInfo == null
                      ? "Loading your posting status…"
                      : limitInfo.limit === 0
                        ? "Add at least one friend to post in Public Space."
                        : limitInfo.limit > 1e6
                          ? `You have ${limitInfo.friendCount} friends — you can post freely today.`
                          : `You have ${limitInfo.friendCount} friends — up to ${limitInfo.limit} post(s) today in Public Space.`}
                  </p>
                  <div className="space-y-2">
                    <Textarea
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      placeholder={
                        canQuickPost
                          ? "Share a quick update…"
                          : "Add friends from user profiles to post here"
                      }
                      disabled={!canQuickPost || quickPosting}
                      className="min-h-[72px] bg-white text-gray-900"
                    />
                    <div className="flex flex-wrap gap-2 justify-end">
                      <Button size="sm" variant="outline" asChild>
                        <Link href="/public">Full feed</Link>
                      </Button>
                      <Button
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={onQuickPost}
                        disabled={!canQuickPost || quickPosting}
                      >
                        {quickPosting ? "Posting…" : "Post"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {user && isOwnProfile && (
          <Card className="mb-6 border-emerald-100 bg-emerald-50/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Transfer Points</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-700">
              <p>
                You can transfer points only when your balance is greater than 10.
                Current balance: <span className="font-semibold">{users.points ?? 0}</span>
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={transferQuery}
                  onChange={(e) => setTransferQuery(e.target.value)}
                  placeholder="Search user by name or email"
                  className="bg-white"
                />
                <Button
                  onClick={onSearchUsers}
                  disabled={searching}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {searching ? "Searching..." : "Search User"}
                </Button>
              </div>

              {searchResults.length > 0 && (
                <div className="border rounded-md bg-white max-h-48 overflow-auto">
                  {searchResults.map((u) => (
                    <button
                      key={u._id}
                      type="button"
                      className={`w-full text-left px-3 py-2 border-b last:border-b-0 hover:bg-gray-50 ${
                        String(selectedRecipient?._id) === String(u._id)
                          ? "bg-blue-50"
                          : ""
                      }`}
                      onClick={() => setSelectedRecipient(u)}
                    >
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-gray-600">{u.email}</div>
                      <div className="text-xs text-gray-600">Points: {u.points ?? 0}</div>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  type="number"
                  min={1}
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="How many points to transfer"
                  className="bg-white"
                />
                <Button
                  onClick={onTransferPoints}
                  disabled={transferBusy || !selectedRecipient}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {transferBusy ? "Transferring..." : "Transfer"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1  gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>About</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose max-w-none">
                  <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                    {users.about}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Top Tags</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {users.tags.map((tag: string) => (
                    <div
                      key={tag}
                      className="flex items-center justify-between"
                    >
                      <div>
                        <Badge
                          variant="secondary"
                          className="bg-blue-100 text-blue-800 hover:bg-blue-200 cursor-pointer"
                        >
                          {tag}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Mainlayout>
  );
};

export default UserProfilePage;
