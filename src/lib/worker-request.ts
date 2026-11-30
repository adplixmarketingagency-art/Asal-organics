import { BodyTooLargeError, readBoundedBody } from "./request-body.ts";

// OpenNext's converter buffers the incoming body before invoking Next routes.
// Enforce the outer ceiling here; routes retain their smaller specific limits.
const maximumBodyBytes = 256 * 1024;

export async function boundWorkerRequest(request: Request): Promise<Request | Response> {
  if (!request.body) return request;
  try {
    const bytes = await readBoundedBody(request, maximumBodyBytes);
    // readBoundedBody returns a fresh, exactly-sized ArrayBuffer-backed array.
    // Preserve Cloudflare metadata for trusted client identification in routes.
    const init = {
      body: bytes.buffer as ArrayBuffer,
      cf: (request as Request & { cf?: unknown }).cf,
    };
    return new Request(request, init);
  } catch (error) {
    const tooLarge = error instanceof BodyTooLargeError;
    return Response.json({ error: tooLarge ? "Request is too large." : "Invalid request body." }, {
      status: tooLarge ? 413 : 400,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
