// Sends Focused ADHD sessions registrations from this site into MailerLite.
//
// WHY THIS EXISTS
// ---------------
// The register form moved from the ADHD Hub to /focused-adhd-sessions on
// 21 Oct 2026. The Hub has a submission-created function that adds people to
// the "ADHD Belonging registrations" group, which fires the one confirmation
// email ("Focused ADHD sessions – list confirmation"). This site had no such
// function, so registrations were stored in Netlify Forms but never reached
// MailerLite and nobody got the confirmation email. Found 2 Dec 2026.
//
// Netlify runs this automatically on every VERIFIED form submission (spam is
// screened first). It is not a public endpoint.
//
// Needs MAILERLITE_API_KEY set on this Netlify project (Functions scope).
//
// Only the email, first name and consent evidence go to MailerLite. Mobile,
// state and referral details stay in Netlify Forms.

const ML_BASE = "https://connect.mailerlite.com/api";

// The internal form, group and consent names keep the old "ADHD Belonging"
// wording on purpose: the live automation is keyed to this exact group name.
const REGISTER_FORM_NAME = "adhd-belonging-register";
const REGISTER_GROUP_NAME = "ADHD Belonging registrations";
const REGISTER_CONSENT_VERSION = "adhd-belonging-register-v1";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SubmissionEvent {
  payload?: {
    data?: Record<string, string | undefined>;
    email?: string;
    form_name?: string;
    created_at?: string;
  };
}

function authHeaders(apiKey: string, withContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
  if (withContentType) headers["Content-Type"] = "application/json";
  return headers;
}

async function findGroup(apiKey: string, groupName: string): Promise<string | null> {
  // Find only. Never create: a new, empty group would not be linked to the
  // confirmation automation, so the person would get nothing.
  const res = await fetch(
    `${ML_BASE}/groups?filter[name]=${encodeURIComponent(groupName)}&limit=100`,
    { headers: authHeaders(apiKey) },
  );
  if (!res.ok) {
    console.error("mailerlite groups list failed", res.status);
    return null;
  }
  const body = (await res.json()) as { data?: Array<{ id: string; name: string }> };
  return body.data?.find((g) => g.name === groupName)?.id ?? null;
}

async function upsertSubscriber(
  apiKey: string,
  email: string,
  fields: Record<string, string>,
  groupId: string,
): Promise<boolean> {
  // POST /subscribers is an upsert by email. Status is not forced, so the
  // account's own opt-in setting wins.
  const res = await fetch(`${ML_BASE}/subscribers`, {
    method: "POST",
    headers: authHeaders(apiKey, true),
    body: JSON.stringify({ email, fields, groups: [groupId] }),
  });
  if (res.ok) return true;
  console.warn("mailerlite subscriber upsert failed", res.status, await res.text());

  // Retry without custom fields, so a renamed field can never cost a registration.
  const retry = await fetch(`${ML_BASE}/subscribers`, {
    method: "POST",
    headers: authHeaders(apiKey, true),
    body: JSON.stringify({ email, groups: [groupId] }),
  });
  if (!retry.ok) {
    console.error("mailerlite subscriber upsert retry failed", retry.status);
    return false;
  }
  console.warn("mailerlite upsert succeeded only without custom fields");
  return true;
}

export default async function handler(request: Request): Promise<Response> {
  let event: SubmissionEvent = {};
  try {
    event = (await request.json()) as SubmissionEvent;
  } catch {
    console.error("submission-created: body was not JSON");
    return new Response("bad payload", { status: 400 });
  }

  // Every other form on this site (enquiries, WorkCover referrals) is handled
  // by email notification only and must never reach the mailing list.
  const formName = (event.payload?.form_name ?? event.payload?.data?.["form-name"] ?? "").trim();
  if (formName !== REGISTER_FORM_NAME) {
    return new Response("ignored", { status: 200 });
  }

  const data = event.payload?.data ?? {};
  const email = (data.email ?? event.payload?.email ?? "").trim().toLowerCase();
  const firstName = (data.first_name ?? "").trim().slice(0, 80);
  const consentVersion = (data.consent ?? "").trim();
  const ticked = (data.consented ?? "").trim().toLowerCase();
  // The form has no consented_at field; the time Netlify received the
  // submission (with the required consent box ticked) is the consent time.
  const consentedAt = (data.consented_at ?? event.payload?.created_at ?? "").trim();

  if (!email || !EMAIL_SHAPE.test(email)) {
    console.error("submission-created: registration has an invalid email shape");
    return new Response("invalid email", { status: 400 });
  }
  if (consentVersion !== REGISTER_CONSENT_VERSION || ticked !== "yes" || !consentedAt) {
    console.error("submission-created: registration consent evidence missing or invalid");
    return new Response("invalid consent", { status: 422 });
  }

  const apiKey = (process.env.MAILERLITE_API_KEY ?? "").trim();
  if (!apiKey) {
    console.error(
      "submission-created: MAILERLITE_API_KEY is not set, so this registration got NO confirmation email",
    );
    return new Response("provider not configured", { status: 500 });
  }

  const groupId = await findGroup(apiKey, REGISTER_GROUP_NAME);
  if (!groupId) {
    console.error(
      "submission-created: registration group not found; stored in Netlify Forms but no confirmation sent",
    );
    return new Response("provider group unavailable", { status: 502 });
  }

  const fields: Record<string, string> = {
    signup_source: "adhd_belonging",
    consent_version: consentVersion,
    consented_at: consentedAt,
  };
  if (firstName) fields.name = firstName;

  const synced = await upsertSubscriber(apiKey, email, fields, groupId);
  if (!synced) {
    console.error("submission-created: stored in Netlify Forms but NOT synced to MailerLite");
    return new Response("provider upsert failed", { status: 502 });
  }
  return new Response("ok", { status: 200 });
}
