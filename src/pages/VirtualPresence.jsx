import ThinkAboutIt from './ThinkAboutIt';

/**
 * "Virtual Presence" tab page — a duplicate of the "We'll think about it"
 * decision-journey page, renamed for the Virtual Presence hero tab.
 */
export default function VirtualPresence() {
  return (
    <ThinkAboutIt
      pageTitle={`You can't be at two open houses at once`}
      heroTitle1={`You can't be at two open houses —`}
      heroTitle2={`now you don't have to be.`}
      heroSubtitle={`Walk every open house at once — live, from anywhere.`}
    />
  );
}