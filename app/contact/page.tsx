import InfoPage from "@/components/InfoPage";
import { SITE } from "@/lib/site";

export default function ContactPage() {
  return (
    <InfoPage title="Contact us" intro="We are happy to help with orders and questions.">
      <h2>Call or message</h2>
      <p>
        Phone: <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>
      </p>
      <p>
        Email: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
      </p>

      <h2>Opening hours</h2>
      <p>{SITE.hours}</p>

      <h2>Visit us</h2>
      <p>{SITE.address}</p>
    </InfoPage>
  );
}