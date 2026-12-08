import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const footerLinkSchema = new Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    href: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
  },
  { _id: false }
);

const footerColumnSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    links: {
      type: [footerLinkSchema],
      default: [],
    },
  },
  { _id: false }
);

const footerSettingsSchema = new Schema(
  {
    _id: {
      type: String,
      default: "footer",
    },

    storeName: {
      type: String,
      default: "Saminovate Farms",
      trim: true,
      maxlength: 100,
    },

    storeDescription: {
      type: String,
      default:
        "Farm fresh produce and everyday essentials, delivered across Ghana.",
      trim: true,
      maxlength: 300,
    },

    phone: {
      type: String,
      default: "+233554779704",
      trim: true,
      maxlength: 30,
    },

    email: {
      type: String,
      default: "Samuelnchaji@gmail.com",
      trim: true,
      maxlength: 254,
    },

    columns: {
      type: [footerColumnSchema],
      default: () => [
        {
          title: "Customer care",
          links: [
            { label: "Help center", href: "/help" },
            { label: "Delivery information", href: "/delivery" },
            { label: "Returns & refunds", href: "/returns" },
            { label: "Contact us", href: "/contact" },
            { label: "FAQs", href: "/faqs" },
          ],
        },
        {
          title: "Saminovate Farms",
          links: [
            { label: "About us", href: "/about" },
            { label: "Privacy policy", href: "/privacy" },
            { label: "Terms of service", href: "/terms" },
          ],
        },
        {
          title: "Shop",
          links: [
            { label: "Farm & Groceries", href: "/category/farm-groceries" },
            { label: "Fashion", href: "/category/fashion" },
            { label: "Appliances", href: "/category/appliances" },
            { label: "Phones & Tablets", href: "/category/phones-tablets" },
          ],
        },
      ],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type FooterSettingsDoc = InferSchemaType<typeof footerSettingsSchema>;

export const FooterSettings: Model<FooterSettingsDoc> =
  (mongoose.models.FooterSettings as
    | Model<FooterSettingsDoc>
    | undefined) ??
  mongoose.model<FooterSettingsDoc>("FooterSettings", footerSettingsSchema);