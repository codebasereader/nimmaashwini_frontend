import interBold from "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf?url";
import interRegular from "@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url";
import interSemibold from "@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf?url";
import kannadaBold from "@expo-google-fonts/noto-sans-kannada/700Bold/NotoSansKannada_700Bold.ttf?url";
import kannadaRegular from "@expo-google-fonts/noto-sans-kannada/400Regular/NotoSansKannada_400Regular.ttf?url";
import { saveAs } from "file-saver";
import { fetchAdminPaymentSettings } from "../../api/upiOrders";
import logoUrl from "../../assets/invoice/logo.jpg";
import { buildInvoicePdf } from "./buildInvoicePdf";

const FONT_URLS = {
  regular: interRegular,
  semibold: interSemibold,
  bold: interBold,
  kannada: kannadaRegular,
  kannadaBold,
};

async function loadBytes(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("The invoice files couldn't load.");
  return new Uint8Array(await response.arrayBuffer());
}

/** Load this module with import(): the PDF code and fonts are large. */
export async function downloadInvoices(orders, token) {
  const [settings, logo, ...fontBytes] = await Promise.all([
    fetchAdminPaymentSettings(token),
    loadBytes(logoUrl),
    ...Object.values(FONT_URLS).map(loadBytes),
  ]);
  const fonts = Object.fromEntries(
    Object.keys(FONT_URLS).map((name, index) => [name, fontBytes[index]]),
  );
  const { signatureImage, bank } = settings.invoice || {};
  const signatureBytes = signatureImage ? await loadBytes(signatureImage) : null;
  // The live backend gives a link, not a data URL, so check the file itself.
  const signature = signatureBytes && {
    bytes: signatureBytes,
    type: signatureBytes[0] === 0x89 ? "image/png" : "image/jpeg",
  };

  const pdf = await buildInvoicePdf({
    orders,
    seller: { bank },
    fonts,
    logo,
    signature,
  });
  const name =
    orders.length === 1
      ? `Invoice_${orders[0].orderNumber}.pdf`
      : `Invoices_${orders.length}_orders.pdf`;
  saveAs(new Blob([pdf], { type: "application/pdf" }), name);
}
