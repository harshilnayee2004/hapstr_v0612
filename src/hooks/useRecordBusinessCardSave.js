import { useEffect, useRef } from 'react';
import { recordListingCardSave } from '@/lib/buyerBusinessCardWallet';

/**
 * Auto-save the realtor's business card when a buyer opens a shared listing.
 */
export function useRecordBusinessCardSave(showcase, user, source = 'Shared listing') {
  const savedRef = useRef(null);

  useEffect(() => {
    if (!showcase?.id || !user?.email) return;
    if (user.id && showcase.created_by_id && user.id === showcase.created_by_id) return;
    if (savedRef.current === showcase.id) return;

    recordListingCardSave(user, showcase, { source });
    savedRef.current = showcase.id;
  }, [showcase?.id, showcase?.created_by_id, user?.email, user?.id, source]);
}
