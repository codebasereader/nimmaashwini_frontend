import { Eye, HandHeart, Sprout, Star, TrendingUp, Users } from "lucide-react";
import { useProductViewers } from "../../hooks/useProductViewers";
import { iconProps } from "../../lib/icons";
import { isMultigrainMaltSlug } from "../../lib/product";

const HAIR_OIL_SLUG = "herbal-hair-oil";

const MALT_PROOF = {
  primary: {
    icon: Users,
      label: "80,000+ customers reviewed this product",
  },
  secondary: {
    icon: Star,
    label: "Trusted for everyday family wellness",
  },
};

const PROOF_BY_SLUG = {
  [HAIR_OIL_SLUG]: {
    primary: {
      icon: TrendingUp,
      label: "5,000+ customers reported reduced hair fall",
    },
    secondary: {
      icon: Sprout,
      label: "Natural growth care with herbal oils",
    },
  },
};

const DEFAULT_PROOF = {
  primary: {
    icon: Users,
    label: "Loved by families across India",
  },
  secondary: {
    icon: Star,
    label: "Crafted the traditional way",
  },
};

/** One person is just this visitor, so it isn't worth showing. */
function getViewerText(viewers) {
  if (viewers?.now > 1) return [viewers.now, "people are viewing this right now"];
  if (viewers?.today > 1) return [viewers.today, "people viewed this today"];
  return null;
}

function ProofRow({ icon: Icon, label }) {
  return (
    <div className="flex items-start gap-2.5 text-body-sm text-brown-700">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-olive-100 text-olive-800">
        <Icon {...iconProps(14)} />
      </span>
      <span className="leading-snug">{label}</span>
    </div>
  );
}

/**
 * Minimal social-proof block for product detail hero.
 */
export default function ProductSocialProof({ slug }) {
  const proof = isMultigrainMaltSlug(slug)
    ? MALT_PROOF
    : PROOF_BY_SLUG[slug] || DEFAULT_PROOF;
  const viewerText = getViewerText(useProductViewers(slug));

  return (
    <div className="mt-5 space-y-3 border-y border-cream-300/90 py-4">
      <ProofRow icon={proof.primary.icon} label={proof.primary.label} />
      <ProofRow icon={proof.secondary.icon} label={proof.secondary.label} />
      {viewerText ? (
        <div className="flex items-center gap-2.5 text-body-sm text-olive-800">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-100 text-olive-800">
            <Eye {...iconProps(14)} />
          </span>
          <span className="leading-snug">
            <span className="font-semibold tabular-nums">{viewerText[0]}</span>{" "}
            {viewerText[1]}
          </span>
        </div>
      ) : (
        <ProofRow icon={HandHeart} label="Handcrafted in small batches with care" />
      )}
    </div>
  );
}
