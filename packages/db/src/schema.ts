import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

// === USERS (auth) ===
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: text('role', {
    enum: ['admin', 'manager', 'viewer'],
  })
    .notNull()
    .default('admin'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === SESSIONS ===
export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => [index('idx_sessions_user').on(table.userId)],
)

// === USER-OWNER LINK ===
export const userOwners = sqliteTable(
  'user_owners',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => owners.id, { onDelete: 'cascade' }),
  },
  (table) => [index('idx_user_owners_user').on(table.userId)],
)

// === OWNERS ===
export const owners = sqliteTable('owners', {
  id: text('id').primaryKey(),
  type: text('type', { enum: ['individual', 'sci', 'indivision', 'company'] }).notNull(),
  name: text('name').notNull(),
  email: text('email'),
  phone: text('phone'),
  address: text('address'),
  siret: text('siret'),
  capitalSocial: integer('capital_social'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === SCI MEMBERS ===
export const sciMembers = sqliteTable(
  'sci_members',
  {
    id: text('id').primaryKey(),
    sciId: text('sci_id')
      .notNull()
      .references(() => owners.id, { onDelete: 'cascade' }),
    memberName: text('member_name').notNull(),
    memberType: text('member_type', { enum: ['associe', 'gerant'] }).notNull(),
    partsSociales: integer('parts_sociales'),
    ownershipPct: integer('ownership_pct'),
  },
  (table) => [index('idx_sci_members_sci').on(table.sciId)],
)

// === PROPERTIES ===
export const properties = sqliteTable('properties', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  addressComplement: text('address_complement'),
  city: text('city').notNull(),
  postalCode: text('postal_code').notNull(),
  country: text('country').notNull().default('FR'),
  type: text('type', {
    enum: ['apartment', 'house', 'garage', 'parking', 'commercial'],
  })
    .notNull()
    .default('apartment'),
  surfaceM2: real('surface_m2'),
  rooms: integer('rooms'),
  bedrooms: integer('bedrooms'),
  floor: integer('floor'),
  buildingYear: integer('building_year'),
  dpeClass: text('dpe_class', { enum: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] }),
  dpeDate: integer('dpe_date', { mode: 'timestamp' }),
  gasEmissionClass: text('gas_emission_class', {
    enum: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
  }),
  cadastralReference: text('cadastral_reference'),
  lotCopropriete: text('lot_copropriete'),
  managedByThirdParty: integer('managed_by_third_party', { mode: 'boolean' })
    .notNull()
    .default(false),
  thirdPartyManagerId: text('third_party_manager_id'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === PROPERTY OWNERS (junction) ===
export const propertyOwners = sqliteTable(
  'property_owners',
  {
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    ownerId: text('owner_id')
      .notNull()
      .references(() => owners.id, { onDelete: 'cascade' }),
    ownershipPct: integer('ownership_pct').notNull(),
    acquisitionDate: integer('acquisition_date', { mode: 'timestamp' }),
    purchasePrice: integer('purchase_price'),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [index('idx_property_owners_property').on(table.propertyId)],
)

// === TENANTS ===
export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  birthDate: integer('birth_date', { mode: 'timestamp' }),
  nationality: text('nationality'),
  address: text('address'),
  employer: text('employer'),
  annualIncome: integer('annual_income'),
  guarantorName: text('guarantor_name'),
  guarantorEmail: text('guarantor_email'),
  guarantorPhone: text('guarantor_phone'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === LEASES ===
export const leases = sqliteTable(
  'leases',
  {
    id: text('id').primaryKey(),
    leaseRef: text('lease_ref').unique(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => tenants.id),
    type: text('type', {
      enum: ['residential', 'commercial', 'seasonal', 'mobility'],
    })
      .notNull()
      .default('residential'),
    status: text('status', {
      enum: ['draft', 'active', 'terminated', 'renewed'],
    })
      .notNull()
      .default('draft'),
    startDate: integer('start_date', { mode: 'timestamp' }).notNull(),
    endDate: integer('end_date', { mode: 'timestamp' }),
    rentAmount: integer('rent_amount').notNull(),
    chargesAmount: integer('charges_amount').notNull().default(0),
    depositAmount: integer('deposit_amount'),
    depositStatus: text('deposit_status', {
      enum: ['pending', 'collected', 'returned', 'partially_returned'],
    })
      .notNull()
      .default('pending'),
    depositReturnDate: integer('deposit_return_date', { mode: 'timestamp' }),
    paymentDay: integer('payment_day').notNull().default(1),
    indexationType: text('indexation_type', { enum: ['irl', 'none'] }),
    lastIndexationDate: integer('last_indexation_date', { mode: 'timestamp' }),
    lastIndexationRate: real('last_indexation_rate'),
    terminationDate: integer('termination_date', { mode: 'timestamp' }),
    terminationReason: text('termination_reason'),
    managedByThirdParty: integer('managed_by_third_party', { mode: 'boolean' })
      .notNull()
      .default(false),
    thirdPartyManagerName: text('third_party_manager_name'),
    thirdPartyManagerFeesPct: real('third_party_manager_fees_pct'),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_lease_property').on(table.propertyId),
    index('idx_lease_tenant').on(table.tenantId),
    index('idx_lease_status').on(table.status),
  ],
)

// === LEASE DOCUMENTS ===
export const leaseDocuments = sqliteTable(
  'lease_documents',
  {
    id: text('id').primaryKey(),
    leaseId: text('lease_id')
      .notNull()
      .references(() => leases.id, { onDelete: 'cascade' }),
    type: text('type', {
      enum: ['contract', 'annexe', 'addendum', 'notice'],
    }).notNull(),
    filePath: text('file_path').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type').notNull(),
    uploadedAt: integer('uploaded_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_lease_documents_lease').on(table.leaseId)],
)

// === RENT PAYMENTS ===
export const rentPayments = sqliteTable(
  'rent_payments',
  {
    id: text('id').primaryKey(),
    leaseId: text('lease_id')
      .notNull()
      .references(() => leases.id, { onDelete: 'cascade' }),
    periodYear: integer('period_year').notNull(),
    periodMonth: integer('period_month').notNull(),
    rentAmount: integer('rent_amount').notNull(),
    chargesAmount: integer('charges_amount').notNull().default(0),
    totalExpected: integer('total_expected').notNull(),
    amountPaid: integer('amount_paid').notNull().default(0),
    paidDate: integer('paid_date', { mode: 'timestamp' }),
    paymentMethod: text('payment_method', {
      enum: ['virement', 'cheque', 'cb', 'cash', 'prelevement'],
    }),
    status: text('status', {
      enum: ['pending', 'partial', 'paid', 'late', 'cancelled'],
    })
      .notNull()
      .default('pending'),
    lateFee: integer('late_fee'),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_rent_lease_period').on(table.leaseId, table.periodYear, table.periodMonth),
  ],
)

// === CHARGES ===
export const charges = sqliteTable(
  'charges',
  {
    id: text('id').primaryKey(),
    propertyId: text('property_id')
      .notNull()
      .references(() => properties.id),
    leaseId: text('lease_id').references(() => leases.id),
    category: text('category', {
      enum: [
        'electricity',
        'gas',
        'water',
        'internet',
        'insurance',
        'property_tax',
        'housing_tax',
        'copropriety_fees',
        'maintenance',
        'repair',
        'management_fees',
        'dpe',
        'other',
      ],
    }).notNull(),
    description: text('description').notNull(),
    amount: integer('amount').notNull(),
    date: integer('date', { mode: 'timestamp' }).notNull(),
    isDeductible: integer('is_deductible', { mode: 'boolean' }).notNull().default(false),
    isRecurring: integer('is_recurring', { mode: 'boolean' }).notNull().default(false),
    recurrencePeriod: text('recurrence_period', {
      enum: ['monthly', 'quarterly', 'annual'],
    }),
    documentPath: text('document_path'),
    paidBy: text('paid_by', { enum: ['owner', 'tenant', 'manager'] }),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_charges_property').on(table.propertyId)],
)

// === DOCUMENTS ===
export const documents = sqliteTable(
  'documents',
  {
    id: text('id').primaryKey(),
    entityType: text('entity_type', {
      enum: ['tenant', 'property', 'lease', 'owner'],
    }).notNull(),
    entityId: text('entity_id').notNull(),
    category: text('category').notNull(),
    label: text('label').notNull(),
    filePath: text('file_path').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type').notNull(),
    expiryDate: integer('expiry_date', { mode: 'timestamp' }),
    status: text('status', {
      enum: ['valid', 'expired', 'pending', 'requested'],
    })
      .notNull()
      .default('valid'),
    requestedAt: integer('requested_at', { mode: 'timestamp' }),
    receivedAt: integer('received_at', { mode: 'timestamp' }),
    notes: text('notes'),
    textContent: text('text_content'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_documents_entity').on(table.entityType, table.entityId),
    index('idx_documents_expiry').on(table.expiryDate),
    index('idx_documents_status').on(table.status),
  ],
)

// === INVENTORIES (État des Lieux) ===
export const inventories = sqliteTable(
  'inventories',
  {
    id: text('id').primaryKey(),
    leaseId: text('lease_id')
      .notNull()
      .references(() => leases.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['entry', 'exit', 'intermediate'] }).notNull(),
    status: text('status', {
      enum: ['draft', 'in_progress', 'completed', 'signed'],
    })
      .notNull()
      .default('draft'),
    date: integer('date', { mode: 'timestamp' }),
    conductedBy: text('conducted_by'),
    propertyCondition: text('property_condition', {
      enum: ['good', 'fair', 'poor'],
    }),
    generalNotes: text('general_notes'),
    landlordSignature: text('landlord_signature'),
    tenantSignature: text('tenant_signature'),
    signedAt: integer('signed_at', { mode: 'timestamp' }),
    pdfPath: text('pdf_path'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_inventories_lease').on(table.leaseId)],
)

// === INVENTORY ROOMS ===
export const inventoryRooms = sqliteTable(
  'inventory_rooms',
  {
    id: text('id').primaryKey(),
    inventoryId: text('inventory_id')
      .notNull()
      .references(() => inventories.id, { onDelete: 'cascade' }),
    roomName: text('room_name').notNull(),
    roomType: text('room_type', {
      enum: [
        'living_room',
        'kitchen',
        'bedroom',
        'bathroom',
        'toilet',
        'entrance',
        'balcony',
        'garage',
        'other',
      ],
    }).notNull(),
    overallCondition: text('overall_condition', {
      enum: ['good', 'fair', 'poor', 'new'],
    }),
    notes: text('notes'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('idx_inventory_rooms_inventory').on(table.inventoryId)],
)

// === INVENTORY ITEMS ===
export const inventoryItems = sqliteTable(
  'inventory_items',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => inventoryRooms.id, { onDelete: 'cascade' }),
    itemName: text('item_name').notNull(),
    itemType: text('item_type', {
      enum: [
        'wall',
        'floor',
        'ceiling',
        'window',
        'door',
        'fixture',
        'appliance',
        'furniture',
        'other',
      ],
    }).notNull(),
    condition: text('condition', {
      enum: ['good', 'fair', 'poor', 'new', 'damaged'],
    }).notNull(),
    description: text('description'),
    photoPaths: text('photo_paths'), // JSON array
    requiresRepair: integer('requires_repair', { mode: 'boolean' }).notNull().default(false),
    repairEstimate: integer('repair_estimate'),
    notes: text('notes'),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (table) => [index('idx_inventory_items_room').on(table.roomId)],
)

// === INVENTORY ATTACHMENTS ===
export const inventoryAttachments = sqliteTable(
  'inventory_attachments',
  {
    id: text('id').primaryKey(),
    inventoryId: text('inventory_id')
      .notNull()
      .references(() => inventories.id, { onDelete: 'cascade' }),
    roomId: text('room_id').references(() => inventoryRooms.id, { onDelete: 'cascade' }),
    filePath: text('file_path').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type').notNull(),
    caption: text('caption'),
    takenAt: integer('taken_at', { mode: 'timestamp' }),
  },
  (table) => [index('idx_inventory_attachments_inventory').on(table.inventoryId)],
)

// === TASKS ===
export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    title: text('title').notNull(),
    description: text('description'),
    dueDate: integer('due_date', { mode: 'timestamp' }),
    priority: text('priority', {
      enum: ['low', 'medium', 'high', 'urgent'],
    })
      .notNull()
      .default('medium'),
    status: text('status', {
      enum: ['pending', 'in_progress', 'done', 'cancelled'],
    })
      .notNull()
      .default('pending'),
    assignedTo: text('assigned_to'),
    category: text('category', {
      enum: ['administrative', 'maintenance', 'legal', 'financial', 'document', 'other'],
    }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_tasks_status').on(table.status),
    index('idx_tasks_due_date').on(table.dueDate),
  ],
)

// === LEGAL UPDATES ===
export const legalUpdates = sqliteTable(
  'legal_updates',
  {
    id: text('id').primaryKey(),
    source: text('source', {
      enum: ['service-public.fr', 'legifrance', 'anil', 'manual'],
    }).notNull(),
    sourceUrl: text('source_url'),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    fullContent: text('full_content'),
    category: text('category', {
      enum: [
        'rent',
        'deposit',
        'eviction',
        'maintenance',
        'insurance',
        'tax',
        'dpe',
        'lease_type',
        'other',
      ],
    }).notNull(),
    effectiveDate: integer('effective_date', { mode: 'timestamp' }),
    impactLevel: text('impact_level', {
      enum: ['info', 'minor', 'major', 'critical'],
    }).notNull(),
    affectedAreas: text('affected_areas'), // JSON array
    aiAnalysis: text('ai_analysis'),
    aiRecommendation: text('ai_recommendation'),
    status: text('status', {
      enum: ['detected', 'reviewed', 'approved', 'dismissed', 'applied'],
    })
      .notNull()
      .default('detected'),
    reviewedBy: text('reviewed_by'),
    reviewedAt: integer('reviewed_at', { mode: 'timestamp' }),
    appliedChanges: text('applied_changes'), // JSON
    detectedAt: integer('detected_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_legal_status').on(table.status)],
)

// === NOTIFICATION CONFIG ===
export const notificationConfig = sqliteTable('notification_config', {
  id: text('id').primaryKey(),
  channel: text('channel', { enum: ['email', 'ntfy', 'gotify', 'webhook'] }).notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  config: text('config').notNull(), // JSON
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === NOTIFICATIONS LOG ===
export const notificationsLog = sqliteTable(
  'notifications_log',
  {
    id: text('id').primaryKey(),
    channel: text('channel').notNull(),
    type: text('type', {
      enum: [
        'reminder',
        'legal_update',
        'document_expiry',
        'rent_late',
        'rent_revision',
        'lease_event',
        'task',
        'system',
      ],
    }).notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    recipient: text('recipient').notNull(),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    status: text('status', { enum: ['sent', 'failed', 'pending'] })
      .notNull()
      .default('pending'),
    sentAt: integer('sent_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_notifications_log_sent').on(table.sentAt)],
)

// === AI CONVERSATIONS ===
export const aiConversations = sqliteTable(
  'ai_conversations',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title'),
    contextType: text('context_type', {
      enum: ['general', 'lease_analysis', 'legal_question', 'document_review'],
    }),
    contextEntityType: text('context_entity_type'),
    contextEntityId: text('context_entity_id'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_ai_conversations_user').on(table.userId)],
)

// === AI MESSAGES ===
export const aiMessages = sqliteTable(
  'ai_messages',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['user', 'assistant', 'system'] }).notNull(),
    content: text('content').notNull(),
    model: text('model'),
    tokensUsed: integer('tokens_used'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_ai_messages_conversation').on(table.conversationId)],
)

// === AI PENDING ACTIONS (for tool-call confirmation flow) ===
export const aiPendingActions = sqliteTable(
  'ai_pending_actions',
  {
    id: text('id').primaryKey(),
    conversationId: text('conversation_id')
      .notNull()
      .references(() => aiConversations.id, { onDelete: 'cascade' }),
    toolName: text('tool_name').notNull(),
    toolArgs: text('tool_args').notNull(),
    description: text('description').notNull(),
    status: text('status', { enum: ['pending', 'approved', 'rejected', 'executed', 'failed'] })
      .notNull()
      .default('pending'),
    result: text('result'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    resolvedAt: integer('resolved_at', { mode: 'timestamp' }),
  },
  (table) => [index('idx_ai_pending_actions_conversation').on(table.conversationId)],
)

// === DOCUMENT IMPORT JOBS ===
export const documentImportJobs = sqliteTable(
  'document_import_jobs',
  {
    id: text('id').primaryKey(),
    status: text('status', {
      enum: ['pending', 'analyzing', 'review', 'confirmed', 'failed'],
    })
      .notNull()
      .default('pending'),
    filePath: text('file_path').notNull(),
    fileName: text('file_name').notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: text('mime_type').notNull(),
    detectedType: text('detected_type'),
    detectedCategory: text('detected_category'),
    aiAnalysis: text('ai_analysis'),
    extractedData: text('extracted_data'), // JSON
    suggestedEntityType: text('suggested_entity_type', {
      enum: ['tenant', 'property', 'lease', 'owner'],
    }),
    suggestedEntityId: text('suggested_entity_id'),
    suggestedLabel: text('suggested_label'),
    suggestedExpiryDate: integer('suggested_expiry_date', { mode: 'timestamp' }),
    confirmedEntityType: text('confirmed_entity_type', {
      enum: ['tenant', 'property', 'lease', 'owner'],
    }),
    confirmedEntityId: text('confirmed_entity_id'),
    confirmedCategory: text('confirmed_category'),
    confirmedLabel: text('confirmed_label'),
    confirmedExpiryDate: integer('confirmed_expiry_date', { mode: 'timestamp' }),
    resultingDocumentId: text('resulting_document_id'),
    errorMessage: text('error_message'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_import_jobs_status').on(table.status)],
)

// === IRL HISTORY ===
export const irlHistory = sqliteTable('irl_history', {
  quarter: text('quarter').primaryKey(),
  value: real('value').notNull(),
  source: text('source', { enum: ['insee', 'manual'] })
    .notNull()
    .default('insee'),
  fetchedAt: integer('fetched_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === SETTINGS ===
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
})

// === TAX PROPOSALS ===
export const taxProposals = sqliteTable(
  'tax_proposals',
  {
    id: text('id').primaryKey(),
    year: integer('year').notNull(),
    ownerId: text('owner_id'),
    type: text('type', {
      enum: [
        'regime_change',
        'missing_deduction',
        'charge_category',
        'sci_optimization',
        'ai_insight',
      ],
    }).notNull(),
    priority: text('priority', { enum: ['high', 'medium', 'low'] })
      .notNull()
      .default('medium'),
    title: text('title').notNull(),
    description: text('description').notNull(),
    potentialSaving: integer('potential_saving').notNull().default(0),
    status: text('status', { enum: ['active', 'snoozed', 'ignored', 'approved'] })
      .notNull()
      .default('active'),
    snoozedUntilYear: integer('snoozed_until_year'),
    actionType: text('action_type'),
    actionPayload: text('action_payload'),
    dismissedAt: integer('dismissed_at', { mode: 'timestamp' }),
    dismissedBy: text('dismissed_by'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_tax_proposals_year').on(table.year),
    index('idx_tax_proposals_status').on(table.status),
    index('idx_tax_proposals_owner').on(table.ownerId),
  ],
)

// === LATE PAYMENT ESCALATION ===

export type EscalationStep = 'reminder' | 'formal_notice' | 'huissier_referral'

export const latePaymentEscalations = sqliteTable(
  'late_payment_escalations',
  {
    id: text('id').primaryKey(),
    paymentId: text('payment_id')
      .notNull()
      .references(() => rentPayments.id, { onDelete: 'cascade' }),
    leaseId: text('lease_id')
      .notNull()
      .references(() => leases.id, { onDelete: 'cascade' }),
    currentStep: text('current_step', {
      enum: ['reminder', 'formal_notice', 'huissier_referral'],
    })
      .notNull()
      .default('reminder'),
    daysOverdue: integer('days_overdue').notNull().default(0),
    /** Stored as cents */
    amountOwed: integer('amount_owed').notNull().default(0),
    /** Stored as cents */
    lateFeeAccrued: integer('late_fee_accrued').notNull().default(0),
    reminderSentAt: integer('reminder_sent_at', { mode: 'timestamp' }),
    formalNoticeSentAt: integer('formal_notice_sent_at', { mode: 'timestamp' }),
    huissierReferredAt: integer('huissier_referred_at', { mode: 'timestamp' }),
    resolvedAt: integer('resolved_at', { mode: 'timestamp' }),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_late_esc_payment').on(table.paymentId),
    index('idx_late_esc_lease').on(table.leaseId),
    index('idx_late_esc_step').on(table.currentStep),
  ],
)

// === LETTERS ===

export const letters = sqliteTable(
  'letters',
  {
    id: text('id').primaryKey(),
    letterType: text('letter_type', {
      enum: [
        'conge_proprietaire',
        'conge_locataire',
        'relance_loyer',
        'mise_en_demeure',
        'augmentation_loyer',
        'quittance',
        'attestation',
        'reponse_demande',
        'autre',
      ],
    }).notNull(),
    subject: text('subject').notNull(),
    content: text('content').notNull(),
    status: text('status', {
      enum: ['draft', 'sent', 'acknowledged', 'cancelled'],
    })
      .notNull()
      .default('draft'),
    tenantId: text('tenant_id').references(() => tenants.id, { onDelete: 'set null' }),
    leaseId: text('lease_id').references(() => leases.id, { onDelete: 'set null' }),
    propertyId: text('property_id').references(() => properties.id, { onDelete: 'set null' }),
    ownerId: text('owner_id').references(() => owners.id, { onDelete: 'set null' }),
    sentAt: integer('sent_at', { mode: 'timestamp' }),
    sentTo: text('sent_to'),
    acknowledgedAt: integer('acknowledged_at', { mode: 'timestamp' }),
    createdBy: text('created_by'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_letters_type').on(table.letterType),
    index('idx_letters_status').on(table.status),
    index('idx_letters_tenant').on(table.tenantId),
    index('idx_letters_lease').on(table.leaseId),
  ],
)

export const depositDeductions = sqliteTable(
  'deposit_deductions',
  {
    id: text('id').primaryKey(),
    leaseId: text('lease_id')
      .notNull()
      .references(() => leases.id, { onDelete: 'cascade' }),
    category: text('category', {
      enum: ['repair', 'cleaning', 'unpaid_rent', 'unpaid_charges', 'damage', 'other'],
    }).notNull(),
    description: text('description').notNull(),
    amount: integer('amount').notNull(),
    inventoryItemId: text('inventory_item_id').references(() => inventoryItems.id, {
      onDelete: 'set null',
    }),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_deposit_deductions_lease').on(table.leaseId)],
)

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: text('id').primaryKey(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    actorId: text('actor_id'),
    actorName: text('actor_name'),
    details: text('details'),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_audit_log_action').on(table.action),
    index('idx_audit_log_entity').on(table.entityType, table.entityId),
    index('idx_audit_log_actor').on(table.actorId),
    index('idx_audit_log_created').on(table.createdAt),
  ],
)

export const tenantEmails = sqliteTable(
  'tenant_emails',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    leaseId: text('lease_id').references(() => leases.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    templateId: text('template_id'),
    status: text('status', { enum: ['sent', 'delivered', 'failed', 'replied'] })
      .notNull()
      .default('sent'),
    fromEmail: text('from_email').notNull(),
    toEmail: text('to_email').notNull(),
    sentAt: integer('sent_at', { mode: 'timestamp' }).notNull(),
    repliedAt: integer('replied_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_tenant_emails_tenant').on(table.tenantId),
    index('idx_tenant_emails_status').on(table.status),
    index('idx_tenant_emails_sent').on(table.sentAt),
  ],
)
