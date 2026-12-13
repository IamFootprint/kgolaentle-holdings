// Contact form field limits, shared by the server action (enforced) and the form (maxLength hints).
export const CONTACT_LIMITS = {
  firstName: 100,
  lastName: 100,
  email: 254,
  phone: 30,
  message: 5000,
} as const;

export const SERVICE_LABELS: Record<string, string> = {
  rentals: "Kgolaentle Rentals",
  courier: "Courier Services",
  technology: "Technology Solutions",
  beauty: "Opulent Beauty",
  other: "General Inquiry",
};
