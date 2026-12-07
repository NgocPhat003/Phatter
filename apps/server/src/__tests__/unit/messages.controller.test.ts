import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";

const emit = vi.fn();
const to = vi.fn(() => ({ emit }));

vi.mock("phatter-db", () => ({ db: { orm: { public: {} } } }));

vi.mock("../../modules/messages/messages.socket.js", () => ({
  getOnlineUserIds: () => [],
  getSocketIO: () => ({ to }),
}));

vi.mock("../../modules/messages/messages.db.js", () => ({
  fetchConversationMessages: vi.fn(),
  fetchUserConversations: vi.fn(),
  markConversationRead: vi.fn(),
  insertMessage: vi.fn(async (id: string, senderId: string, receiverId: string, content: string) => ({
    id,
    senderId,
    receiverId,
    content,
    createdAt: "2026-11-23T00:00:00.000Z",
    isRead: false,
  })),
}));

import { sendMessageHttp } from "../../modules/messages/messages.controller.js";

const createRes = () => {
  const res: any = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res as Response & { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
};

describe("messages.controller — HTTP send fallback (regression BUG-009)", () => {
  beforeEach(() => {
    emit.mockClear();
    to.mockClear();
  });

  it("persists the message and pushes it to the receiver's socket room in real time", async () => {
    const req = {
      user: { userId: "usr_alice" },
      params: { partnerId: "usr_bob" },
      body: { content: "sent while my socket was reconnecting" },
    } as unknown as Request;
    const res = createRes();

    await sendMessageHttp(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(to).toHaveBeenCalledWith("usr_bob");
    expect(emit).toHaveBeenCalledWith(
      "new_message",
      expect.objectContaining({
        senderId: "usr_alice",
        receiverId: "usr_bob",
        content: "sent while my socket was reconnecting",
      })
    );
  });

  it("does not emit anything when validation fails", async () => {
    const req = {
      user: { userId: "usr_alice" },
      params: { partnerId: "usr_bob" },
      body: { content: "" },
    } as unknown as Request;
    const res = createRes();

    await sendMessageHttp(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(emit).not.toHaveBeenCalled();
  });
});
