import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import AdminButton from "@/components/admin/dashboard/AdminButton";

it.each(["primary", "secondary", "outline", "ghost", "danger", "dangerSolid"] as const)("exposes the %s variant", (v) => {
  render(<AdminButton variant={v}>x</AdminButton>);
  expect(screen.getByRole("button", { name: "x" })).toHaveAttribute("data-variant", v);
});

it("keeps href and variant when it is a link", () => {
  render(<AdminButton href="/a" variant="outline">x</AdminButton>);
  const a = screen.getByRole("link", { name: "x" });
  expect(a).toHaveAttribute("href", "/a");
  expect(a).toHaveAttribute("data-variant", "outline");
});
