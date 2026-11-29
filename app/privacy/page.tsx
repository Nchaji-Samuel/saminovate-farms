import InfoPage from "@/components/InfoPage";
import { SITE } from "@/lib/site";

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" intro={`How ${SITE.name} handles your information.`} draft>
      <h2>Information we collect</h2>
      <ul>
        <li>Account details: name, email address and phone number.</li>
        <li>Delivery details: address and delivery directions.</li>
        <li>Order details: items you buy and order status.</li>
      </ul>

      <h2>How we use it</h2>
      <p>
        To create your account, process and deliver orders, give support, and
        keep the site secure. We do not sell your personal information.
      </p>

      <h2>Cookies and browser storage</h2>
      <p>
        We use cookies and your browser&apos;s storage to keep you signed in, remember
        your cart and recently viewed items, and remember your cookie choice.
      </p>

      <h2>Payments</h2>
      <p>
        When online payment is available, payments are handled by our payment
        provider. We never see or store your full card details.
      </p>

      <h2>Keeping your data safe</h2>
      <p>
        Passwords are stored in hashed form, and we limit access to personal
        data. No system is perfectly secure, so please use a strong, unique password.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see, correct or delete your personal information by
        contacting us at <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </InfoPage>
  );
}