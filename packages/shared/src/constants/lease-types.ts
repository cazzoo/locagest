export const LEASE_TYPES = ['residential', 'commercial', 'seasonal', 'mobility'] as const

export const LEASE_TYPE_LABELS: Record<string, string> = {
  residential: 'Résidentiel (nu)',
  commercial: 'Commercial',
  seasonal: 'Saisonnière',
  mobility: 'Mobilité',
}

export const OWNER_TYPES = ['individual', 'sci', 'indivision', 'company'] as const

export const OWNER_TYPE_LABELS: Record<string, string> = {
  individual: 'Particulier',
  sci: 'SCI',
  indivision: 'Indivision',
  company: 'Entreprise',
}

export const PROPERTY_TYPES = ['apartment', 'house', 'garage', 'parking', 'commercial'] as const

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'Appartement',
  house: 'Maison',
  garage: 'Garage',
  parking: 'Parking',
  commercial: 'Local commercial',
}

export const OWNER_MEMBER_TYPES = ['associe', 'gerant'] as const

export const OWNER_MEMBER_TYPE_LABELS: Record<string, string> = {
  associe: 'Associé',
  gerant: 'Gérant',
}

export const DPE_CLASSES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const

export const LEASE_STATUSES = ['draft', 'active', 'terminated', 'renewed'] as const

export const LEASE_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  active: 'Actif',
  terminated: 'Résilié',
  renewed: 'Renouvelé',
}

export const DEPOSIT_STATUSES = ['pending', 'collected', 'returned', 'partially_returned'] as const

export const DEPOSIT_STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  collected: 'Encaissé',
  returned: 'Restitué',
  partially_returned: 'Partiellement restitué',
}

export const INVENTORY_TYPES = ['entry', 'exit', 'intermediate'] as const

export const INVENTORY_TYPE_LABELS: Record<string, string> = {
  entry: "État des lieux d'entrée",
  exit: 'État des lieux de sortie',
  intermediate: 'État des lieux intermédiaire',
}

export const INVENTORY_STATUSES = ['draft', 'in_progress', 'completed', 'signed'] as const

export const INVENTORY_STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  in_progress: 'En cours',
  completed: 'Terminé',
  signed: 'Signé',
}

export const ROOM_TYPES = [
  'living_room',
  'kitchen',
  'bedroom',
  'bathroom',
  'toilet',
  'entrance',
  'balcony',
  'garage',
  'other',
] as const

export const ROOM_TYPE_LABELS: Record<string, string> = {
  living_room: 'Salon / Séjour',
  kitchen: 'Cuisine',
  bedroom: 'Chambre',
  bathroom: 'Salle de bain',
  toilet: 'WC',
  entrance: 'Entrée / Couloir',
  balcony: 'Balcon / Terrasse',
  garage: 'Garage',
  other: 'Autre',
}

export const ITEM_TYPES = [
  'wall',
  'floor',
  'ceiling',
  'window',
  'door',
  'fixture',
  'appliance',
  'furniture',
  'other',
] as const

export const ITEM_TYPE_LABELS: Record<string, string> = {
  wall: 'Mur',
  floor: 'Sol',
  ceiling: 'Plafond',
  window: 'Fenêtre',
  door: 'Porte',
  fixture: 'Équipement fixe',
  appliance: 'Électroménager',
  furniture: 'Meuble',
  other: 'Autre',
}

export const CONDITION_LEVELS = ['new', 'good', 'fair', 'poor', 'damaged'] as const

export const CONDITION_LABELS: Record<string, string> = {
  new: 'Neuf',
  good: 'Bon état',
  fair: 'État correct',
  poor: 'Mauvais état',
  damaged: 'Dégradé',
}
