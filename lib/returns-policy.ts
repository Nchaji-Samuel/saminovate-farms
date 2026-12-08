import { unstable_cache } from "next/cache";

import { connectDB } from "@/lib/db";
import { ReturnsPolicy } from "@/lib/models/ReturnsPolicy";

export type ReturnsPolicyData = {
  title: string;
  intro: string;
  returnSectionHeading: string;
  returnReasons: string[];
  returnWindowDays: string;
  excludedSectionHeading: string;
  excludedItemsText: string;
  excludedReportText: string;
  howToReturnHeading: string;
  contactInstruction: string;
  returnInstruction: string;
  refundsHeading: string;
  refundProcessingDays: string;
};

export const DEFAULT_RETURNS_POLICY: ReturnsPolicyData = {
  title: "Returns & refunds",
  intro: "Our policy if something is not right.",
  returnSectionHeading: "When you can return an item",
  returnReasons: [
    "The item arrived damaged or faulty.",
    "You received the wrong item.",
    "The item is different from its description.",
  ],
  returnWindowDays: "",
  excludedSectionHeading: "Items we cannot take back",
  excludedItemsText:
    "For hygiene and freshness reasons, perishable goods, live animals and opened personal-care items cannot be returned unless they arrived damaged, spoiled or incorrect.",
  excludedReportText: "Please report this on the day of delivery with a photo.",
  howToReturnHeading: "How to return",
  contactInstruction:
    "Contact us with your order number and a short description.",
  returnInstruction:
    "We will tell you how to send the item back or arrange collection.",
  refundsHeading: "Refunds",
  refundProcessingDays: "",
};

async function fetchReturnsPolicy(): Promise<ReturnsPolicyData> {
  try {
    await connectDB();

    const policy = await ReturnsPolicy.findById("returns-policy").lean();

    if (!policy) return DEFAULT_RETURNS_POLICY;

    return {
      title: policy.title || DEFAULT_RETURNS_POLICY.title,
      intro: policy.intro || DEFAULT_RETURNS_POLICY.intro,
      returnSectionHeading:
        policy.returnSectionHeading ||
        DEFAULT_RETURNS_POLICY.returnSectionHeading,
      returnReasons:
        Array.isArray(policy.returnReasons) && policy.returnReasons.length > 0
          ? policy.returnReasons
          : DEFAULT_RETURNS_POLICY.returnReasons,
      returnWindowDays: policy.returnWindowDays || "",
      excludedSectionHeading:
        policy.excludedSectionHeading ||
        DEFAULT_RETURNS_POLICY.excludedSectionHeading,
      excludedItemsText:
        policy.excludedItemsText ||
        DEFAULT_RETURNS_POLICY.excludedItemsText,
      excludedReportText:
        policy.excludedReportText ||
        DEFAULT_RETURNS_POLICY.excludedReportText,
      howToReturnHeading:
        policy.howToReturnHeading ||
        DEFAULT_RETURNS_POLICY.howToReturnHeading,
      contactInstruction:
        policy.contactInstruction ||
        DEFAULT_RETURNS_POLICY.contactInstruction,
      returnInstruction:
        policy.returnInstruction ||
        DEFAULT_RETURNS_POLICY.returnInstruction,
      refundsHeading:
        policy.refundsHeading || DEFAULT_RETURNS_POLICY.refundsHeading,
      refundProcessingDays: policy.refundProcessingDays || "",
    };
  } catch (error) {
    console.error("Returns policy load error:", error);
    return DEFAULT_RETURNS_POLICY;
  }
}

export const getReturnsPolicy = unstable_cache(
  fetchReturnsPolicy,
  ["returns-policy"],
  { revalidate: 60, tags: ["returns-policy"] }
);
