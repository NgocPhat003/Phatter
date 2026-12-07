import { describe, it, expect, vi, beforeEach } from "vitest";

const { fakeSocket, io } = vi.hoisted(() => {
  const fakeSocket = {
    connected: false,
    active: false,
    id: "fake",
    on: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  return { fakeSocket, io: vi.fn(() => fakeSocket) };
});

vi.mock("socket.io-client", () => ({ io }));

import { connectSocket, disconnectSocket } from "../lib/socket";

describe("lib/socket — connection lifecycle (regression BUG-010)", () => {
  beforeEach(() => {
    disconnectSocket();
    io.mockClear();
    fakeSocket.connect.mockClear();
    fakeSocket.connected = false;
    fakeSocket.active = false;
  });

  it("creates a single shared socket instance across callers", () => {
    const a = connectSocket();
    const b = connectSocket();
    expect(io).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it("does not send a second connect while the first handshake is still in flight", () => {
    connectSocket();
    // io() starts connecting immediately: not yet connected, but active
    fakeSocket.active = true;

    connectSocket(); // e.g. Home
    connectSocket(); // e.g. useOnlineUsers
    connectSocket(); // e.g. MessagesView

    expect(fakeSocket.connect).not.toHaveBeenCalled();
  });

  it("reconnects a socket that is fully idle (manually disconnected)", () => {
    connectSocket();
    fakeSocket.active = false;
    fakeSocket.connected = false;

    connectSocket();

    expect(fakeSocket.connect).toHaveBeenCalledTimes(1);
  });

  it("is a no-op when already connected", () => {
    connectSocket();
    fakeSocket.connected = true;
    fakeSocket.active = true;

    connectSocket();

    expect(fakeSocket.connect).not.toHaveBeenCalled();
  });
});
