import { FlaskConical } from "lucide-react";
import { DEMO_ORDERS } from "../../lib/demoMode";
import { iconProps } from "../../lib/icons";

export default function DemoDataNote() {
  if (!DEMO_ORDERS) return null;
  return (
    <p className="mb-5 flex items-start gap-2.5 rounded-lg border border-sky-300 bg-sky-100 px-4 py-3 text-body-sm font-medium text-sky-900">
      <FlaskConical {...iconProps(18)} className="mt-0.5 shrink-0" />
      Local demo data. Real orders are not shown or changed here, and no WhatsApp
      message is really sent.
    </p>
  );
}
