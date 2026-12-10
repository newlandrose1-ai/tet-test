import { Capacitor } from '@capacitor/core';

/** Must match the one non-consumable product configured in Google Play Console. */
export const SARGE_MASTODON_BUNDLE_PRODUCT_ID = 'sarge_mastodon_bundle';

type PurchaseModule = typeof import('capacitor-plugin-cdv-purchase');
type PurchaseStore = PurchaseModule['store'];

/**
 * Thin Google Play wrapper for the paired Sarge + Mastodon non-consumable.
 * Ownership is never restored from the game's local profile; it is reconciled
 * from Play's native purchase query at startup and on an explicit restore.
 */
export class GooglePlayBundlePurchaseService {
  private store: PurchaseStore | null = null;
  private plugin: PurchaseModule | null = null;
  private initializing: Promise<void> | null = null;
  private entitlementListener: ((owned: boolean) => void) | null = null;
  private owned = false;
  private ready = false;

  initialize(onEntitlement: (owned: boolean) => void): Promise<void> {
    this.entitlementListener = onEntitlement;
    if (this.initializing) return this.initializing;
    this.initializing = this.initializeNativeStore();
    return this.initializing;
  }

  private async initializeNativeStore(): Promise<void> {
    // Do not even load the native purchase bridge in browser builds.
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    const plugin = await import('capacitor-plugin-cdv-purchase');
    this.plugin = plugin;
    this.store = plugin.store;
    const { CdvPurchase } = plugin;
    const store = this.store;

    store.register({
      id: SARGE_MASTODON_BUNDLE_PRODUCT_ID,
      type: CdvPurchase.ProductType.NON_CONSUMABLE,
      platform: CdvPurchase.Platform.GOOGLE_PLAY,
    });

    store.when().approved(async (transaction) => {
      const matchesBundle = transaction.products.some((product) => product.id === SARGE_MASTODON_BUNDLE_PRODUCT_ID);
      // Pending/deferred or unrelated purchases must never grant these tanks.
      if (!matchesBundle || transaction.isPending || transaction.state !== CdvPurchase.TransactionState.APPROVED) return;
      this.setOwned(true);
      // Non-consumables are acknowledged (not consumed) after the entitlement is delivered.
      try {
        await transaction.finish();
      } catch (error) {
        console.error('Could not acknowledge the Sarge + Mastodon purchase:', error);
      }
    });
    store.when().receiptsReady(() => this.reconcileFromPlay());
    await store.initialize([CdvPurchase.Platform.GOOGLE_PLAY]);
    await store.update();
    this.ready = true;
    this.reconcileFromPlay();
  }

  private reconcileFromPlay(): void {
    if (!this.store || !this.plugin) return;
    const { CdvPurchase } = this.plugin;
    const matchingPurchaseExists = this.store.localTransactions.some((transaction) =>
      transaction.products.some((product) => product.id === SARGE_MASTODON_BUNDLE_PRODUCT_ID)
      && !transaction.isPending
      && (transaction.state === CdvPurchase.TransactionState.APPROVED
        || transaction.state === CdvPurchase.TransactionState.FINISHED),
    );
    this.setOwned(matchingPurchaseExists);
  }

  private setOwned(owned: boolean): void {
    this.owned = owned;
    this.entitlementListener?.(owned);
  }

  async purchaseBundle(): Promise<void> {
    await this.initializing;
    if (!this.ready || !this.store || !this.plugin) {
      throw new Error('Google Play billing is available only in the Android app.');
    }
    const product = this.store.get(SARGE_MASTODON_BUNDLE_PRODUCT_ID, this.plugin.CdvPurchase.Platform.GOOGLE_PLAY);
    const offer = product?.getOffer();
    if (!offer || !offer.canPurchase) {
      throw new Error('The bundle is not available from Google Play yet. Check the Play Console product and test track.');
    }
    const error = await offer.order();
    if (error) throw new Error(error.message || 'Google Play could not start the purchase.');
  }

  async restorePurchases(): Promise<boolean> {
    await this.initializing;
    if (!this.ready || !this.store) {
      throw new Error('Google Play restore is available only in the Android app.');
    }
    const error = await this.store.restorePurchases();
    if (error) throw new Error(error.message || 'Google Play could not restore purchases.');
    await this.store.update();
    this.reconcileFromPlay();
    return this.owned;
  }
}

export const googlePlayBundlePurchase = new GooglePlayBundlePurchaseService();
