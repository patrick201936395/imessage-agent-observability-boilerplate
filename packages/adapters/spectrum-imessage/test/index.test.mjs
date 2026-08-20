import assert from "node:assert/strict";
import test from "node:test";

import { createSpectrumIMessageAdapter } from "../dist/index.js";

const adapter = createSpectrumIMessageAdapter();

function message(content) {
  return {
    id: "provider-id",
    sender: { id: "+15550000001", service: "iMessage", name: "Test" },
    content,
  };
}

test("maps valid text content", () => {
  assert.deepEqual(adapter.toEvent(message({ type: "text", text: "hello" })), {
    conversationId: "+15550000001",
    direction: "inbound",
    platform: "imessage",
    channel: "iMessage",
    contentType: "text",
    text: "hello",
    externalId: "provider-id",
    timestamp: undefined,
    senderName: "Test",
  });
});

test("maps image and non-image attachments", () => {
  assert.equal(adapter.toEvent(message({ type: "attachment", mimeType: "image/png" })).contentType, "image");
  assert.equal(adapter.toEvent(message({ type: "attachment", mimeType: "application/pdf" })).contentType, "attachment");
});

test("drops malformed content without throwing", () => {
  assert.doesNotThrow(() => adapter.toEvent(message({ type: "attachment" })));
  assert.equal(adapter.toEvent(message({ type: "attachment" })), null);
  assert.equal(adapter.toEvent(message({ type: "text" })), null);
  assert.equal(adapter.toEvent(message({ type: "text", text: 42 })), null);
});

test("ignores unsupported native content types", () => {
  assert.equal(adapter.toEvent(message({ type: "reaction", value: "❤️" })), null);
});
