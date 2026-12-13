"use server";

import { headers } from "next/headers";
import { Resend } from "resend";
import { SERVICE_LABELS } from "./limits";
import { CONTACT_RATE_LIMIT, createRateLimiter } from "./rate-limit";
import { validateContactForm } from "./validation";

export type ActionResult =
  | { success: true }
  | { success: false; error: string };

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

const allowSubmission = createRateLimiter(CONTACT_RATE_LIMIT);

/**
 * The client IP from Cloudflare's `CF-Connecting-IP` header. Cloudflare sets it on every request
 * that reaches the Worker. Without it (local development) all callers share one bucket.
 */
async function clientIp(): Promise<string> {
  const requestHeaders = await headers();
  return requestHeaders.get("cf-connecting-ip")?.trim() || "unknown";
}

export async function submitContactForm(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  // Honeypot: bots fill this, humans don't
  const honeypot = formData.get("website");
  if (honeypot !== null && (typeof honeypot !== "string" || honeypot.trim())) {
    return { success: true };
  }

  if (!allowSubmission(await clientIp())) {
    return {
      success: false,
      error:
        "Too many messages from your connection. Please wait a few minutes and try again, or email info@kgolaentle.com.",
    };
  }

  const result = validateContactForm(formData);
  if (!result.ok) {
    return { success: false, error: result.error };
  }

  const { firstName, lastName, email, phone, service, message } = result.value;
  const name = [firstName, lastName].filter(Boolean).join(" ");
  const serviceLabel = SERVICE_LABELS[service] ?? "Not specified";

  // No API key (local development or a misconfigured deployment): drop the submission.
  // Log only that it was dropped, never the submitter's details.
  if (!process.env.RESEND_API_KEY) {
    console.warn("[ContactForm] RESEND_API_KEY is not set; a submission was dropped.");
    return { success: true };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  try {
    await resend.emails.send({
      from: "Kgolaentle Holdings <noreply@kgolaentle.com>",
      to: ["info@kgolaentle.com"],
      replyTo: email,
      subject: `Website Enquiry \u2014 ${serviceLabel}`,
      html: `
        <h2 style="font-family:sans-serif;color:#0f0f1a">New Website Enquiry</h2>
        <table style="font-family:sans-serif;border-collapse:collapse;width:100%;max-width:500px">
          <tr><td style="padding:8px;font-weight:bold;color:#555">Name</td><td style="padding:8px">${escapeHtml(name)}</td></tr>
          <tr style="background:#f9f9f9"><td style="padding:8px;font-weight:bold;color:#555">Email</td><td style="padding:8px"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
          <tr><td style="padding:8px;font-weight:bold;color:#555">Phone</td><td style="padding:8px">${escapeHtml(phone) || "Not provided"}</td></tr>
          <tr style="background:#f9f9f9"><td style="padding:8px;font-weight:bold;color:#555">Service</td><td style="padding:8px">${escapeHtml(serviceLabel)}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;color:#555">Message</td><td style="padding:8px">${escapeHtml(message) || "No message provided"}</td></tr>
        </table>
        <p style="font-family:sans-serif;color:#9b1b30;margin-top:24px">Sent via kgolaentle.com contact form</p>
      `,
    });
    return { success: true };
  } catch (err) {
    console.error("[ContactForm] Resend error:", err);
    return {
      success: false,
      error:
        "Failed to send message. Please try again or contact us directly at info@kgolaentle.com.",
    };
  }
}
