import { HomeIcon } from "@sanity/icons/Home";
import { defineArrayMember, defineField, defineType } from "sanity";

const cta = (name: string, title: string, desc: string) => defineField({
  name, title, type: "object", group: "hero", description: desc,
  fields: [
    defineField({ name: "label", title: "Button text", type: "string", description: 'What the button says, e.g. "Shop now" or "Browse categories".' }),
    defineField({ name: "href", title: "Where it goes", type: "string", description: "The page it opens when clicked. Examples: /shop, /men, /women, /collections, /#categories", validation: (r) => r.custom((v) => (!v || /^(\/|https?:\/\/)/.test(String(v)) ? true : "Must start with / or https://")) }),
  ],
});

export const homePage = defineType({
  name: "homePage", title: "Home page", type: "document", icon: HomeIcon,
  groups: [
    { name: "hero", title: "Hero", default: true },
    { name: "edits", title: "Quick tiles" },
    { name: "categories", title: "Category photos" },
    { name: "promos", title: "Collection cards" },
    { name: "why", title: "Why ManaBrand" },
    { name: "sell", title: "Sell on ManaBrand" },
    { name: "sections", title: "Section titles" },
  ],
  fields: [
    /* ───────────────────── HERO TAB ───────────────────── */
    defineField({
      name: "heroSlides", title: "Hero banner slides", type: "array", group: "hero",
      description:
        "These are the big banner images at the very top of the homepage. " +
        "Each slide fills the full screen width with a photo, headline and subtitle. " +
        "Visitors see them as an auto-sliding carousel with arrows and dots. " +
        "Add 2–4 slides for the best effect. The two buttons below appear on every slide.",
      of: [defineArrayMember({
        type: "object", name: "heroSlide", title: "Slide",
        fields: [
          defineField({
            name: "headline", title: "Big headline", type: "text", rows: 2,
            validation: (r) => r.required(),
            description:
              "The large text visitors see first (1–2 lines). Press Enter for a second line. " +
              'Example: "Fashion for Everyone,\\nAll in One Place."',
          }),
          defineField({
            name: "headlineEmphasis", title: "Highlighted word(s) in the headline", type: "string",
            description:
              "Optional — type one or two words exactly as they appear in the headline above. " +
              'Those words get a red highlight effect. Example: if the headline is "Style That Feels Like You", ' +
              'type "You" here to highlight it.',
          }),
          defineField({
            name: "subtitle", title: "Description below the headline", type: "text", rows: 3,
            validation: (r) => r.required(),
            description:
              "A short paragraph shown below the headline on desktop (2–3 lines). " +
              "Describe what makes ManaBrand special — local shops, fast delivery, unique fashion, etc.",
          }),
          defineField({
            name: "subtitleShort", title: "Short version for phones", type: "string",
            validation: (r) => r.max(90),
            description:
              "Optional — phones show this instead of the full description above (max 90 characters). " +
              'Keep it punchy, e.g. "The best of Ichapuram fashion, at your door."',
          }),
          defineField({
            name: "subtitleHighlight", title: "Bold words in the description", type: "string",
            description:
              "Optional — type a phrase from the description above to make it bold and underlined. " +
              'Example: if the description says "delivered within 48 hours", type that here.',
          }),
          defineField({
            name: "category", title: "Product category for this slide", type: "string",
            description:
              'Optional — type "men" or "women" to show a small label on the slide. ' +
              "Also picks a matching stock photo automatically if you don't upload your own photo below.",
          }),
          defineField({
            name: "image", title: "Banner photo (desktop)", type: "image", options: { hotspot: true },
            description:
              "Upload a wide landscape photo for this slide (recommended: 2400×1400 pixels or similar). " +
              "This is the big background image visitors see on laptops and tablets. " +
              "Leave empty to use a stock photo that matches the category above.",
          }),
          defineField({
            name: "mobileImage", title: "Banner photo (phone)", type: "image", options: { hotspot: true },
            description:
              "Optional — upload a tall portrait photo for phones (recommended: 1080×1920 pixels). " +
              "If you skip this, the desktop photo above is used on phones too (it may crop differently).",
          }),
        ],
        preview: {
          select: { title: "headline", subtitle: "category", media: "image" },
          prepare: ({ title, subtitle, media }) => ({
            title: String(title ?? "").replace(/\n/g, " "),
            subtitle: subtitle ? `Category: ${subtitle}` : "No category set",
            media,
          }),
        },
      })],
    }),
    cta("primaryCta", "Main button (red)", 'The red button on the hero banner. Default: "Shop now" → /shop'),
    cta("secondaryCta", "Second button (outlined)", 'The outlined button next to the red one. Default: "Categories" → /#categories'),

    /* ─────────────── CATEGORY PHOTOS TAB ─────────────── */
    defineField({
      name: "categoryImages", title: "Category circle photos", type: "array", group: "categories",
      description:
        "Replace the stock photos shown in the round category circles on the homepage. " +
        "Pick a category from the dropdown, then upload your own photo. " +
        "Any category not listed here keeps its default stock photo. " +
        "Best size: square or 4:5 portrait (e.g. 600×750 pixels).",
      of: [defineArrayMember({
        type: "object", name: "categoryImage", title: "Category photo",
        fields: [
          defineField({
            name: "slug", title: "Category", type: "string",
            validation: (r) => r.required(),
            description: "Pick the category you want to change the photo for.",
            options: {
              list: [
                { title: "T-Shirts", value: "men-t-shirts" },
                { title: "Shirts", value: "men-shirts" },
                { title: "Jeans (Men)", value: "men-jeans" },
                { title: "Pants & Trousers", value: "men-pants-trousers" },
                { title: "Kurtas (Men)", value: "men-ethnic-wear" },
                { title: "Shorts", value: "men-shorts-boxers" },
                { title: "Dresses", value: "women-dresses" },
                { title: "Tops & T-Shirts", value: "women-tops-tees" },
                { title: "Kurtis & Kurtas", value: "women-kurtis-kurtas" },
                { title: "Sarees", value: "women-sarees" },
                { title: "Jeans (Women)", value: "women-jeans" },
                { title: "Ethnic Wear", value: "women-ethnic-wear" },
                { title: "Pants & Leggings", value: "women-pants-leggings" },
                { title: "Footwear", value: "footwear" },
              ],
            },
          }),
          defineField({
            name: "image", title: "Photo", type: "image", options: { hotspot: true },
            validation: (r) => r.required(),
            description: "Upload a photo for this category circle. Square or portrait works best (600×750px recommended).",
          }),
        ],
        preview: {
          select: { title: "slug", media: "image" },
          prepare: ({ title, media }) => ({ title: title ?? "Category", media }),
        },
      })],
    }),

    /* ─────────────── COLLECTION CARDS TAB ─────────────── */
    defineField({
      name: "promoEyebrow", title: "Collection cards — small label", type: "string", group: "promos",
      description: 'The small text above the collection cards heading. Default: "Curated".',
    }),
    defineField({
      name: "promoTitle", title: "Collection cards — heading", type: "string", group: "promos",
      description: 'The big heading above the two collection cards. Default: "Fashion edits".',
    }),
    defineField({
      name: "promoCards", title: "Collection cards (the two big banners)", type: "array", group: "promos",
      description:
        "These are the two big photo cards in the middle of the homepage — each links to a collection page. " +
        "Change the title, description text, link (URL) and photo for each card. " +
        "Best photo size: landscape 1800×1100 pixels.",
      of: [defineArrayMember({
        type: "object", name: "promoCard", title: "Collection card",
        fields: [
          defineField({ name: "title", title: "Card title", type: "string", validation: (r) => r.required(), description: 'The bold title on the card, e.g. "The Wedding Edit".' }),
          defineField({ name: "text", title: "Card description", type: "text", rows: 2, description: 'Short description below the title, e.g. "Silk sarees, statement jewellery and festive wear...".' }),
          defineField({ name: "href", title: "Link (URL)", type: "string", validation: (r) => r.required(), description: "Where the card goes when clicked. Example: /collections/wedding-edit" }),
          defineField({ name: "photo", title: "Stock photo keyword", type: "string", description: 'Fallback stock photo keyword (e.g. "saree", "jacket"). Only used if you don\'t upload your own photo below.' }),
          defineField({ name: "image", title: "Card photo", type: "image", options: { hotspot: true }, description: "Upload your own photo for this card (recommended: 1800×1100 pixels). Overrides the stock photo." }),
        ],
        preview: { select: { title: "title", subtitle: "href", media: "image" } },
      })],
    }),

    /* ──────────── TODAY'S EDITS TILES TAB ──────────── */
    defineField({
      name: "editsEyebrow", title: "Quick tiles — small label", type: "string", group: "edits",
      description: 'The small text above the quick-link tiles. Default: "Curated".',
    }),
    defineField({
      name: "editsTitle", title: "Quick tiles — heading", type: "string", group: "edits",
      description: 'The heading above the coloured quick-link tiles. Default: "Today\'s Edits".',
    }),
    defineField({
      name: "editTiles", title: "Quick-link tiles", type: "array", group: "edits",
      description:
        "These are the 6 small coloured square tiles below the hero (New Drops, Under ₹999, Trending, etc.). " +
        "Each tile has a title and a link. Add up to 6 tiles. " +
        "The colours are fixed in code — you change only the title and where it links to.",
      of: [defineArrayMember({
        type: "object", name: "editTile", title: "Quick tile",
        fields: [
          defineField({ name: "title", title: "Tile label", type: "string", validation: (r) => r.required().max(20), description: 'The text on the tile, e.g. "New Drops", "Under ₹999". Keep it very short (max 20 characters).' }),
          defineField({ name: "href", title: "Link (URL)", type: "string", validation: (r) => r.required(), description: "Where the tile goes when clicked. Examples: /new, /shop?max=999&sort=price-asc, /shop?sort=rating" }),
        ],
        preview: { select: { title: "title", subtitle: "href" } },
      })],
    }),

    /* ───────────── WHY MANABRAND TAB ───────────── */
    defineField({
      name: "whyEyebrow", title: "Why section — small label", type: "string", group: "why",
      description: 'The small text above the Why section heading. Default: "Why ManaBrand".',
    }),
    defineField({
      name: "whyTitle", title: "Why section — heading", type: "string", group: "why",
      description: 'The big heading. Default: "Beyond the Product". The highlighted word is set separately below.',
    }),
    defineField({
      name: "whyTitleHighlight", title: "Why section — highlighted word in heading", type: "string", group: "why",
      description: 'Type one word from the heading above to make it red. Default: "Product".',
    }),
    defineField({
      name: "whyCards", title: "Why ManaBrand — feature cards", type: "array", group: "why",
      description:
        "The 3 cards that explain why shoppers should trust ManaBrand. " +
        "Each card has a small label, a two-line title, and a description. " +
        "The icons (shield, clock, truck) are fixed in code — you change only the text.",
      of: [defineArrayMember({
        type: "object", name: "whyCard", title: "Feature card",
        fields: [
          defineField({ name: "label", title: "Small label", type: "string", validation: (r) => r.required(), description: 'The small coloured text, e.g. "KYC-verified local makers".' }),
          defineField({ name: "titleLine1", title: "Title — line 1", type: "string", validation: (r) => r.required(), description: 'First line of the card title, e.g. "Verified".' }),
          defineField({ name: "titleLine2", title: "Title — line 2 (grey)", type: "string", validation: (r) => r.required(), description: 'Second line of the card title (shown in grey), e.g. "Sellers".' }),
          defineField({ name: "text", title: "Description", type: "text", rows: 3, description: "The paragraph below the title explaining the feature." }),
        ],
        preview: { select: { title: "titleLine1", subtitle: "label" } },
      })],
    }),

    /* ──────────── SELL ON MANABRAND TAB ──────────── */
    defineField({
      name: "sellEyebrow", title: "Sell section — small label", type: "string", group: "sell",
      description: 'The small text above the heading. Default: "For sellers · Ichapuram".',
    }),
    defineField({
      name: "sellTitle", title: "Sell section — heading", type: "string", group: "sell",
      description: 'The big heading. Default: "Sell on ManaBrand". The highlighted word is set below.',
    }),
    defineField({
      name: "sellTitleHighlight", title: "Sell section — highlighted word", type: "string", group: "sell",
      description: 'Type a word from the heading above to make it red. Default: "ManaBrand".',
    }),
    defineField({
      name: "sellDescription", title: "Sell section — description paragraph", type: "text", rows: 4, group: "sell",
      description: "The paragraph below the heading that explains why sellers should join. Change this to match your pitch.",
    }),

    /* ──────────────── SECTION TITLES TAB ──────────────── */
    defineField({
      name: "categoriesCardTitle", title: "Categories section — main heading", type: "string", group: "sections",
      description: 'The big heading above the category circles. Default: "Popular categories". Change it to whatever fits your brand.',
    }),
    defineField({
      name: "categoriesTitle", title: "Categories section — small label above heading", type: "string", group: "sections",
      description: 'The small text above the categories heading. Default: "Shop by category".',
    }),
    defineField({
      name: "trendingTitle", title: "Trending section heading", type: "string", group: "sections",
      description: 'Heading for the trending products row. Default: "Trending now". These products are auto-picked based on sales.',
    }),
    defineField({
      name: "newArrivalsTitle", title: "New arrivals section heading", type: "string", group: "sections",
      description: 'Heading for the newest products row. Default: "New arrivals". Shows the most recently added products.',
    }),
    defineField({
      name: "sellersTitle", title: "Sellers section heading", type: "string", group: "sections",
      description: 'Heading for the sellers section. Default: "Local sellers".',
    }),
    defineField({
      name: "sellersSubtitle", title: "Sellers section description", type: "string", group: "sections",
      description: 'Text below the sellers heading. Default: "Shops from right here in Ichapuram — verified, and rated by your neighbours."',
    }),
  ],
  preview: { prepare: () => ({ title: "Home page" }) },
});
