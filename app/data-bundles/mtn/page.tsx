
// Import the reusable Data Bundle purchase component.
import DataBundlePurchase from "@/components/DataBundlePurchase";

// Render the MTN standard data bundle purchase page.
export default function MTNDataBundlesPage() {
  return (
    // Reuse the existing guest checkout and Paystack payment flow.
    <DataBundlePurchase
      network="mtn"
      productType="standard"
    />
  );
}
