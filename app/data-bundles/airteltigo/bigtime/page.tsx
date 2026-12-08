
// Import the reusable Data Bundle purchase component.
import DataBundlePurchase from "@/components/DataBundlePurchase";

// Render the AirtelTigo BigTime purchase page.
export default function AirtelTigoBigTimePage() {
  return (
    // Load only AirtelTigo BigTime plans from the database.
    <DataBundlePurchase
      network="airteltigo"
      productType="bigtime"
    />
  );
}
