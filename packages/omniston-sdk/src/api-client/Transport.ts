import type { Observable } from "../types/observable";
import type { ConnectionStatusEvent } from "./ConnectionStatus";

/**
 * Sends and receives messages as strings.
 *
 * In both browsers and Node.js, the SDK expects incoming messages to be
 * delivered in order, each in a separate task, as with the browser WebSocket
 * API. The transport's `send()` promise resolves when the message is sent,
 * independently of the server's response.
 *
 * The SDK registers a subscription's event handler once `send()` has resolved
 * and the server has returned the subscription ID. If the transport emits the
 * response and the first event in the same call stack, or if `send()` is still
 * pending when the first event arrives, the SDK can miss that event.
 *
 * To match browser behavior in Node.js, the SDK's default transport uses
 * `allowSynchronousEvents: false` with `ws`.
 */
export interface Transport {
  /**
   * A stream of server-sent messages.
   *
   * See {@link Transport} for message ordering and delivery timing.
   */
  get messages(): Observable<string>;
  /**
   * A stream of connection status events.
   */
  get connectionStatusEvents(): Observable<ConnectionStatusEvent>;
  /**
   * Makes a new connection to the server. Rejects on connection errors.
   */
  connect(): Promise<void>;
  /**
   * Drops existing connection to the server, if any, and makes a new connection.
   */
  reconnect(): Promise<void>;
  /**
   * Sends a message to the server.
   *
   * See {@link Transport} for how promise resolution affects subscription events.
   *
   * @param message A message to send.
   */
  send(message: string): Promise<void>;
  /**
   * Closes the underlying connection.
   */
  close(): void;
}
