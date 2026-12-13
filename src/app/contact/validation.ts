// Server-side validation for the contact form. Every field is checked for type, length and
// shape here; the form's own `required` and `maxLength` attributes are only hints.
import { CONTACT_LIMITS, SERVICE_LABELS } from "./limits";

export type ContactSubmission = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  service: string;
  message: string;
};

export type ValidationResult =
  | { ok: true; value: ContactSubmission }
  | { ok: false; error: string };

type FormLike = { get(name: string): FormDataEntryValue | null };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Digits, spaces, plus, brackets, dots and hyphens only.
const PHONE_PATTERN = /^[+\d\s().-]*$/;
// C0 control characters (other than tab, line feed, carriage return) and DEL.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
// Single-line fields must not carry line breaks either.
const LINE_BREAKS = /[\r\n]/;

/** A text field's value, or null when it was sent as something other than text (a file). */
function text(form: FormLike, name: string): string | null {
  const value = form.get(name);
  if (value === null) return "";
  return typeof value === "string" ? value : null;
}

export function validateContactForm(form: FormLike): ValidationResult {
  const raw = {
    firstName: text(form, "firstName"),
    lastName: text(form, "lastName"),
    email: text(form, "email"),
    phone: text(form, "phone"),
    service: text(form, "service"),
    message: text(form, "message"),
  };

  for (const value of Object.values(raw)) {
    if (value === null) {
      return { ok: false, error: "Please fill in the form using text only." };
    }
  }

  const firstName = (raw.firstName as string).trim();
  const lastName = (raw.lastName as string).trim();
  const email = (raw.email as string).trim();
  const phone = (raw.phone as string).trim();
  const service = (raw.service as string).trim();
  const message = (raw.message as string).trim();

  if (!firstName && !lastName) {
    return { ok: false, error: "Please enter your name." };
  }
  if (
    firstName.length > CONTACT_LIMITS.firstName ||
    lastName.length > CONTACT_LIMITS.lastName
  ) {
    return {
      ok: false,
      error: `Please keep each name under ${CONTACT_LIMITS.firstName} characters.`,
    };
  }

  if (!email) {
    return { ok: false, error: "Email address is required." };
  }
  if (email.length > CONTACT_LIMITS.email || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  if (phone.length > CONTACT_LIMITS.phone || !PHONE_PATTERN.test(phone)) {
    return { ok: false, error: "Please enter a valid phone number." };
  }

  if (service && !Object.hasOwn(SERVICE_LABELS, service)) {
    return { ok: false, error: "Please choose a service from the list." };
  }

  if (!message) {
    return { ok: false, error: "Please include a message." };
  }
  if (message.length > CONTACT_LIMITS.message) {
    return {
      ok: false,
      error: `Please keep your message under ${CONTACT_LIMITS.message} characters.`,
    };
  }

  for (const value of [firstName, lastName, email, phone, service]) {
    if (CONTROL_CHARS.test(value) || LINE_BREAKS.test(value)) {
      return { ok: false, error: "Please remove unusual characters from the form." };
    }
  }
  if (CONTROL_CHARS.test(message)) {
    return { ok: false, error: "Please remove unusual characters from your message." };
  }

  return {
    ok: true,
    value: { firstName, lastName, email, phone, service, message },
  };
}
