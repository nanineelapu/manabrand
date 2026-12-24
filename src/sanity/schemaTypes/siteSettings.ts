import { CogIcon } from "@sanity/icons/Cog";
import { defineField, defineType } from "sanity";

export const siteSettings = defineType({
  name: "siteSettings", title: "Site settings", type: "document", icon: CogIcon,
  groups: [
    { name: "seo", title: "Titles & SEO", default: true },
    { name: "announce", title: "Announcement bar" },
    { name: "footer", title: "Footer & contact" },
  ],
  fields: [
    /* ──────────────── TITLES & SEO ──────────────── */
    defineField({
      name: "siteName", title: "Site name", type: "string", group: "seo", initialValue: "ManaBrand",
      description: "Your brand name — shown in the browser tab, Google results, and shared links.",
    }),
    defineField({
      name: "defaultTitle", title: "Home page title (browser tab)", type: "string", group: "seo",
      description: 'What appears in the browser tab on the home page and in Google search results. Example: "ManaBrand — Fashion from local makers".',
    }),
    defineField({
      name: "titleTemplate", title: "Other pages title format", type: "string", group: "seo", initialValue: "%s · ManaBrand",
      description: 'How other page titles look in the browser tab. %s is replaced by each page\'s own title. Example: "%s · ManaBrand" → "Men\'s Shirts · ManaBrand".',
    }),
    defineField({
      name: "description", title: "Site description for Google & WhatsApp", type: "text", rows: 3, group: "seo",
      validation: (r) => r.max(200).warning("Google shows about 160 characters — keep it short and clear"),
      description: "This text appears below your site name in Google search results and when someone shares your link on WhatsApp or social media.",
    }),
    defineField({
      name: "ogImage", title: "Social sharing image", type: "image", group: "seo",
      description: "The image people see when your link is shared on WhatsApp, Facebook, Instagram or X. Recommended size: 1200×630 pixels. Use your logo or a lifestyle photo.",
    }),

    /* ──────────────── ANNOUNCEMENT BAR ──────────────── */
    defineField({
      name: "announcementEnabled", title: "Show the announcement bar", type: "boolean", group: "announce", initialValue: true,
      description: "Turn this ON to show the black bar at the very top of every page with your messages below.",
    }),
    defineField({
      name: "announcements", title: "Announcement messages", type: "array", group: "announce",
      description: 'Short messages shown in the black bar at the top of the site. Keep each under 90 characters. Example: "Free delivery on orders above ₹999" or "Use WELCOME10 for 10% off".',
      of: [{
        type: "object", name: "announcement",
        fields: [
          defineField({
            name: "text", title: "Message text", type: "string",
            validation: (r) => r.required().max(90),
            description: "The announcement text (max 90 characters).",
          }),
          defineField({
            name: "highlight", title: "Highlighted word(s)", type: "string",
            description: 'Optional — type a word or code from the message above to show it in gold and bold. Example: type "WELCOME10" to highlight the coupon code.',
          }),
          defineField({
            name: "hideOnMobile", title: "Hide on phones", type: "boolean", initialValue: false,
            description: "Turn ON to hide this message on small screens (useful for long messages that don't fit on phones).",
          }),
        ],
        preview: { select: { title: "text" } },
      }],
    }),

    /* ──────────────── FOOTER & CONTACT ──────────────── */
    defineField({
      name: "footerAbout", title: "About text in footer", type: "text", rows: 3, group: "footer",
      description: "A short description of ManaBrand shown at the bottom of every page, next to the logo. 1–2 sentences about what you do.",
    }),
    defineField({
      name: "newsletterTitle", title: "Newsletter signup heading", type: "string", group: "footer",
      description: 'The heading above the email signup box in the footer. Example: "Get 10% off your first order".',
    }),
    defineField({
      name: "copyright", title: "Copyright line", type: "string", group: "footer", initialValue: "© 2026 ManaBrand Pvt. Ltd. All rights reserved.",
      description: "The small copyright text at the very bottom of the page.",
    }),
    defineField({
      name: "madeIn", title: "Small tagline", type: "string", group: "footer", initialValue: "Made in Ichapuram",
      description: 'A small label shown at the bottom. Example: "Made in Ichapuram".',
    }),
    defineField({
      name: "supportPhone", title: "Support phone number", type: "string", group: "footer",
      description: "Your customer support phone number — shown in the footer and contact page. Example: +91 831 765 8309.",
    }),
    defineField({
      name: "supportEmail", title: "Support email", type: "string", group: "footer",
      validation: (r) => r.email(),
      description: "Your support email address — shown in the footer and contact page.",
    }),
    defineField({
      name: "instagram", title: "Instagram page link", type: "url", group: "footer",
      description: "Your Instagram profile URL. Shown in the footer and the Instagram section on the homepage.",
    }),
    defineField({
      name: "youtube", title: "YouTube channel link", type: "url", group: "footer",
      description: "Your YouTube channel URL. Shown in the footer.",
    }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});
