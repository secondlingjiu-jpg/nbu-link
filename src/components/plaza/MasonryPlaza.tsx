"use client";

import { Sparkles } from "lucide-react";
import type { PostWithMatch } from "@/domain/types";
import { PostCard } from "./PostCard";

interface MasonryPlazaProps {
  posts: PostWithMatch[];
  loading: boolean;
  onSelectPost: (post: PostWithMatch) => void;
  onOpenCreate: () => void;
}

export function MasonryPlaza({
  posts,
  loading,
  onSelectPost,
  onOpenCreate,
}: MasonryPlazaProps) {
  if (loading) {
    return (
      <div className="columns-1 md:columns-2 xl:columns-3 2xl:columns-4 gap-5">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="break-inside-avoid mb-5 liquid-glass rounded-[26px] h-72 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="liquid-glass rounded-[28px] p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[var(--apple-blue)]/14 text-[var(--apple-blue)] mx-auto flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold">暂无完全符合筛选条件的卡片</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            可以放宽筛选条件，或者成为第一个发起该赛道跨专业招募的宁大队长。
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="px-5 py-2.5 rounded-2xl apple-btn-primary text-sm font-medium cursor-pointer"
        >
          发布一条新招募
        </button>
      </div>
    );
  }

  return (
    <div className="columns-1 md:columns-2 xl:columns-3 2xl:columns-4 gap-5">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} onSelect={onSelectPost} />
      ))}
    </div>
  );
}
