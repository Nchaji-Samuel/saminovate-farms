
import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

// Define the allowed order-status history entry.
const statusHistoryEntrySchema = new Schema(
  {
    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "delivered",
        "cancelled",
        "failed",
      ],
      required: true,
    },

    changedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    changedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },

    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  { _id: false }
);

// Define the main Data Bundle order database schema.
const dataBundleOrderSchema = new Schema(
  {
    // Optional account link for guest checkout compatibility.
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },

    // Retain customerName for older orders and admin compatibility.
    customerName: {
      type: String,
      required: false,
      default: "",
      trim: true,
      maxlength: 100,
    },

    // Paystack-compatible email address.
    // New guest checkouts use a generated technical address.
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    // Original plan reference for administrator convenience.
    planId: {
      type: Schema.Types.ObjectId,
      ref: "DataPlan",
    },

    // Network selected when the customer placed the order.
    network: {
      type: String,
      required: true,
      trim: true,
    },

    // Snapshot of the purchased product category.
    productType: {
      type: String,
      enum: ["standard", "ishare", "bigtime"],
      default: "standard",
      required: true,
    },

    // Customer-facing bundle size at purchase time.
    sizeLabel: {
      type: String,
      required: true,
      trim: true,
    },

    // Exact numeric bundle size in MB.
    sizeMB: {
      type: Number,
      required: true,
      min: 1,
    },

    // Selling price charged for one bundle.
    unitPrice: {
      type: Number,
      required: true,
      min: 0.01,
    },

    // Mobile number supplied by the person paying.
    // Optional for compatibility with older orders.
    payerNumber: {
      type: String,
      required: false,
      trim: true,
      maxlength: 20,
    },

    // Mobile number that should receive the data bundle.
    beneficiaryNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    // Total amount charged for the order.
    total: {
      type: Number,
      required: true,
      min: 0.01,
    },

    // Restrict currency to Ghana cedis.
    currency: {
      type: String,
      enum: ["GHS"],
      default: "GHS",
      required: true,
    },

    // Payment provider used for the order.
    paymentProvider: {
      type: String,
      enum: ["paystack"],
      default: "paystack",
      required: true,
    },

    // Unique Paystack payment reference.
    paymentReference: {
      type: String,
      required: true,
      unique: true,
    },

    // Track payment independently of fulfilment.
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      required: true,
    },

    // Track actual fulfilment progress independently.
    orderStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "delivered",
        "cancelled",
        "failed",
      ],
      default: "pending",
      required: true,
    },

    // Flag paid orders requiring administrator attention.
    inventoryReviewRequired: {
      type: Boolean,
      default: false,
      required: true,
    },

    // Record order-status changes.
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },

    // Paystack checkout URL when available.
    authorizationUrl: {
      type: String,
    },

    // Date payment was successfully confirmed.
    paidAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Infer the TypeScript document type from the schema.
export type DataBundleOrderDoc = InferSchemaType<
  typeof dataBundleOrderSchema
>;

// Reuse the existing model during Next.js development reloads.
export const DataBundleOrder: Model<DataBundleOrderDoc> =
  (mongoose.models.DataBundleOrder as
    | Model<DataBundleOrderDoc>
    | undefined) ??
  mongoose.model<DataBundleOrderDoc>(
    "DataBundleOrder",
    dataBundleOrderSchema
  );
