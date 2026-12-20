export interface TimelineEntry {
  Key: string | number;
  DateText: string;
  LabelText: string;
  TooltipText: string;
  StartValue: number;
  EndValue: number;
  HasPeriod: boolean;
  ParentKey?: string | number;
  CharacterId?: string;
  CharacterName?: string;
  IsChild?: boolean;
}
