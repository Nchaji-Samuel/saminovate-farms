
import Link from "next/link";
import InfoPage from "@/components/InfoPage";
import {
  FREE_DELIVERY_MIN,
  REGIONS,
} from "@/lib/delivery";

export default function DeliveryPage() {
  return (
    <InfoPage
      title="Delivery Information"
      intro="Everything you need to know about delivery of your Saminovate Farms orders."
    >
      <h2>Where We Deliver</h2>

      <p>
        We currently list delivery coverage across all 16 regions
        of Ghana. Available delivery options and fees are displayed
        during checkout.
      </p>

      <h2>Delivery Fees and Estimated Times</h2>

      <p>
        Delivery fees and estimated delivery times depend on your
        selected region. The following are the current configured
        rates:
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="px-3 py-3 font-semibold text-gray-900">
                Region
              </th>
              <th className="px-3 py-3 font-semibold text-gray-900">
                Delivery fee
              </th>
              <th className="px-3 py-3 font-semibold text-gray-900">
                Estimated time
              </th>
            </tr>
          </thead>

          <tbody>
            {REGIONS.map((region) => (
              <tr
                key={region.name}
                className="border-b border-gray-100"
              >
                <td className="px-3 py-3">{region.name}</td>
                <td className="px-3 py-3">
                  GH₵{region.fee.toFixed(2)}
                </td>
                <td className="px-3 py-3">{region.days}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Free Delivery</h2>

      <p>
        Orders with a total value of GH₵
        {FREE_DELIVERY_MIN.toFixed(2)} or more qualify for free
        delivery under the current checkout settings.
      </p>

      <p>
        Your final delivery charge, if applicable, will be shown
        in your order summary before you make payment.
      </p>

      <h2>Fresh Produce and Live Animals</h2>

      <p>
        Some farm products, including fresh produce and live
        animals, may require special delivery arrangements.
        Please ensure that someone is available to receive your
        order at the agreed delivery time.
      </p>

      <p>
        Where special arrangements are necessary, our team will
        communicate the details before dispatch.
      </p>

      <h2>Delivery Address and Contact Details</h2>

      <p>
        Please provide an accurate phone number and complete
        delivery address during checkout. Include your town,
        area, nearby landmarks and any useful directions to help
        us locate you.
      </p>

      <h2>Delivery Problems</h2>

      <p>
        If your order is delayed, damaged or incomplete, please
        contact us so we can review the issue and assist you.
      </p>

      <p>
        Visit our{" "}
        <Link href="/contact">Contact page</Link>{" "}
        to get in touch with us.
      </p>
    </InfoPage>
  );
}
