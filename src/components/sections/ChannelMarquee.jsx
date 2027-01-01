import { MessageCircle } from "lucide-react";
import { iconProps } from "../../lib/icons";
import { WHATSAPP_CHANNEL_URL } from "../../lib/whatsappChannel";

function Messages() {
  return (
    <span className="channel-marquee-text inline-flex items-center">
      <span lang="kn" className="mx-8">
        ಪ್ರತಿದಿನ ನಾವು ಹಂಚಿಕೊಳ್ಳುವ ನಮ್ಮ ಗ್ರಾಹಕರ ಅನುಭವಗಳು ಹಾಗೂ ವಿಮರ್ಶೆಗಳನ್ನು (Customer
        Reviews) ನೋಡಲು ದಯವಿಟ್ಟು ನಮ್ಮ ಅಧಿಕೃತ ವಾಟ್ಸಾಪ್ ಚಾನಲ್ ಅನ್ನು ಫಾಲೋ ಮಾಡಿ. ❤️🙏{" "}
        <strong>ನಿಮ್ಮ ಅಶ್ವಿನಿ</strong> 🌿
      </span>
      <MessageCircle {...iconProps(16)} className="shrink-0 text-gold-300" />
      <span lang="en" className="mx-8">
        Please follow our official WhatsApp Channel to read the customer
        experiences and reviews (Customer Reviews) that we share every day. ❤️🙏{" "}
        <strong>Nimma Ashwini</strong> 🌿
      </span>
      <MessageCircle {...iconProps(16)} className="shrink-0 text-gold-300" />
    </span>
  );
}

export default function ChannelMarquee() {
  return (
    <a
      href={WHATSAPP_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="focus-ring flex items-stretch bg-olive-800 text-body-sm font-medium text-white hover:bg-olive-900 hover:text-white"
    >
      <span className="channel-marquee min-w-0 flex-1 overflow-hidden py-3">
        <span className="channel-marquee-track">
          <Messages />
          {/* Repeated so the loop has no gap; read out only once. */}
          <span aria-hidden="true">
            <Messages />
          </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-2 bg-gold-300 px-4 text-xs font-bold tracking-wider text-olive-950 uppercase sm:px-6">
        <MessageCircle {...iconProps(16)} />
        Follow
      </span>
    </a>
  );
}
