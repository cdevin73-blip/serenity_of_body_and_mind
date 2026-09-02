import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { Toast, useToast } from "../../components/Toast";
import { AGREEMENT_VERSION, AGREEMENT_SECTIONS as SECTIONS } from "../../lib/agreementText";

export function AgreementStep() {
  const { advance } = useOutletContext();
  const { session, profile } = useAuth();
  const { toast, showToast, clearToast } = useToast();
  const [name, setName] = useState(profile?.full_name || "");
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = name.trim().length > 1 && agreed && !submitting;

  async function handleSubmit() {
    if (!canSubmit || !session?.user) return;
    setSubmitting(true);

    const signedAt = new Date().toISOString();

    const { error } = await supabase.from("agreements").insert({
      user_id: session.user.id,
      agreement_version: AGREEMENT_VERSION,
      signature_method: "typed_name",
      signature_name: name.trim(),
      user_agent: navigator.userAgent,
    });

    if (error) {
      console.error("Agreement save error:", error);
      showToast("Something went wrong saving your signature — please try again.");
      setSubmitting(false);
      return;
    }

    // Best-effort - the signature is already saved above, which is the
    // source of truth. A failed email shouldn't block onboarding.
    try {
      await fetch("/api/send-agreement-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: session.user.email,
          signatureName: name.trim(),
          signedAt,
          agreementVersion: AGREEMENT_VERSION,
        }),
      });
    } catch (emailErr) {
      console.error("Agreement email send error:", emailErr);
    }

    await advance("quiz_learning_style", "/onboarding/quiz/learning-style");
  }

  return (
    <>
      <Toast toast={toast} onClose={clearToast} />
      <div className="ob-title">Client Services Agreement 📋</div>
      <div className="ob-sub">Please read through the agreement below, then sign to continue.</div>

      <div className="legal-notice">
        <strong>Important:</strong> Services provided by Serenity of Body and Mind are nutrition
        education and holistic wellness coaching only. Caroline Devin is not a licensed physician,
        registered dietitian, or other licensed healthcare professional. Coaching is educational in
        nature and not a substitute for professional medical advice — please consult your physician
        before implementing any nutrition, supplement, exercise, wellness, or lifestyle recommendations.
      </div>

      <div className="legal-box">
        {SECTIONS.map(s => (
          <div key={s.h}>
            <h4>{s.h}</h4>
            {s.p.map((para, i) => <p key={i}>{para}</p>)}
          </div>
        ))}
      </div>

      <div className="field-group">
        <div className="field-label">Type your full legal name to sign</div>
        <input className="text-input" placeholder="Your full name" value={name} onChange={e => setName(e.target.value)} />
      </div>

      <div className="agree-row">
        <input id="agree-checkbox" type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
        <label htmlFor="agree-checkbox">
          I have read, understood, and agree to the terms of this Client Services Agreement (Version {AGREEMENT_VERSION}).
        </label>
      </div>

      <div className="ob-actions">
        <button className="btn-next" disabled={!canSubmit} onClick={handleSubmit}>
          {submitting ? "Signing…" : "Sign & Continue →"}
        </button>
      </div>
    </>
  );
}
