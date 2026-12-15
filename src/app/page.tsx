"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePos } from "@/context/PosContext";

export default function HomePage() {
  const { currentUser, loading } = usePos();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      router.replace(currentUser ? "/kasir" : "/login");
    }
  }, [currentUser, loading, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-warm-cream">
      <div className="h-10 w-10 rounded-full border-4 border-caramel border-t-transparent animate-spin" />
    </div>
  );
}
