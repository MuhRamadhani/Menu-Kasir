export interface Transaction {
  id: number;
  amount: number;
  title: string | null;
  sender: string | null;
  source: string | null;
  rawMessage: string | null;
  status: string | null;
  time: string;
  createdAt: string;
}

export interface Stats {
  totalAmount: number;
  count: number;
}

export interface SaleEntry {
  id: string;
  product: string;
  date: string;
  time: string;
  created: number;
}
