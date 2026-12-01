import type { ComponentType, ComponentProps } from 'react';
import type { StoreIdentity, StoreOffer } from '../../types';
import type { StoreMasterpieceLayoutReview } from '../store/StoreMasterpieceLayoutReview';
import type { StoreDemoExperience } from './StoreDemoExperience';

export interface StoreReviewCatalogue {
  stores: readonly StoreIdentity[];
  search(query: string): StoreOffer[];
  store(id: string): StoreIdentity | undefined;
  offer(id: string): StoreOffer | undefined;
  offersFor(id: string): StoreOffer[];
}

export interface StoreReviewContent {
  catalogue: StoreReviewCatalogue;
  Layout: ComponentType<ComponentProps<typeof StoreMasterpieceLayoutReview>>;
  Samples: ComponentType<ComponentProps<typeof StoreDemoExperience>>;
}
