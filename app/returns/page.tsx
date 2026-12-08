import InfoPage from "@/components/InfoPage";
import { getReturnsPolicy } from "@/lib/returns-policy";

export default async function ReturnsPage() {
  const policy = await getReturnsPolicy();

  const draft =
    !policy.returnWindowDays.trim() ||
    !policy.refundProcessingDays.trim();

  return (
    <InfoPage title={policy.title} intro={policy.intro} draft={draft}>
      <h2>{policy.returnSectionHeading}</h2>

      <ul>
        {policy.returnReasons.map((reason, index) => (
          <li key={index}>{reason}</li>
        ))}
      </ul>

      <p>
        {policy.returnWindowDays
          ? `Please contact us within ${policy.returnWindowDays} days of delivery.`
          : "The return reporting period has not yet been set."}
      </p>

      <h2>{policy.excludedSectionHeading}</h2>
      <p>{policy.excludedItemsText}</p>

      {policy.excludedReportText && <p>{policy.excludedReportText}</p>}

      <h2>{policy.howToReturnHeading}</h2>

      <ul>
        <li>
          {policy.contactInstruction}{" "}
          <a href="/contact">Contact page</a>.
        </li>
        <li>{policy.returnInstruction}</li>
      </ul>

      <h2>{policy.refundsHeading}</h2>

      <p>
        {policy.refundProcessingDays
          ? `Approved refunds are paid back to the original payment method within ${policy.refundProcessingDays} working days.`
          : "The refund processing period has not yet been set."}
      </p>
    </InfoPage>
  );
}
