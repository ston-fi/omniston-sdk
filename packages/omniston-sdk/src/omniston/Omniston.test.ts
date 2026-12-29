import { once } from "node:events";

import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { WebSocketServer } from "ws";

import { QuoteRequest } from "../api/messages/stonfi/omni/v1beta8/types/quote";
import { Omniston } from "./Omniston";

describe("Omniston", () => {
  let server: WebSocketServer;
  let omniston: Omniston;

  beforeEach(async () => {
    server = new WebSocketServer({ host: "127.0.0.1", port: 0 });

    await once(server, "listening");

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Expected TCP address");
    }

    omniston = new Omniston({ apiUrl: `ws://127.0.0.1:${address.port}` });
  });

  afterEach(async () => {
    omniston.transport.close();

    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  describe("requestForQuote", () => {
    const testSubscriptionId = 42;
    const testRfqId = "rfq";

    test("receives ack before quoteUpdated when ack arrives with the subscription response", async () => {
      server.once("connection", (ws, request) => {
        ws.once("message", (message) => {
          const { id, method } = JSON.parse(message.toString());

          const send = (payload: object) =>
            ws.send(JSON.stringify({ jsonrpc: "2.0", ...payload }));

          const sendEvent = (result: object) =>
            send({
              method,
              params: { subscription: testSubscriptionId, result },
            });

          // Send the update on a later read so a dropped ack produces the RFQ error.
          ws.once("pong", () => sendEvent({ quote_updated: {} }));

          // Write the subscription response and ack together.
          request.socket.cork();
          send({ id, result: testSubscriptionId });
          sendEvent({ ack: { rfq_id: testRfqId } });
          ws.ping();
          request.socket.uncork();
        });
      });

      const received: unknown[] = [];

      await new Promise<void>((resolve, reject) => {
        omniston.requestForQuote(QuoteRequest.create()).subscribe({
          next: (event) => {
            received.push(event);
            if (event.$case === "quoteUpdated") resolve();
          },
          error: reject,
        });
      });

      expect(received).toMatchObject([
        { $case: "ack", value: { rfqId: testRfqId } },
        { $case: "quoteUpdated", rfqId: testRfqId },
      ]);
    });
  });
});
