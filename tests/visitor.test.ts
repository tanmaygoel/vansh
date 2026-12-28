import { expect, it } from "vitest";
import { visitorOf } from "@/lib/access";

const from = (address: string) => visitorOf(new Request("https://vansh.test", { headers: { "x-real-ip": address } }));

it("knows a visitor again without showing their address", () => {
  expect(from("203.0.113.7")).toBe(from("203.0.113.7"));
  expect(from("203.0.113.7")).not.toBe(from("203.0.113.8"));
  expect(from("203.0.113.7")).not.toContain("203");
});

it("takes one block of IPv6 addresses as one visitor", () => {
  expect(from("2001:db8:0:1:aaaa::1")).toBe(from("2001:DB8::1:bbbb:2:3:4"));
  expect(from("2001:db8:0:1::1")).not.toBe(from("2001:db8:0:2::1"));
});
