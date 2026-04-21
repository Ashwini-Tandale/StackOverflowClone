import Mainlayout from "@/layout/Mainlayout";
import { useAuth } from "@/lib/AuthContext";
import {
  addPublicComment,
  createPublicPost,
  fetchPostingLimit,
  fetchPublicFeed,
  PublicMedia,
  PublicPost,
  sharePublicPost,
  togglePublicLike,
} from "@/lib/publicSpaceApi";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function PublicSpacePage() {
  const { user } = useAuth() as any;
  const userName = user?.name ?? "";

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [limitInfo, setLimitInfo] = useState<{ friendCount: number; limit: number } | null>(null);

  const [text, setText] = useState("");
  const [media, setMedia] = useState<PublicMedia[]>([]);

  const canPost = useMemo(() => {
    if (!limitInfo) return false;
    return limitInfo.limit !== 0;
  }, [limitInfo]);

  const needsFriends =
    Boolean(user) && limitInfo != null && limitInfo.limit === 0;

  const refresh = async () => {
    if (!user) {
      setPosts([]);
      setLimitInfo(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [feed, limit] = await Promise.all([fetchPublicFeed(1, 20), fetchPostingLimit()]);
      setPosts(feed.items);
      setLimitInfo(limit);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Failed to load Public Space");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const onPickFiles = async (files: FileList | null) => {
    if (!files) return;
    try {
      const picked = Array.from(files).slice(0, 4); // keep it small for base64 payloads
      const next: PublicMedia[] = [];
      for (const f of picked) {
        const type: PublicMedia["type"] = f.type.startsWith("video/") ? "video" : "image";
        const url = await fileToDataUrl(f);
        next.push({ type, url });
      }
      setMedia(next);
    } catch {
      toast.error("Could not read selected files");
    }
  };

  const onCreate = async () => {
    if (!user) {
      toast.info("Please login to use Public Space");
      return;
    }
    if (!canPost) {
      toast.error("You need at least 1 friend to post here");
      return;
    }
    if (!text.trim() && media.length === 0) {
      toast.error("Write something or add media");
      return;
    }
    setCreating(true);
    try {
      const created = await createPublicPost({ text: text.trim(), media, userposted: userName });
      setPosts((prev) => [created, ...prev]);
      setText("");
      setMedia([]);
      toast.success("Posted");
      // refresh limit (in case user hit quota)
      const limit = await fetchPostingLimit();
      setLimitInfo(limit);
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Failed to post");
    } finally {
      setCreating(false);
    }
  };

  const onLike = async (postId: string) => {
    if (!user) {
      toast.info("Please login to use Public Space");
      return;
    }
    try {
      const updated = await togglePublicLike(postId);
      setPosts((prev) => prev.map((p) => (p._id === postId ? updated : p)));
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Failed to like");
    }
  };

  const onShare = async (postId: string) => {
    if (!user) {
      toast.info("Please login to use Public Space");
      return;
    }
    try {
      const updated = await sharePublicPost(postId);
      setPosts((prev) => prev.map((p) => (p._id === postId ? updated : p)));
      toast.success("Shared");
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Failed to share");
    }
  };

  const onComment = async (postId: string, body: string) => {
    if (!user) {
      toast.info("Please login to use Public Space");
      return;
    }
    if (!body.trim()) return;
    try {
      const updated = await addPublicComment(postId, { body: body.trim(), userposted: userName || "User" });
      setPosts((prev) => prev.map((p) => (p._id === postId ? updated : p)));
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? "Failed to comment");
    }
  };

  if (loading) {
    return (
      <Mainlayout>
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500" />
      </Mainlayout>
    );
  }

  return (
    <Mainlayout>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl lg:text-2xl font-semibold">Public Space</h1>
            <div className="text-sm text-gray-600 space-y-2">
              {!user ? (
                <p>Please login to view and create posts in Public Space.</p>
              ) : !limitInfo ? (
                <p>Loading posting limits...</p>
              ) : limitInfo.limit === 0 ? (
                <div>
                  <p>
                    You have {limitInfo.friendCount} friends. To post here, add at
                    least one friend first.
                  </p>
                  <p>
                    <Link
                      href="/users"
                      className="text-blue-600 font-medium hover:underline"
                    >
                      Go to Users
                    </Link>
                    <span className="text-gray-600">
                      {" "}
                      → open someone’s profile → use{" "}
                      <strong className="text-gray-800">Add friend</strong>.
                    </span>
                  </p>
                </div>
              ) : limitInfo.limit > 1000000 ? (
                <p>
                  You have {limitInfo.friendCount} friends. You can post multiple
                  times per day.
                </p>
              ) : (
                <p>
                  You have {limitInfo.friendCount} friends. You can post up to{" "}
                  {limitInfo.limit} time(s) per day.
                </p>
              )}
            </div>
          </div>
          <button
            onClick={refresh}
            className="border border-gray-300 hover:bg-gray-50 px-3 py-2 rounded text-sm"
          >
            Refresh
          </button>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 bg-white space-y-3">
          {needsFriends && (
            <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-950">
              <span className="mr-2">Friends are added from user profiles, not on this screen.</span>
              <Link
                href="/users"
                className="font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                Browse users
              </Link>
            </div>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={canPost ? "Share something..." : "Add friends to post in Public Space"}
            disabled={!canPost || creating}
            className="w-full border border-gray-200 rounded p-3 text-sm min-h-[90px] disabled:bg-gray-50"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              multiple
              accept="image/*,video/*"
              onChange={(e) => onPickFiles(e.target.files)}
              disabled={!canPost || creating}
              className="text-sm"
            />
            <button
              onClick={onCreate}
              disabled={!canPost || creating}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white px-4 py-2 rounded text-sm font-medium"
            >
              {creating ? "Posting..." : "Post"}
            </button>
          </div>

          {media.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {media.map((m, idx) => (
                <div key={idx} className="border border-gray-200 rounded overflow-hidden bg-gray-50">
                  {m.type === "image" ? (
                    <img src={m.url} alt="upload preview" className="w-full h-40 object-cover" />
                  ) : (
                    <video src={m.url} controls className="w-full h-40 object-cover" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {posts.length === 0 ? (
            <div className="text-sm text-gray-600">No posts yet.</div>
          ) : (
            posts.map((p) => <PublicPostCard key={p._id} post={p} onLike={onLike} onShare={onShare} onComment={onComment} />)
          )}
        </div>
      </div>
    </Mainlayout>
  );
}

function PublicPostCard({
  post,
  onLike,
  onShare,
  onComment,
}: {
  post: PublicPost;
  onLike: (postId: string) => void;
  onShare: (postId: string) => void;
  onComment: (postId: string, body: string) => void;
}) {
  const { user } = useAuth() as any;
  const myId = user?._id ? String(user._id) : "";
  const liked = myId ? post.likes.includes(myId) : false;
  const [comment, setComment] = useState("");

  return (
    <div className="border border-gray-200 rounded-lg bg-white p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm">
          <span className="font-medium text-gray-900">{post.userposted}</span>
          <span className="text-gray-500"> · {new Date(post.createdAt).toLocaleString()}</span>
        </div>
      </div>

      {post.text ? <div className="text-sm text-gray-800 whitespace-pre-wrap">{post.text}</div> : null}

      {post.media?.length ? (
        <div className="grid grid-cols-2 gap-3">
          {post.media.map((m, idx) => (
            <div key={idx} className="border border-gray-200 rounded overflow-hidden bg-gray-50">
              {m.type === "image" ? (
                <img src={m.url} alt="media" className="w-full h-44 object-cover" />
              ) : (
                <video src={m.url} controls className="w-full h-44 object-cover" />
              )}
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-3 text-sm">
        <button
          onClick={() => onLike(post._id)}
          className={`px-3 py-1 rounded border ${liked ? "border-blue-600 text-blue-700 bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`}
        >
          Like ({post.likes.length})
        </button>
        <button
          onClick={() => onShare(post._id)}
          className="px-3 py-1 rounded border border-gray-200 hover:bg-gray-50"
        >
          Share ({post.shareCount})
        </button>
        <span className="text-gray-500">Comments: {post.comments?.length ?? 0}</span>
      </div>

      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a comment..."
            className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm"
          />
          <button
            onClick={() => {
              onComment(post._id, comment);
              setComment("");
            }}
            className="bg-gray-900 hover:bg-black text-white px-3 py-2 rounded text-sm"
          >
            Comment
          </button>
        </div>

        {post.comments?.length ? (
          <div className="space-y-2">
            {post.comments.slice(-3).map((c) => (
              <div key={c._id} className="text-sm bg-gray-50 border border-gray-100 rounded p-2">
                <span className="font-medium">{c.userposted}</span>{" "}
                <span className="text-gray-700">{c.body}</span>
              </div>
            ))}
            {post.comments.length > 3 ? (
              <div className="text-xs text-gray-500">Showing last 3 comments</div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

