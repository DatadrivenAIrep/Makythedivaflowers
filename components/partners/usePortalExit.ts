"use client";
import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";

/** What to do when a data route says the person no longer gets in. True when they are on their way out. */
export function usePortalExit(): (status: number) => boolean {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (status) => {
      if (status !== 401 && status !== 404) return false;
      const portal = `/${pathname.split("/")[1]}/partners`;
      router.replace(status === 401 ? `${portal}?next=${encodeURIComponent(pathname)}` : portal);
      // Also drops the pages the browser still holds, with their names and amounts.
      router.refresh();
      return true;
    },
    [pathname, router],
  );
}
