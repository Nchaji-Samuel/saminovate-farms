
import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const GHANA_REGIONS = [
  "Northern",
  "Savannah",
  "North East",
  "Upper East",
  "Upper West",
  "Bono",
  "Bono East",
  "Ahafo",
  "Ashanti",
  "Oti",
  "Eastern",
  "Volta",
  "Western North",
  "Central",
  "Western",
  "Greater Accra",
] as const;

const productImageSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    alt: {
      type: String,
      trim: true,
      maxlength: 200,
    },

    source: {
      type: String,
      enum: ["cloudinary", "external", "local"],
      required: true,
    },

    publicId: {
      type: String,
      trim: true,
    },

    position: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true }
);

const specificationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    value: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  { _id: false }
);

// Delivery districts supported by each product.
const deliveryDistrictSchema = new Schema(
  {
    region: {
      type: String,
      required: true,
      enum: GHANA_REGIONS,
    },

    districts: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    id: {
      type: Number,
      required: true,
      unique: true,
      min: 1,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },

    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    emoji: {
      type: String,
      default: "\u{1F6D2}",
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    oldPrice: {
      type: Number,
      min: 0,
    },

    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },

    reviews: {
      type: Number,
      min: 0,
      default: 0,
    },

    stock: {
      type: Number,
      min: 0,
      default: 10,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "archived"],
      default: "active",
      index: true,
    },
        featured: {
      type: Boolean,
      default: false,
      index: true,
    },

    trending: {
      type: Boolean,
      default: false,
      index: true,
    },

    topSelling: {
      type: Boolean,
      default: false,
      index: true,
    },

    deliveryRegions: {
      type: [String],
      enum: GHANA_REGIONS,
      default: () => [...GHANA_REGIONS],
    },

    deliveryDistricts: {
      type: [deliveryDistrictSchema],
      default: [],
    },

    images: {
      type: [productImageSchema],
      default: [],
    },

    specifications: {
      type: [specificationSchema],
      default: [],
    },

    collections: {
      type: [String],
      default: [],
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

productSchema.index({ status: 1, category: 1 });
productSchema.index({ status: 1, collections: 1 });

export type ProductDoc = InferSchemaType<typeof productSchema>;

export const Product: Model<ProductDoc> =
  (mongoose.models.Product as Model<ProductDoc> | undefined) ??
  mongoose.model<ProductDoc>("Product", productSchema);
