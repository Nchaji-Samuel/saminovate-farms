import InfoPage from "@/components/InfoPage";
import { SITE } from "@/lib/site";

export default function TermsPage() {
  return (
    <InfoPage title="Terms of service" intro={`The rules for using ${SITE.name}.`} draft>
      <h2>Using the site</h2>
      <p>
        You may browse the site freely. You must give accurate information when
        you create an account or place an order, and keep your password private.
      </p>

      <h2>Products and prices</h2>
      <p>
        Prices are in Ghana cedis (GH₵). We try to keep descriptions, prices and
        stock accurate. If we find an error, we may correct it or cancel the
        affected order and refund any payment.
      </p>

      <h2>Orders and payment</h2>
      <p>
        An order is confirmed only after payment is verified and we accept it.
        Delivery is covered on the <a href="/delivery">Delivery information</a>{" "}
        page.
      </p>

      <h2>Returns</h2>
      <p>
        See the <a href="/returns">Returns &amp; refunds</a> page.
      </p>

      <h2>Our responsibility</h2>
      <p>
        We are not responsible for losses we could not reasonably foresee, or
        for delays caused by events outside our control. This does not remove
        any rights you have under Ghanaian law.
      </p>

      <h2>Changes and governing law</h2>
      <p>
        We may update these terms from time to time. These terms are governed by
        the laws of Ghana. [Have a lawyer confirm this section.]
      </p>

      <h2>Contact</h2>
      <p>
        Questions? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </InfoPage>
  );
}