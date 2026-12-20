/**
 * A problem reading a source whose message is written for the business owner.
 * Any other error is logged and shown as a generic message instead, so
 * technical details never reach the page.
 */
export class ReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReadError";
  }
}
