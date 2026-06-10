export const ROOM_TEMPLATES = {
  studio: [
    {
      roomName: 'Pièce principale',
      roomType: 'living_room' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre', 'Porte', 'Radiateur', 'Prises électriques'],
    },
    {
      roomName: 'Cuisine',
      roomType: 'kitchen' as const,
      items: [
        'Murs',
        'Sol',
        'Plafond',
        'Évier',
        'Plan de travail',
        'Plaques de cuisson',
        'Four',
        'Réfrigérateur',
      ],
    },
    {
      roomName: 'Salle de bain',
      roomType: 'bathroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Lavabo', 'Douche/Baignoire', 'WC', 'Robinetterie'],
    },
    {
      roomName: 'Entrée',
      roomType: 'entrance' as const,
      items: ['Murs', 'Sol', 'Plafond', "Porte d'entrée", 'Interphone'],
    },
  ],
  t2: [
    {
      roomName: 'Salon',
      roomType: 'living_room' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre(s)', 'Porte', 'Radiateur', 'Prises électriques'],
    },
    {
      roomName: 'Chambre',
      roomType: 'bedroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre', 'Porte', 'Radiateur', 'Placard'],
    },
    {
      roomName: 'Cuisine',
      roomType: 'kitchen' as const,
      items: [
        'Murs',
        'Sol',
        'Plafond',
        'Évier',
        'Plan de travail',
        'Plaques de cuisson',
        'Four',
        'Réfrigérateur',
      ],
    },
    {
      roomName: 'Salle de bain',
      roomType: 'bathroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Lavabo', 'Douche/Baignoire', 'Robinetterie'],
    },
    {
      roomName: 'WC',
      roomType: 'toilet' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Cuvette', 'Lavabo'],
    },
    {
      roomName: 'Entrée',
      roomType: 'entrance' as const,
      items: ['Murs', 'Sol', 'Plafond', "Porte d'entrée", 'Interphone'],
    },
  ],
  t3: [
    {
      roomName: 'Salon',
      roomType: 'living_room' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre(s)', 'Porte', 'Radiateur', 'Prises électriques'],
    },
    {
      roomName: 'Cuisine',
      roomType: 'kitchen' as const,
      items: [
        'Murs',
        'Sol',
        'Plafond',
        'Évier',
        'Plan de travail',
        'Plaques de cuisson',
        'Four',
        'Réfrigérateur',
      ],
    },
    {
      roomName: 'Chambre 1',
      roomType: 'bedroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre', 'Porte', 'Radiateur', 'Placard'],
    },
    {
      roomName: 'Chambre 2',
      roomType: 'bedroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre', 'Porte', 'Radiateur', 'Placard'],
    },
    {
      roomName: 'Salle de bain',
      roomType: 'bathroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Lavabo', 'Douche/Baignoire', 'Robinetterie'],
    },
    {
      roomName: 'WC',
      roomType: 'toilet' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Cuvette', 'Lavabo'],
    },
    {
      roomName: 'Entrée',
      roomType: 'entrance' as const,
      items: ['Murs', 'Sol', 'Plafond', "Porte d'entrée", 'Interphone'],
    },
  ],
  house: [
    {
      roomName: 'Salon',
      roomType: 'living_room' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre(s)', 'Porte', 'Cheminée', 'Radiateur'],
    },
    {
      roomName: 'Cuisine',
      roomType: 'kitchen' as const,
      items: [
        'Murs',
        'Sol',
        'Plafond',
        'Évier',
        'Plan de travail',
        'Plaques de cuisson',
        'Four',
        'Réfrigérateur',
      ],
    },
    {
      roomName: 'Chambre 1',
      roomType: 'bedroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Fenêtre', 'Porte', 'Radiateur', 'Placard'],
    },
    {
      roomName: 'Salle de bain',
      roomType: 'bathroom' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Lavabo', 'Douche/Baignoire', 'Robinetterie'],
    },
    { roomName: 'WC', roomType: 'toilet' as const, items: ['Murs', 'Sol', 'Plafond', 'Cuvette'] },
    {
      roomName: 'Entrée',
      roomType: 'entrance' as const,
      items: ['Murs', 'Sol', 'Plafond', "Porte d'entrée"],
    },
    {
      roomName: 'Garage',
      roomType: 'garage' as const,
      items: ['Murs', 'Sol', 'Plafond', 'Porte de garage', 'Électricité'],
    },
  ],
} as const

export type RoomTemplateKey = keyof typeof ROOM_TEMPLATES
