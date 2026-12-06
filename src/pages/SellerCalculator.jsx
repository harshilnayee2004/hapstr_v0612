import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { estimateMonthlyInsurance } from '@/lib/buyingCostCalc';
import {
  DEFAULT_SELLER_INPUTS,
} from '@/lib/sellerAffordabilityCalc';
import { CURRENT_MORTGAGE_RATE } from '@/data/sellerMarketMock';
import SellerCalcShell from '@/components/seller-calculator/SellerCalcShell';
import SellerCalcHero from '@/components/seller-calculator/SellerCalcHero';
import SellerCalcAddressStep from '@/components/seller-calculator/SellerCalcAddressStep';
import SellerCalcMarketStep from '@/components/seller-calculator/SellerCalcMarketStep';
import SellerCalcPaymentStep from '@/components/seller-calculator/SellerCalcPaymentStep';
import SellerCalcBuyersStep from '@/components/seller-calculator/SellerCalcBuyersStep';
import SellerCalcPriceStep from '@/components/seller-calculator/SellerCalcPriceStep';
import SellerCalcPitchStep from '@/components/seller-calculator/SellerCalcPitchStep';
import SellerCalcListingStep from '@/components/seller-calculator/SellerCalcListingStep';
import SellerCalcPublishAuthStep from '@/components/seller-calculator/SellerCalcPublishAuthStep';
import SellerCalcPublishedStep from '@/components/seller-calculator/SellerCalcPublishedStep';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

const EMPTY_SESSION = {
  address: '',
  market: null,
  comps: [],
  summary: null,
  radiusMiles: 1,
  months: 6,
};

export default function SellerCalculator() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [session, setSession] = useState(EMPTY_SESSION);
  const [inputs, setInputs] = useState({
    ...DEFAULT_SELLER_INPUTS,
    mortgageRate: CURRENT_MORTGAGE_RATE,
  });
  const [listingDraft, setListingDraft] = useState(null);
  const [published, setPublished] = useState(null);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Seller calculator · HapSTR';
    return () => { document.title = previousTitle; };
  }, []);

  const updateInputs = useCallback((patch) => {
    setInputs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleAddressContinue = (payload) => {
    setSession({
      address: payload.address,
      market: payload.market,
      comps: payload.comps,
      summary: payload.summary,
      radiusMiles: payload.radiusMiles,
      months: payload.months,
    });
    const asking = payload.summary.avgSold;
    setInputs((prev) => ({
      ...prev,
      askingPrice: asking,
      mortgageRate: payload.summary.mortgageRate,
      propertyTaxRate: payload.market.propertyTaxRate,
      homeInsurance: estimateMonthlyInsurance(asking),
      homeInsuranceLocked: false,
    }));
    setStep(2);
  };

  const restart = () => {
    setPublished(null);
    setListingDraft(null);
    setStep(1);
  };

  const handleBack = () => {
    if (step === 1) {
      setStep(0);
      return;
    }
    if (step > 1) setStep((s) => Math.max(1, s - 1));
  };

  return (
    <SellerCalcShell
      step={step}
      onBack={step > 0 && step < 9 ? handleBack : undefined}
    >
      {step === 0 ? (
        <SellerCalcHero onStart={() => setStep(1)} />
      ) : null}

      {step === 1 ? (
        <SellerCalcAddressStep
          initial={session.summary ? session : null}
          onContinue={handleAddressContinue}
        />
      ) : null}

      {step === 2 && session.market && session.summary ? (
        <SellerCalcMarketStep
          address={session.address}
          market={session.market}
          summary={session.summary}
          comps={session.comps}
          onContinue={() => setStep(3)}
        />
      ) : null}

      {step === 3 ? (
        <SellerCalcPaymentStep
          inputs={inputs}
          update={updateInputs}
          onContinue={() => setStep(4)}
        />
      ) : null}

      {step === 4 && session.market ? (
        <SellerCalcBuyersStep
          market={session.market}
          inputs={inputs}
          onContinue={() => setStep(5)}
        />
      ) : null}

      {step === 5 && session.market ? (
        <SellerCalcPriceStep
          market={session.market}
          inputs={inputs}
          update={updateInputs}
          onRestart={restart}
          onContinue={() => setStep(6)}
        />
      ) : null}

      {step === 6 ? (
        <SellerCalcPitchStep
          askingPrice={inputs.askingPrice}
          onContinue={() => setStep(7)}
          onSkip={() => navigate('/buyer-open-house')}
        />
      ) : null}

      {step === 7 ? (
        <SellerCalcListingStep
          initial={listingDraft}
          askingPrice={inputs.askingPrice}
          address={session.address}
          onContinue={(draft) => {
            setListingDraft(draft);
            setStep(8);
          }}
        />
      ) : null}

      {step === 8 && listingDraft ? (
        <SellerCalcPublishAuthStep
          listingDraft={listingDraft}
          market={session.market}
          onPublished={({ listing, contact }) => {
            setPublished({ listing, contact });
            setStep(9);
          }}
        />
      ) : null}

      {step === 9 && published ? (
        <SellerCalcPublishedStep
          listing={published.listing}
          contact={published.contact}
          onNewListing={restart}
        />
      ) : null}

      {step === 6 ? (
        <p className="mt-8 text-center text-xs/[1.5] text-[#5B6577]">
          Prefer an agent now?{' '}
          <Link to={REALTOR_LOGIN_HREF} className="font-semibold text-[#1A1A2E] underline underline-offset-2">
            Sign in as a realtor
          </Link>
        </p>
      ) : null}
    </SellerCalcShell>
  );
}
