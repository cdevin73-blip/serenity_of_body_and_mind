import { AGREEMENT_SECTIONS } from "../src/lib/agreementText.js";

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Serenity of Body and Mind <agreements@serenityofbodyandmind.com>";
const COACH_NOTIFY_EMAIL = process.env.COACH_NOTIFY_EMAIL || "caroline@serenityofbodyandmind.com";

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function renderAgreementHtml({ email, signatureName, signedAt, agreementVersion }) {
  const signedDate = new Date(signedAt).toLocaleString("en-US", {
    dateStyle: "long", timeStyle: "short", timeZone: "America/Los_Angeles",
  });

  const sectionsHtml = AGREEMENT_SECTIONS.map(s => `
    <h3 style="font-size:15px;color:#3D2857;margin:24px 0 8px;">${escapeHtml(s.h)}</h3>
    ${s.p.map(p => `<p style="font-size:13px;line-height:1.7;color:#4A4453;margin:0 0 10px;">${escapeHtml(p)}</p>`).join("")}
  `).join("");

  return `
  <div style="font-family:Georgia,serif;max-width:620px;margin:0 auto;padding:32px 24px;color:#3D2857;">
    <h1 style="font-size:22px;font-weight:400;margin-bottom:4px;">Serenity of Body and Mind</h1>
    <p style="font-size:13px;color:#8A7A9C;margin-top:0;">Client Services Agreement — signed copy</p>
    <div style="background:#F5F0FA;border:1px solid #E0D4EC;border-radius:12px;padding:16px 20px;margin:20px 0;font-size:13px;line-height:1.7;">
      This confirms that <strong>${escapeHtml(signatureName)}</strong> (${escapeHtml(email)}) digitally signed the
      Client Services Agreement (Version ${escapeHtml(agreementVersion)}) on <strong>${signedDate} (Pacific time)</strong>.
    </div>
    ${sectionsHtml}
    <p style="font-size:12px;color:#8A7A9C;margin-top:32px;">
      Questions about this agreement? Reply to this email or reach out through the app's Messages tab.
    </p>
  </div>`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { email, signatureName, signedAt, agreementVersion } = req.body || {};

  if (!email || !signatureName || !signedAt || !agreementVersion) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("RESEND_API_KEY is not configured");
    res.status(500).json({ error: "Email service not configured" });
    return;
  }

  try {
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [email],
        bcc: [COACH_NOTIFY_EMAIL],
        subject: `Signed Client Services Agreement — ${signatureName}`,
        html: renderAgreementHtml({ email, signatureName, signedAt, agreementVersion }),
      }),
    });

    if (!resendRes.ok) {
      const detail = await resendRes.text();
      console.error("Resend API error:", resendRes.status, detail);
      res.status(502).json({ error: "Failed to send email" });
      return;
    }

    res.status(200).json({ sent: true });
  } catch (err) {
    console.error("send-agreement-email error:", err);
    res.status(500).json({ error: "Failed to send email" });
  }
}
