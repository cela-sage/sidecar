export interface Download {
  from: string;
  loaded: number;
  total?: number;
  leftMs?: number;
  version: string;
}
