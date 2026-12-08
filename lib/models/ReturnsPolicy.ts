import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const returnsPolicySchema = new Schema(
  {
    _id: {
      type: String,
      default: "returns-policy",
    },
    title: {
      type: String,
      default: "Returns & refunds",
      trim: true,
      maxlength: 120,
    },
    intro: {
      type: String,
      default: "Our policy if something is not right.",
      trim: true,
      maxlength: 500,
    },
    returnSectionHeading: {
      type: String,
      default: "When you can return an item",
      trim: true,
      maxlength: 150,
    },
    returnReasons: {
      type: [String],
      default: [
        "The item arrived damaged or faulty.",
        "You received the wrong item.",
        "The item is different from its description.",
      ],
    },
    returnWindowDays: {
      type: String,
      default: "",
      trim: true,
      maxlength: 10,
    },
    excludedSectionHeading: {
      type: String,
      default: "Items we cannot take back",
      trim: true,
      maxlength: 150,
    },
    excludedItemsText: {
      type: String,
      default:
        "For hygiene and freshness reasons, perishable goods, live animals and opened personal-care items cannot be returned unless they arrived damaged, spoiled or incorrect.",
      trim: true,
      maxlength: 3000,
    },
    excludedReportText: {
      type: String,
      default: "Please report this on the day of delivery with a photo.",
      trim: true,
      maxlength: 1000,
    },
    howToReturnHeading: {
      type: String,
      default: "How to return",
      trim: true,
      maxlength: 150,
    },
    contactInstruction: {
      type: String,
      default: "Contact us with your order number and a short description.",
      trim: true,
      maxlength: 1000,
    },
    returnInstruction: {
      type: String,
      default: "We will tell you how to send the item back or arrange collection.",
      trim: true,
      maxlength: 1000,
    },
    refundsHeading: {
      type: String,
      default: "Refunds",
      trim: true,
      maxlength: 150,
    },
    refundProcessingDays: {
      type: String,
      default: "",
      trim: true,
      maxlength: 10,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type ReturnsPolicyDoc = InferSchemaType<typeof returnsPolicySchema>;

export const ReturnsPolicy: Model<ReturnsPolicyDoc> =
  (mongoose.models.ReturnsPolicy as
    | Model<ReturnsPolicyDoc>
    | undefined) ??
  mongoose.model<ReturnsPolicyDoc>("ReturnsPolicy", returnsPolicySchema);
