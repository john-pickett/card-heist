export interface SecondChanceState {
  retried: boolean;
  boughtOut: boolean;
  obolsSpent: number;
}

export interface SecondChanceOptions {
  retryOffered: boolean;
  canRetry: boolean;
  canBuyout: boolean;
}
