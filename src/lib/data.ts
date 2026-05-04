export interface Item {
  id: number;
  title: string;
  target?: string;
  progress: string;
  status: 'active' | 'done' | 'paused';
  notes: string[];
}

export interface Area {
  label: string;
  goal?: string;
  items: Item[];
}

export interface TrackerData {
  areas: Record<string, Area>;
}
