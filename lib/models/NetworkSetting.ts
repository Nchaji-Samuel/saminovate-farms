import mongoose, {
  Schema,
  type InferSchemaType,
  type Model,
} from "mongoose";

const networkSettingSchema = new Schema(
  {
    // _id is the network key itself: "mtn" | "telecel" | "airteltigo".
    _id: {
      type: String,
    },

    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    enabled: {
      type: Boolean,
      default: true,
    },

    logoUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type NetworkSettingDoc = InferSchemaType<typeof networkSettingSchema>;

export const NetworkSetting: Model<NetworkSettingDoc> =
  (mongoose.models.NetworkSetting as
    | Model<NetworkSettingDoc>
    | undefined) ??
  mongoose.model<NetworkSettingDoc>(
    "NetworkSetting",
    networkSettingSchema
  );