
import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

// Define the database structure for an individual mobile data bundle.
const dataPlanSchema = new Schema(
  {
    // Identify the mobile network that supplies this bundle.
    network: {
      type: String,
      enum: ["mtn", "telecel", "airteltigo"],
      required: true,
      index: true,
    },

    // Distinguish separate services offered by the same network.
    productType: {
      type: String,
      enum: ["standard", "ishare", "bigtime"],
      default: "standard",
      required: true,
      index: true,
    },

    // Customer-facing bundle size, such as 1GB or 5GB.
    sizeLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    // Numeric bundle size in MB for accurate sorting.
    sizeMB: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Bundle size must be a whole number.",
      },
    },

    // Selling price in Ghana cedis.
    price: {
      type: Number,
      required: true,
      min: 0.01,
      validate: {
        validator: Number.isFinite,
        message: "Plan price must be a valid number.",
      },
    },

    // Control whether customers can purchase this bundle.
    available: {
      type: Boolean,
      default: true,
    },

    // Optional numerical stock tracking.
    // Null means stock is not numerically tracked.
    stock: {
      type: Number,
      min: 0,
      default: null,
      validate: {
        validator: (value: number | null | undefined) =>
          value === null ||
          value === undefined ||
          Number.isSafeInteger(value),
        message: "Stock must be a non-negative whole number.",
      },
    },

    // Control whether this plan appears on the storefront.
    enabled: {
      type: Boolean,
      default: true,
    },

    // Administrator who originally created this plan.
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    // Administrator who last updated this plan.
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Optimize queries by network and visibility.
dataPlanSchema.index({ network: 1, enabled: 1 });

// Optimize queries by network, service and visibility.
dataPlanSchema.index({
  network: 1,
  productType: 1,
  enabled: 1,
});

// Infer the TypeScript document type from the schema.
export type DataPlanDoc = InferSchemaType<typeof dataPlanSchema>;

// Reuse the existing model during Next.js development reloads.
export const DataPlan: Model<DataPlanDoc> =
  (mongoose.models.DataPlan as
    | Model<DataPlanDoc>
    | undefined) ??
  mongoose.model<DataPlanDoc>("DataPlan", dataPlanSchema);
