import { Mail } from "lucide-react";
import { RiWhatsappFill } from "react-icons/ri";

const WHATSAPP_NUMBER = "971557028756";

interface RemoteContactSectionProps {
  sectionTitle: string;
  headline: string;
  email: string;
  whatsappMessage: string;
}

export function RemoteContactSection({
  sectionTitle,
  headline,
  email,
  whatsappMessage,
}: RemoteContactSectionProps) {
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <div>
      <h3 className="text-lg font-semibold mb-3 text-[#d4af37]">{sectionTitle}</h3>
      <div className="rounded-xl border border-white/10 bg-white/5 p-6 md:p-8">
        <p className="text-base md:text-lg font-semibold text-white mb-6">{headline}</p>
        <div className="flex flex-col gap-4">
          <a
            href={`mailto:${email}`}
            className="inline-flex items-center gap-3 text-sm text-slate-200 hover:text-[#d4af37] transition"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#d4af37]">
              <Mail className="h-5 w-5" />
            </span>
            <span dir="ltr">{email}</span>
          </a>
          <a
            href={whatsappHref}
            className="inline-flex items-center gap-3 text-sm text-slate-200 hover:text-[#d4af37] transition"
            target="_blank"
            rel="noreferrer"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-500/15 text-green-400">
              <RiWhatsappFill className="h-5 w-5" />
            </span>
            <span dir="ltr">+{WHATSAPP_NUMBER}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
