import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

// Storefront category information managed from the admin dashboard.
const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
    },

    tagline: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },

    emoji: {
      type: String,
      trim: true,
      default: "📦",
      maxlength: 20,
    },

    imageUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048,
    },

    imagePublicId: {
      type: String,
      trim: true,
      default: "",
      maxlength: 255,
    },

    color: {
      type: String,
      trim: true,
      default: "bg-slate-700",
      maxlength: 80,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },

    type: {
      type: String,
      enum: ["product", "service"],
      default: "product",
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    showOnHomepage: {
      type: Boolean,
      default: true,
    },

    sortOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Category URLs must remain unique.
categorySchema.index({ slug: 1 }, { unique: true });

// Reuse the existing model during Next.js development reloads.
export type CategoryDoc = InferSchemaType<typeof categorySchema>;

export const Category: Model<CategoryDoc> =
  (mongoose.models.Category as Model<CategoryDoc> | undefined) ??
  mongoose.model<CategoryDoc>("Category", categorySchema);
