
// Import the reusable Data Bundle purchase component.
import DataBundlePurchase from "@/components/DataBundlePurchase";

// Render the Telecel standard data bundle purchase page.
export default function TelecelDataBundlesPage() {
  return (
    // Reuse the existing guest checkout and Paystack payment flow.
    <DataBundlePurchase
      network="telecel"
      productType="standard"
    />
  );
}
