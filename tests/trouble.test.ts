import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/f/[token]/trouble/route";

vi.mock("@/lib/access", () => ({ openFamily: async (t: string) => (t === "right" ? {} : null), openInvite: async () => null }));
const send = (body: object, token = "right") =>
  POST(new Request("https://vansh.test", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ token }) });
const report = { why: "pressed", device: "iphone", language: "hi-IN", steps: [[0.4, "vansh"], [3.2, "yours"]] };

it("writes down the timing of a conversation that went wrong, and nothing a family said", async () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect((await send(report)).status).toBe(200);
  expect(log).toHaveBeenCalledWith("Trouble (pressed, iphone, hi-IN): 0.4 vansh, 3.2 yours");
  log.mockClear();
  expect((await send({ ...report, steps: [[1, "मेरे ताऊ रमेश"]] })).status).toBe(400);
  expect((await send(report, "wrong")).status).toBe(404);
  expect(log).not.toHaveBeenCalled();
});
