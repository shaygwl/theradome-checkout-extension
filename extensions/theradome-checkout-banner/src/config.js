import { useEffect, useState } from "preact/hooks";

// Checkout config lives in a single `checkout_config` metaobject entry (handle
// `default`) that marketing edits under Content → Metaobjects. Every field
// falls back to the value below on its own, so a missing entry, an empty
// field, a broken image or a failed request all render exactly what checkout
// showed before the metaobject existed.

const CDN = "https://cdn.shopify.com/s/files/1/0721/6024/8100/files";

/** @typedef {`${number}/${number}`} AspectRatio */
/** @param {number} width @param {number} height */
const ratio = (width, height) => /** @type {AspectRatio} */ (`${width}/${height}`);

export const DEFAULT_CONFIG = {
  variants: {
    proHelmet: "gid://shopify/ProductVariant/45238034825508",
    evoHelmet: "gid://shopify/ProductVariant/45238037152036",
    hairBundle: "gid://shopify/ProductVariant/51972662722852",
    proWarranty: "gid://shopify/ProductVariant/45238043246884",
    evoWarranty: "gid://shopify/ProductVariant/45238044786980",
    ebook: "gid://shopify/ProductVariant/49994774905124",
  },
  // Any variant of these products is a PRO / EVO helmet, on top of the variants above
  helmetProducts: {
    pro: ["gid://shopify/Product/8321560084772"],
    evo: ["gid://shopify/Product/8321561362724"],
  },
  // A product of this type that is in neither list (a separate sale listing,
  // say) still counts as a helmet, and as PRO or EVO by the warranty beside it
  helmetProductType: "Theradome Helmet Category (NEW)",
  // A bundle line on one of these plans gets the *Subscription discount code
  subscriptionSellingPlans: ["gid://shopify/SellingPlan/692041908516"],
  // s-image defaults to a 1/1 frame, so each banner carries its real width/height ratio
  images: {
    headerHelmetDesktop: { url: `${CDN}/helmet-top-banner.png?v=1775127559`, aspectRatio: ratio(2180, 478) },
    headerHelmetMobile: { url: `${CDN}/helmet-top-banner-mobile.png?v=1775133598`, aspectRatio: ratio(1500, 800) },
    headerBundleDesktop: { url: `${CDN}/bundle-top-banner.png?v=1775127613`, aspectRatio: ratio(2180, 478) },
    headerBundleMobile: { url: `${CDN}/bundle-top-banner-mobile.png?v=1775133812`, aspectRatio: ratio(1500, 800) },
    bundle: { url: `${CDN}/bundle-checkout-banner.png?v=1775126842`, aspectRatio: ratio(878, 576) },
    bundleNoShipping: { url: `${CDN}/bundle-checkout-banner-no-shipping.png?v=1780985632`, aspectRatio: ratio(878, 444) },
    sixMonth: { url: `${CDN}/Row_f346b3a3-87d3-478f-93a5-f22abb11e425.png?v=1724425851`, aspectRatio: ratio(1756, 1824) },
    sixMonthNoShipping: { url: `${CDN}/6-month-banner-no-shipping.png?v=1780985625`, aspectRatio: ratio(1756, 1538) },
    twelveMonth: { url: `${CDN}/twelve_month_warranty_banner.png?v=1789390950`, aspectRatio: ratio(878, 1096) },
    twelveMonthNoShipping: { url: `${CDN}/twelve_month_warranty_banner_no_ship.png?v=1789391204`, aspectRatio: ratio(878, 964) },
  },
  discountCodes: {
    pro: "PROBUNDLE26",
    proQuiz: "TQPRO26",
    evo: "EVOBUNDLE26",
    evoQuiz: "TQEVO26",
    proSubscription: "PROBUNDLE26S",
    proQuizSubscription: "TQPRO26S",
    evoSubscription: "EVOBUNDLE26S",
    evoQuizSubscription: "TQEVO26S",
  },
  // Sale calendar, all times PST. From each start until the next one, the
  // auto-applied code is the tier's (SAVE300PRO, SAVE300TQEVO...), which also
  // covers the $0 subscription. An optional evoTier gives EVO its own tier;
  // without it EVO follows tier. Before the first start, or after an entry
  // with an empty tier, the discount codes above apply. Canada never gets a sale.
  saleSchedule: [
    { start: "2026-11-01T00:00:00-08:00", tier: "SAVE200" },
    { start: "2026-11-06T00:00:00-08:00", tier: "SAVE300" },
    { start: "2026-11-10T00:00:00-08:00", tier: "SAVE200" },
    { start: "2026-11-13T00:00:00-08:00", tier: "SAVE300" },
    { start: "2026-11-30T00:00:00-08:00", tier: "SAVE300", evoTier: "SAVE150" },
    { start: "2026-12-08T00:00:00-08:00", tier: "SAVE200" },
  ],
};

// Metaobject field key → config key
const VARIANT_FIELDS = {
  pro_helmet: "proHelmet",
  evo_helmet: "evoHelmet",
  hair_bundle: "hairBundle",
  pro_warranty: "proWarranty",
  evo_warranty: "evoWarranty",
  ebook: "ebook",
};

const IMAGE_FIELDS = {
  header_helmet_desktop: "headerHelmetDesktop",
  header_helmet_mobile: "headerHelmetMobile",
  header_bundle_desktop: "headerBundleDesktop",
  header_bundle_mobile: "headerBundleMobile",
  bundle_banner: "bundle",
  bundle_banner_no_shipping: "bundleNoShipping",
  six_month_banner: "sixMonth",
  six_month_banner_no_shipping: "sixMonthNoShipping",
  twelve_month_banner: "twelveMonth",
  twelve_month_banner_no_shipping: "twelveMonthNoShipping",
};

const DISCOUNT_CODE_KEYS = {
  pro: "pro",
  pro_quiz: "proQuiz",
  evo: "evo",
  evo_quiz: "evoQuiz",
  pro_subscription: "proSubscription",
  pro_quiz_subscription: "proQuizSubscription",
  evo_subscription: "evoSubscription",
  evo_quiz_subscription: "evoQuizSubscription",
};

const HELMET_PRODUCT_FIELDS = {
  pro_helmet_products: "pro",
  evo_helmet_products: "evo",
};

const CONFIG_QUERY = `query CheckoutConfig {
  metaobject(handle: { type: "checkout_config", handle: "default" }) {
    fields {
      key
      value
      reference {
        __typename
        ... on MediaImage {
          image {
            url
            width
            height
          }
        }
      }
    }
  }
}`;

// Past this the remote config is ignored for the rest of the session, so the
// banner and discount codes never switch under the buyer after first render.
const CONFIG_TIMEOUT_MS = 4000;

const VARIANT_GID = /^gid:\/\/shopify\/ProductVariant\/\d+$/;
const PRODUCT_GID = /^gid:\/\/shopify\/Product\/\d+$/;
const SELLING_PLAN_GID = /^gid:\/\/shopify\/SellingPlan\/\d+$/;

// List fields add to the defaults, so a wrong or partial list in the admin
// can never stop the regular helmets or the $0 plan from being recognised
const addIds = (defaults, value, pattern, gidPrefix) => {
  const list = parseJson(value);
  if (!Array.isArray(list)) return defaults;
  const ids = list
    .map((id) => (typeof id === "string" ? id.trim() : ""))
    .map((id) => (/^\d+$/.test(id) ? `${gidPrefix}${id}` : id))
    .filter((id) => pattern.test(id));
  return [...new Set([...defaults, ...ids])];
};

const parseJson = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

const isCode = (value) => typeof value === "string" && value.trim() !== "";

// An empty tier is allowed: it ends the sale from that start
const TIER = /^[A-Z0-9]*$/;

// Full ISO time with an explicit offset, e.g. 2026-11-06T00:00:00-08:00, so a
// loose date like "Nov 32" is rejected and the buyer's time zone never matters
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/;
const isStart = (start) => ISO_WITH_OFFSET.test(start) && Number.isFinite(Date.parse(start));

// A schedule from the admin replaces the built-in one only when every entry is
// valid, so one typo can never leave checkout half on the old calendar
const toSchedule = (value) => {
  const list = parseJson(value);
  if (!Array.isArray(list) || list.length === 0) return null;
  const entries = list.map((entry) => {
    const evoTier = entry?.evoTier ?? entry?.evo_tier;
    return {
      start: typeof entry?.start === "string" ? entry.start.trim() : "",
      tier: typeof entry?.tier === "string" ? entry.tier.trim().toUpperCase() : null,
      evoTier: evoTier === undefined ? undefined : typeof evoTier === "string" ? evoTier.trim().toUpperCase() : null,
    };
  });
  const valid = entries.every(
    ({ start, tier, evoTier }) =>
      isStart(start) && tier !== null && TIER.test(tier) && evoTier !== null && (evoTier === undefined || TIER.test(evoTier))
  );
  return valid ? entries : null;
};

const toImage = (reference) => {
  const image = reference?.__typename === "MediaImage" ? reference.image : null;
  const { url, width, height } = image ?? {};
  if (typeof url !== "string" || !url.startsWith("https://cdn.shopify.com/")) return null;
  if (!(width > 0 && height > 0)) return null;
  return { url, aspectRatio: ratio(width, height) };
};

export function mergeConfig(defaults, fields) {
  const config = {
    variants: { ...defaults.variants },
    images: { ...defaults.images },
    discountCodes: { ...defaults.discountCodes },
    helmetProducts: { ...defaults.helmetProducts },
    helmetProductType: defaults.helmetProductType,
    subscriptionSellingPlans: defaults.subscriptionSellingPlans,
    saleSchedule: defaults.saleSchedule,
  };
  if (!Array.isArray(fields)) return config;

  for (const { key, value, reference } of fields) {
    if (key in VARIANT_FIELDS) {
      if (VARIANT_GID.test(value ?? "")) config.variants[VARIANT_FIELDS[key]] = value;
    } else if (key in IMAGE_FIELDS) {
      const image = toImage(reference);
      if (image) config.images[IMAGE_FIELDS[key]] = image;
    } else if (key === "discount_codes") {
      const codes = parseJson(value);
      for (const [remoteKey, configKey] of Object.entries(DISCOUNT_CODE_KEYS)) {
        if (isCode(codes?.[remoteKey])) config.discountCodes[configKey] = codes[remoteKey].trim();
      }
    } else if (key in HELMET_PRODUCT_FIELDS) {
      const model = HELMET_PRODUCT_FIELDS[key];
      config.helmetProducts[model] = addIds(defaults.helmetProducts[model], value, PRODUCT_GID, "gid://shopify/Product/");
    } else if (key === "helmet_product_type") {
      if (isCode(value)) config.helmetProductType = value.trim();
    } else if (key === "subscription_selling_plans") {
      config.subscriptionSellingPlans = addIds(defaults.subscriptionSellingPlans, value, SELLING_PLAN_GID, "gid://shopify/SellingPlan/");
    } else if (key === "sale_schedule") {
      config.saleSchedule = toSchedule(value) ?? defaults.saleSchedule;
    }
  }
  return config;
}

// Returns { config, ready }. `ready` turns true once the metaobject has loaded,
// failed or timed out; until then `config` is DEFAULT_CONFIG.
export function useCheckoutConfig() {
  const [state, setState] = useState({ config: DEFAULT_CONFIG, ready: false });

  useEffect(() => {
    let settled = false;
    const settle = (config) => {
      if (settled) return;
      settled = true;
      setState({ config, ready: true });
    };

    const timeout = setTimeout(() => settle(DEFAULT_CONFIG), CONFIG_TIMEOUT_MS);

    shopify
      .query(CONFIG_QUERY)
      .then(({ data, errors }) => {
        if (errors?.length) console.error("checkout_config query errors:", errors);
        settle(mergeConfig(DEFAULT_CONFIG, /** @type {any} */ (data)?.metaobject?.fields));
      })
      .catch((err) => {
        console.error("Failed to load checkout_config:", err);
        settle(DEFAULT_CONFIG);
      })
      .finally(() => clearTimeout(timeout));

    return () => clearTimeout(timeout);
  }, []);

  return state;
}

export const hasVariant = (lines, variantGid) =>
  lines.some((line) => line?.merchandise?.id === variantGid);

// pro / evo: a listed helmet variant or product. unlisted: a helmet-type
// product in neither list, which the caller can pair up by warranty.
export function detectHelmets(lines, { variants, helmetProducts, helmetProductType }) {
  const helmets = { pro: false, evo: false, unlisted: false };
  for (const line of lines) {
    const variantId = line?.merchandise?.id;
    const product = line?.merchandise?.product;
    if (variantId === variants.proHelmet || helmetProducts.pro.includes(product?.id)) {
      helmets.pro = true;
    } else if (variantId === variants.evoHelmet || helmetProducts.evo.includes(product?.id)) {
      helmets.evo = true;
    } else if (helmetProductType && product?.productType === helmetProductType) {
      helmets.unlisted = true;
    }
  }
  return { ...helmets, any: helmets.pro || helmets.evo || helmets.unlisted };
}

export const hasSubscriptionPlan = (lines, { subscriptionSellingPlans }) =>
  lines.some((line) => subscriptionSellingPlans.includes(line?.merchandise?.sellingPlan?.id));

// The code to auto-apply for a complete PRO or EVO bundle, and the one to try
// if Shopify rejects it. During a sale the sale code (e.g. SAVE300TQPRO) comes
// first, with no fallback.
export function pickBundleCodes({ model, isQuizTaker, isSubscription, saleTier, codes }) {
  const plainCode = isQuizTaker ? codes[`${model}Quiz`] : codes[model];
  const subscriptionCode = isQuizTaker ? codes[`${model}QuizSubscription`] : codes[`${model}Subscription`];
  const regularCode = isSubscription ? subscriptionCode : plainCode;

  // No regular-code fallback during a sale: a buyer who reaches checkout then
  // gets the sale code or nothing, never the pre-sale bundle code
  if (saleTier) {
    return { targetCode: `${saleTier}${isQuizTaker ? "TQ" : ""}${model.toUpperCase()}`, fallbackCode: null };
  }
  return { targetCode: regularCode, fallbackCode: plainCode };
}

// The tier of the latest schedule entry that has started, or null when no sale
// is running (none started yet, or the latest one has an empty tier). For EVO
// the entry's evoTier wins when set.
export function activeSaleTier(schedule, now = Date.now(), model = "pro") {
  let tier = null;
  let latest = -Infinity;
  for (const entry of schedule) {
    const start = Date.parse(entry.start);
    if (start <= now && start > latest) {
      latest = start;
      const evoTier = model === "evo" && entry.evoTier !== undefined ? entry.evoTier : entry.tier;
      tier = entry.tier ? evoTier || null : null;
    }
  }
  return tier;
}
