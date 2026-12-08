
import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const homepageImageSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
    },

    imageUrl: {
      type: String,
      default: "",
    },

    publicId: {
      type: String,
      default: "",
    },

    alt: {
      type: String,
      default: "",
      maxlength: 200,
    },
  },
  {
    _id: false,
  }
);

const homepageSettingsSchema = new Schema(
  {
    _id: {
      type: String,
      default: "homepage",
    },

    promoTiles: {
      type: [homepageImageSchema],
      default: [],
    },

    heroSlides: {
      type: [homepageImageSchema],
      default: [],
    },

    categoryImages: {
      type: [homepageImageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type HomepageSettingsDoc =
  InferSchemaType<typeof homepageSettingsSchema>;

export const HomepageSettings: Model<HomepageSettingsDoc> =
  (mongoose.models.HomepageSettings as
    | Model<HomepageSettingsDoc>
    | undefined) ??
  mongoose.model<HomepageSettingsDoc>(
    "HomepageSettings",
    homepageSettingsSchema
  );
