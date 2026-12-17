import { Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { TiltCard } from "../components/TiltCard";

export function Contact() {
  return (
    <div className="mx-auto max-w-4xl px-5 sm:px-8 py-14 sm:py-20 space-y-10">
      <div className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4D9A0]">
          Support &amp; Inquiries
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#FFF8ED]">
          Contact Ditto3D
        </h1>
        <p className="text-base text-[#F5EBDD]/72 leading-relaxed">
          Have questions about creating 3D assets, image framing tips, or your
          private studio workspace? Reach us using the channels below.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <TiltCard
          maxTilt={8}
          depthZ={15}
          className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-6 space-y-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#0B0907]/85 text-[#F4D9A0]">
            <Mail className="h-5 w-5" />
          </div>
          <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
            Studio Concierge
          </h2>
          <p className="text-sm text-[#F5EBDD]/72 leading-relaxed">
            For account support, design feedback, or workspace questions, contact{" "}
            <span className="text-[#F4D9A0]">support@ditto3d.studio</span>.
          </p>
        </TiltCard>

        <TiltCard
          maxTilt={8}
          depthZ={15}
          className="rounded-2xl mocha-glass border border-[#F4D9A0]/16 p-6 space-y-3"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4D9A0]/25 bg-[#0B0907]/85 text-[#F4D9A0]">
            <MessageSquare className="h-5 w-5" />
          </div>
          <h2 className="font-serif-display text-xl font-semibold text-[#FFF8ED]">
            Photography Tips
          </h2>
          <p className="text-sm text-[#F5EBDD]/72 leading-relaxed">
            Upload crisp, evenly lit JPG or PNG photos with your subject centered
            for the cleanest dimensional form.
          </p>
        </TiltCard>
      </div>

      <TiltCard
        maxTilt={5}
        depthZ={14}
        className="rounded-2xl mocha-glass border border-[#F4D9A0]/18 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#F4D9A0] shrink-0 mt-0.5" />
          <p className="text-sm text-[#F5EBDD]/72">
            Already have an account? Enter your workspace to manage saved creations
            or launch a new conversion.
          </p>
        </div>
        <Link
          to="/login"
          className="rounded-full bg-gradient-to-r from-[#F4D9A0] to-[#B98245] px-6 py-2.5 text-xs font-semibold text-[#0B0907] transition-all shrink-0 text-center"
        >
          Sign In
        </Link>
      </TiltCard>
    </div>
  );
}
