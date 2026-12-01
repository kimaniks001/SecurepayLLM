import type { SessionStore } from '../api/securepay/session';
import { Phase1LivingWorkspacePreview } from '../features/living-workspace/Phase1LivingWorkspacePreview';
import { HumanJourneysExperience } from '../features/living-workspace/HumanJourneysExperience';
import { StoreDemoExperience } from '../features/living-workspace/StoreDemoExperience';
import { StoreMasterpieceLayoutReview } from '../features/store/StoreMasterpieceLayoutReview';
import type { StoreReviewContent } from '../features/living-workspace/StoreReviewContent';
import type { WorkspaceReviewPage } from '../features/living-workspace/reviewRoute';
import { demoStores, getOfferById, getOffersByStore, getStoreById, searchOffers } from '../storeData';

const content: StoreReviewContent = {
  catalogue: { stores: demoStores, search: searchOffers, store: getStoreById, offer: getOfferById, offersFor: getOffersByStore },
  Layout: StoreMasterpieceLayoutReview,
  Samples: StoreDemoExperience,
};

export default function StoreReviewEntry({page, session}: {page: WorkspaceReviewPage; session: SessionStore}) {
  if (page === 'human-journeys') return <HumanJourneysExperience catalogue={content.catalogue} />;
  return <Phase1LivingWorkspacePreview session={session} storeReview={content} />;
}
