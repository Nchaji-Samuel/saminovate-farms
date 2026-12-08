
import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const orderItemSchema = new Schema(
  {
    productId: { type: Number, required: true },
    name: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 10 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const trackingEventSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["status", "location"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    updatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    updatedBy: {
      type: String,
      trim: true,
      maxlength: 100,
    },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    customerPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },

    deliveryAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },

    deliveryRegion: {
      type: String,
      required: true,
      trim: true,
    },

    deliveryDistrict: {
      type: String,
      trim: true,
      maxlength: 120,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) => items.length > 0,
        message: "An order must contain at least one item.",
      },
    },

    itemsTotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },

    currency: {
      type: String,
      enum: ["GHS"],
      default: "GHS",
      required: true,
    },

    paymentProvider: {
      type: String,
      enum: ["paystack"],
      default: "paystack",
      required: true,
    },

    paymentReference: {
      type: String,
      required: true,
      unique: true,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      required: true,
    },

    inventoryDeducted: {
      type: Boolean,
      default: false,
      required: true,
    },

    inventoryReviewRequired: {
      type: Boolean,
      default: false,
      required: true,
    },

    orderStatus: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
      required: true,
    },

    trackingLocation: {
      type: String,
      trim: true,
      maxlength: 120,
    },

    estimatedDeliveryAt: {
      type: Date,
    },

    trackingHistory: {
      type: [trackingEventSchema],
      default: [],
    },

    authorizationUrl: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export type OrderDoc = InferSchemaType<typeof orderSchema>;

export const Order: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc> | undefined) ??
  mongoose.model<OrderDoc>("Order", orderSchema);
