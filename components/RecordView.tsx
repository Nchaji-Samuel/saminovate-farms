"use client";

import { useEffect } from "react";
import { addRecentlyViewed } from "@/lib/recent";

export default function RecordView({ id }: { id: number }) {
  useEffect(() => {
    addRecentlyViewed(id);
  }, [id]);

  return null;
}