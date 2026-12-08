
// Import the reusable Data Bundle purchase component.
import DataBundlePurchase from "@/components/DataBundlePurchase";

// Render the AirtelTigo iShare purchase page.
export default function AirtelTigoISharePage() {
  return (
    // Load only AirtelTigo iShare plans from the database.
    <DataBundlePurchase
      network="airteltigo"
      productType="ishare"
    />
  );
}
