import ThinkAboutIt from './ThinkAboutIt';

/**
 * "Buyer Alignment" tab page — a duplicate of the "We'll think about it"
 * decision-journey page, renamed for the Buyer Alignment hero tab.
 */
export default function BuyerAlignment() {
  return (
    <ThinkAboutIt
      pageTitle={`Your buyers can't agree on what they saw`}
      heroTitle1={`Your buyers can't agree —`}
      heroTitle2={`on what they saw.`}
      heroSubtitle={`Turn scattered opinions into one shared decision.`}
    />
  );
}