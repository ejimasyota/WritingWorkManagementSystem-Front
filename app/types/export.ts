export interface ExportSettings {
  ExportType: 'word' | 'html' | 'markdown';
  SortOrder: 'asc' | 'desc';
  Font: string;
  NewLine: boolean;
  Cover: boolean;
  ExportItems?: string[];
}
