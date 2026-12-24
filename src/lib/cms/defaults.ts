import type { CmsHome, CmsNav, CmsSite, PromoCard, EditTile, WhyCard } from "./types";

/** Used when Sanity isn't connected, or for any field an editor hasn't filled in. This is the site exactly as designed. */
export const DEFAULT_SITE: CmsSite = {
  siteName: "ManaBrand",
  defaultTitle: "ManaBrand — Fashion from local makers",
  titleTemplate: "%s · ManaBrand",
  description: "A local fashion marketplace for men's and women's clothing from verified sellers in Ichapuram. Footwear coming soon. Delivery within 48 hours.",
  announcementEnabled: true,
  announcements: [
    { text: "Delivery within 48 hours" },
    { text: "Use WELCOME10 for 10% off", highlight: "WELCOME10", hideOnMobile: true },
  ],
  footerAbout: "A local fashion marketplace for men and women — from verified sellers in Ichapuram.",
  newsletterTitle: "Get 10% off your first order",
  copyright: "© 2026 ManaBrand Pvt. Ltd. All rights reserved.",
  madeIn: "Made in Ichapuram",
  supportPhone: "+91 831 765 8309",
  instagram: "https://www.instagram.com/manabrand.co.in",
};

export const DEFAULT_NAV: CmsNav = {
  headerLinks: null,
  accountLabel: "Account",
  footerColumns: [
    { title: "Shop", links: [{ label: "Men", href: "/men" }, { label: "Women", href: "/women" }, { label: "Footwear (soon)", href: "/category/footwear" }, { label: "New arrivals", href: "/new" }, { label: "Sale", href: "/sale" }] },
    { title: "Help", links: [{ label: "Track order", href: "/track-order" }, { label: "Shipping & delivery", href: "/shipping-returns" }, { label: "Size guide", href: "/size-guide" }, { label: "FAQs", href: "/faq" }, { label: "Contact us", href: "/contact" }] },
    { title: "ManaBrand", links: [{ label: "Our story", href: "/about" }, { label: "Sell on ManaBrand", href: "/seller/register" }, { label: "Privacy policy", href: "/privacy" }, { label: "Terms of use", href: "/terms" }] },
  ],
  mobileQuickLinks: [
    { label: "Track order", href: "/track-order" }, { label: "Help & FAQs", href: "/faq" }, { label: "Size guide", href: "/size-guide" }, { label: "Contact us", href: "/contact" },
  ],
};

export const DEFAULT_HOME: CmsHome = {
  slides: [
    {
      headline: "Fashion for Everyone,\nAll in One Place.", headlineEmphasis: "All in One Place.",
      subtitle: "Discover the best of Ichapuram fashion with ManaBrand — trusted local shops, all in one marketplace.",
      subtitleShort: "The best of Ichapuram fashion, at your door.",
      subtitleHighlight: "Ichapuram fashion",
    },
    {
      headline: "Bringing Local Fashion\nCloser to You.", headlineEmphasis: "Local Fashion", category: "men",
      subtitle: "Discover unique pieces from local makers and support the shops that make Ichapuram special. Your community, your marketplace.",
      subtitleShort: "Support local. Wear local.",
      subtitleHighlight: "Wear local.",
    },
    {
      headline: "Style That\nFeels Like You", headlineEmphasis: "You", category: "women",
      subtitle: "Handloom, ethnic and everyday fashion from trusted makers, delivered within 48 hours.",
      subtitleShort: "Everyday fashion, delivered within 48 hours.",
      subtitleHighlight: "delivered within 48 hours",
    },
  ],
  primaryCta: { label: "Shop now", href: "/shop" },
  secondaryCta: { label: "Categories", href: "/#categories" },
  categoryImages: [],
  categoriesCardTitle: "Popular categories",
  categoriesTitle: "Shop by category",
  trendingTitle: "Trending now",
  newArrivalsTitle: "New arrivals",
  sellersTitle: "Local sellers",
  sellersSubtitle: "Shops from right here in Ichapuram — verified, and rated by your neighbours.",
  promoCards: [
    { title: "The Wedding Edit", text: "Silk sarees, statement jewellery and festive wear for the season of shaadis.", href: "/collections/wedding-edit", photo: "saree" },
    { title: "Street Style", text: "Shirts, denim and layers for everyday menswear — from local studios.", href: "/collections/street-style", photo: "jacket" },
  ] as PromoCard[],
  promoEyebrow: "Curated",
  promoTitle: "Fashion edits",
  editTiles: [
    { title: "New Drops", href: "/new" },
    { title: "Under ₹999", href: "/shop?max=999&sort=price-asc" },
    { title: "Trending", href: "/shop?sort=rating" },
    { title: "Best Sellers", href: "/shop?sort=rating&rating=4" },
    { title: "Big Discounts", href: "/shop?discount=20&sort=discount" },
    { title: "Weekend Vibes", href: "/shop?sort=new" },
  ] as EditTile[],
  editsEyebrow: "Curated",
  editsTitle: "Today's Edits",
  whyEyebrow: "Why ManaBrand",
  whyTitle: "Beyond the Product",
  whyTitleHighlight: "Product",
  whyCards: [
    { label: "KYC-verified local makers", titleLine1: "Verified", titleLine2: "Sellers", text: "Every maker is identity-checked and quality-reviewed before they list a single product — real people, real stock." },
    { label: "Delivered within 48 hours", titleLine1: "Lightning", titleLine2: "Delivery", text: "Orders are packed and delivered within 48 hours, with live tracking from the moment you order." },
    { label: "Pay at your door", titleLine1: "Cash on", titleLine2: "Delivery", text: "Prefer to pay when your order arrives? Cash on delivery is available on every order." },
  ] as WhyCard[],
  sellEyebrow: "For sellers · Ichapuram",
  sellTitle: "Sell on ManaBrand",
  sellTitleHighlight: "ManaBrand",
  sellDescription: "Run a boutique, footwear shop, gift store, home decor studio or any small business in town? Open your storefront on Ichapuram's own marketplace and reach every shopper nearby — we handle delivery, payments and support. Clothing leads today, but we're open to every category a local business sells.",
};
