import InfoPage from "@/components/InfoPage";

export default function ReturnsPage() {
  return (
    <InfoPage
      title="Returns & refunds"
      intro="Our policy if something is not right."
      draft
    >
      <h2>When you can return an item</h2>
      <ul>
        <li>The item arrived damaged or faulty.</li>
        <li>You received the wrong item.</li>
        <li>The item is different from its description.</li>
      </ul>
      <p>Please contact us within [number] days of delivery.</p>

      <h2>Items we cannot take back</h2>
      <p>
        For hygiene and freshness reasons, perishable goods, live animals and
        opened personal-care items cannot be returned unless they arrived
        damaged, spoiled or incorrect. Please report this on the day of delivery
        with a photo.
      </p>

      <h2>How to return</h2>
      <ul>
        <li>
          Contact us on the <a href="/contact">Contact page</a> with your order
          number and a short description.
        </li>
        <li>We will tell you how to send the item back or arrange collection.</li>
      </ul>

      <h2>Refunds</h2>
      <p>
        Approved refunds are paid back to the original payment method within
        [number] working days.
      </p>
    </InfoPage>
  );
}