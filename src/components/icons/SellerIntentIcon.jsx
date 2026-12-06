/**
 * Seller Intent Signal — pairs with the Users icon used for Buyer Intent Signal.
 * House (listing/seller) with broadcast arcs (intent signal).
 */
export default function SellerIntentIcon({ className, style, ...props }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
      {...props}
    >
      <path d="M4 11.5 12 5l8 6.5" />
      <path d="M6 10.5V18a1 1 0 0 0 1 1h3.5v-4.5H13v4.5H17a1 1 0 0 0 1-1v-7.5" />
      <circle cx="12" cy="8.25" r="0.9" fill="currentColor" stroke="none" />
      <path d="M16.25 7.25a2.25 2.25 0 0 1 0 3.2" />
      <path d="M17.75 5.75a4.25 4.25 0 0 1 0 6" />
    </svg>
  );
}
