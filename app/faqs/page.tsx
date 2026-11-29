import InfoPage from "@/components/InfoPage";

const faqs = [
  [
    "Do I need an account to browse or shop?",
    "No. You can browse products and fill your cart freely. You only sign in when you are ready to check out.",
  ],
  [
    "How do I place an order?",
    "Add items to your cart, open the cart, and continue to checkout. Online checkout is being finished, so the order button will be enabled soon.",
  ],
  [
    "How much is delivery?",
    "Delivery fees depend on your region and are shown before you pay. See the Delivery information page.",
  ],
  [
    "Can I return something?",
    "Yes, if an item arrived damaged, faulty or incorrect. See the Returns & refunds page for details.",
  ],
  [
    "How do I contact you?",
    "Use the details on the Contact page. We reply as quickly as we can.",
  ],
];

export default function FaqsPage() {
  return (
    <InfoPage title="Frequently asked questions">
      <div className="space-y-3">
        {faqs.map(([question, answer]) => (
          <details
            key={question}
            className="rounded-lg border border-gray-200 p-4 open:bg-gray-50"
          >
            <summary className="cursor-pointer font-semibold text-gray-900">
              {question}
            </summary>
            <p className="mt-2">{answer}</p>
          </details>
        ))}
      </div>
    </InfoPage>
  );
}