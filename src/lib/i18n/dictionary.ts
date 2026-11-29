export type Locale = "en" | "sw";

export const DEFAULT_LOCALE: Locale = "en";

export const en = {
  "common.continue": "Continue",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.back": "Back",
  "common.loading": "Loading...",
  "common.error": "Something went wrong. Please try again.",
  "nav.home": "Home",
  "nav.markets": "Markets",
  "nav.pools": "Pools",
  "nav.wallet": "Wallet",
  "nav.settings": "Settings",
  "auth.signIn": "Sign in",
  "auth.signOut": "Sign out",
  "auth.signUp": "Create account",
  "wallet.balance": "Wallet balance",
  "wallet.deposit": "Deposit",
  "wallet.withdraw": "Withdraw",
  "wallet.payoutPromise": "Payouts usually arrive within 24 hours.",
  "invest.invest": "Invest",
  "invest.topUp": "Top up",
  "kyc.title": "Verify your identity",
  "settings.language": "Language",
} as const;

export type TranslationKey = keyof typeof en;

export const sw: Record<TranslationKey, string> = {
  "common.continue": "Endelea",
  "common.cancel": "Ghairi",
  "common.save": "Hifadhi",
  "common.back": "Rudi",
  "common.loading": "Inapakia...",
  "common.error": "Hitilafu imetokea. Tafadhali jaribu tena.",
  "nav.home": "Mwanzo",
  "nav.markets": "Masoko",
  "nav.pools": "Mifuko",
  "nav.wallet": "Pochi",
  "nav.settings": "Mipangilio",
  "auth.signIn": "Ingia",
  "auth.signOut": "Toka",
  "auth.signUp": "Fungua akaunti",
  "wallet.balance": "Salio la pochi",
  "wallet.deposit": "Weka pesa",
  "wallet.withdraw": "Toa pesa",
  "wallet.payoutPromise": "Malipo kwa kawaida hufika ndani ya saa 24.",
  "invest.invest": "Wekeza",
  "invest.topUp": "Ongeza",
  "kyc.title": "Thibitisha utambulisho wako",
  "settings.language": "Lugha",
};

export const dictionaries: Record<Locale, Record<TranslationKey, string>> = { en, sw };
