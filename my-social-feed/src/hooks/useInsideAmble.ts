"use client";
import { useEffect, useState } from "react";
import { isInsideAmble } from "@/lib/ambleEmbed";

/** Whether this page is open inside Amble; false on the server and the first render. */
export function useInsideAmble(): boolean {
  const [inside, setInside] = useState(false);
  useEffect(() => setInside(isInsideAmble(window)), []);
  return inside;
}
