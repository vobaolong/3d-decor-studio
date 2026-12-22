"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";

const StudioEditor = dynamic(
  () => import("@/components/editor/StudioEditor").then((m) => m.StudioEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
        Loading 3D Studio...
      </div>
    ),
  },
);

function EditorContent() {
  const params = useParams<{ id: string }>();
  const projectId = typeof params?.id === "string" ? params.id : "demo";
  return <StudioEditor projectId={projectId} />;
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
          Loading 3D Studio...
        </div>
      }
    >
      <EditorContent />
    </Suspense>
  );
}
