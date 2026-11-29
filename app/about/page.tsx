import InfoPage from "@/components/InfoPage";
import { SITE } from "@/lib/site";

export default function AboutPage() {
  return (
    <InfoPage title={`About ${SITE.name}`}>
      <p>
        {SITE.name} is a Ghanaian online shop bringing farm
        produce and everyday products together in one
        convenient place. Our goal is simple: make it easier
        for people to find the products they need, shop with
        confidence, and arrange delivery to their location.
      </p>

      <h2 className="mt-6 text-lg font-semibold">
        Our Story
      </h2>

      <p>
        Founded with a passion for agriculture, technology,
        and creating practical opportunities in Ghana,
        {` ${SITE.name}`} is inspired by the important role
        farming and local commerce play in everyday life.
      </p>

      <p>
        Based in Tatale in the Northern Region, our vision
        is to use technology to make shopping more accessible
        and convenient for customers while supporting the
        growth of local commerce.
      </p>

      <p>
        We are building an online shopping experience where
        customers can browse products, check availability,
        select their delivery location, and place orders
        with ease.
      </p>

      <h2 className="mt-6 text-lg font-semibold">
        What We Value
      </h2>

      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong>Convenience:</strong> Making everyday
          shopping simple and accessible.
        </li>
        <li>
          <strong>Trust:</strong> Providing clear product
          information and transparent order processes.
        </li>
        <li>
          <strong>Customer care:</strong> Helping customers
          find products and receive their orders.
        </li>
        <li>
          <strong>Local opportunity:</strong> Supporting
          agriculture and commerce in Ghana.
        </li>
        <li>
          <strong>Innovation:</strong> Using technology to
          improve the shopping experience.
        </li>
      </ul>

      <h2 className="mt-6 text-lg font-semibold">
        Our Vision
      </h2>

      <p>
        We aim to grow {SITE.name} into a trusted online
        shopping destination that connects customers with
        useful products and creates opportunities for local
        businesses and communities across Ghana.
      </p>

      <p>
        Thank you for being part of our journey.
      </p>
    </InfoPage>
  );
}