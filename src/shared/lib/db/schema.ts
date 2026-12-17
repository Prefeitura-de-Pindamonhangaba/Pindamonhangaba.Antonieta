import { boolean, doublePrecision, integer, json, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  hashedPassword: text('hashed_password').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('comum'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
})

export const beneficiary = pgTable('beneficiary', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  document: text('document').notNull(),
  street: text('street').notNull(),
  number: text('number'),
  neighborhood: text('neighborhood').notNull(),
  city: text('city').default('Pindamonhangaba'),
  state: text('state').default('SP'),
  zipCode: text('zip_code'),
  complement: text('complement'),
  contact: text('contact').notNull(),
  motherName: text('mother_name'),
  birthDate: text('birth_date'),
  qtdDogs: integer('qtd_dogs').default(0),
  qtdCastredDogs: integer('qtd_castred_dogs').default(0),
  qtdCats: integer('qtd_cats').default(0),
  qtdCastredCats: integer('qtd_castred_cats').default(0),
  governmentBenefit: boolean('government_benefit').default(false),
  receivesBasicBasket: boolean('receives_basic_basket').default(false),
  receivesBpcLoas: boolean('receives_bpc_loas').default(false),
  cadunicoCode: text('cadunico_code'),
  incomeRange: text('income_range'),
  howDidYouHear: text('how_did_you_hear'),
  observations: text('observations'),
  old: boolean('old').notNull().default(false),
  createdBy: integer('created_by').references(() => users.id),
  updatedBy: integer('updated_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
})

export const rationStock = pgTable('ration_stock', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description').notNull(),
  unit: text('unit').notNull(),
  stock: doublePrecision('stock').notNull(),
  createdBy: integer('created_by').references(() => users.id),
  updatedBy: integer('updated_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
})

export const rationInput = pgTable('ration_input', {
  id: serial('id').primaryKey(),
  rationStockId: integer('ration_stock_id').notNull().references(() => rationStock.id),
  amount: doublePrecision('amount').notNull(),
  date: timestamp('date', { mode: 'string' }).notNull(),
  description: text('description').notNull(),
  createdBy: integer('created_by').references(() => users.id),
  updatedBy: integer('updated_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
})

export const distribution = pgTable('distribution', {
  id: serial('id').primaryKey(),
  rationId: integer('ration_id').notNull().references(() => rationStock.id),
  beneficiaryId: integer('beneficiary_id').notNull().references(() => beneficiary.id),
  amount: doublePrecision('amount').notNull(),
  date: timestamp('date', { mode: 'string' }).notNull(),
  observations: text('observations'),
  old: boolean('old').notNull().default(false),
  createdBy: integer('created_by').references(() => users.id),
  updatedBy: integer('updated_by').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }),
})

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id'),
  userEmail: text('user_email'),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: integer('entity_id'),
  description: text('description'),
  changes: json('changes').$type<Record<string, unknown>>(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).defaultNow(),
})

export const schema = { users, beneficiary, rationStock, rationInput, distribution, auditLogs }
