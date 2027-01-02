/**
 * The cheap checks a public webhook makes before it verifies a signature.
 *
 * The Razorpay webhook's URL is public, so browsers, link previewers and
 * scanners open it with a plain GET. There is no body to verify then, and
 * hashing `undefined` threw: each visit answered 500 and reported an error to
 * Sentry (over a thousand by Jan 2027), burying any real payment failure.
 * Razorpay itself only ever POSTs a signed body.
 *
 * Returns the HTTP status and text to answer with, or null to carry on.
 */
export function webhookRequestProblem(method: string | undefined, rawBody: unknown): { status: number; text: string } | null {
  if (String(method || "").toUpperCase() !== "POST") return { status: 405, text: "method not allowed" };
  const size = Buffer.isBuffer(rawBody) ? rawBody.length : typeof rawBody === "string" ? rawBody.length : 0;
  if (!size) return { status: 400, text: "empty body" };
  return null;
}
