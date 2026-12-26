"use client";
import { useEffect, useRef } from "react";

/** Opens the print dialog once; the ref keeps Strict Mode's second run from opening it again. */
export default function PrintOnMount() {
  const printed = useRef(false);
  useEffect(() => {
    if (printed.current) return;
    printed.current = true;
    window.print();
  }, []);
  return null;
}
