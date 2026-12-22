"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";

const ShareViewer = dynamic(
  () => import("@/components/editor/ShareViewer").then((m) => m.ShareViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
        Loading 3D preview...
      </div>
    ),
  },
);

function ShareContent() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "demo";
  return <ShareViewer slug={slug} />;
}

export default function SharePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
          Loading 3D preview...
        </div>
      }
    >
      <ShareContent />
    </Suspense>
  );
}
