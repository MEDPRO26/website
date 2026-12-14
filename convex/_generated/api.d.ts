/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as apportAffaires from "../apportAffaires.js";
import type * as apportDemandes from "../apportDemandes.js";
import type * as apporteurInvitations from "../apporteurInvitations.js";
import type * as auditLogs from "../auditLogs.js";
import type * as auth from "../auth.js";
import type * as authAdmin from "../authAdmin.js";
import type * as authSession from "../authSession.js";
import type * as blogArticles from "../blogArticles.js";
import type * as cmsPages from "../cmsPages.js";
import type * as commissionOverview from "../commissionOverview.js";
import type * as commissionReminders from "../commissionReminders.js";
import type * as commissions from "../commissions.js";
import type * as complaints from "../complaints.js";
import type * as conversations from "../conversations.js";
import type * as crmSearch from "../crmSearch.js";
import type * as crons from "../crons.js";
import type * as customers from "../customers.js";
import type * as email from "../email.js";
import type * as http from "../http.js";
import type * as lib_apportDemandeNotifications from "../lib/apportDemandeNotifications.js";
import type * as lib_audioUpload from "../lib/audioUpload.js";
import type * as lib_auditLog from "../lib/auditLog.js";
import type * as lib_authz from "../lib/authz.js";
import type * as lib_clientOffer from "../lib/clientOffer.js";
import type * as lib_commissionReminderMessage from "../lib/commissionReminderMessage.js";
import type * as lib_createOrder from "../lib/createOrder.js";
import type * as lib_customers from "../lib/customers.js";
import type * as lib_linkApporteurStaff from "../lib/linkApporteurStaff.js";
import type * as lib_linkSupplierStaff from "../lib/linkSupplierStaff.js";
import type * as lib_messenger360 from "../lib/messenger360.js";
import type * as lib_notifications from "../lib/notifications.js";
import type * as lib_orderClient from "../lib/orderClient.js";
import type * as lib_orderEvents from "../lib/orderEvents.js";
import type * as lib_orderStatus from "../lib/orderStatus.js";
import type * as lib_presenceStatistics from "../lib/presenceStatistics.js";
import type * as lib_pricing from "../lib/pricing.js";
import type * as lib_purgeAuthUser from "../lib/purgeAuthUser.js";
import type * as lib_quoteCorrection from "../lib/quoteCorrection.js";
import type * as lib_quotePricing from "../lib/quotePricing.js";
import type * as lib_refs from "../lib/refs.js";
import type * as lib_rentalDates from "../lib/rentalDates.js";
import type * as lib_rescheduleRentalQuote from "../lib/rescheduleRentalQuote.js";
import type * as lib_rescheduleServiceQuote from "../lib/rescheduleServiceQuote.js";
import type * as lib_siteUrl from "../lib/siteUrl.js";
import type * as lib_submitSupplierQuote from "../lib/submitSupplierQuote.js";
import type * as lib_supplierOrderNotifications from "../lib/supplierOrderNotifications.js";
import type * as lib_supplierProfile from "../lib/supplierProfile.js";
import type * as lib_whatsappChannelCity from "../lib/whatsappChannelCity.js";
import type * as lib_whatsappConversationRouting from "../lib/whatsappConversationRouting.js";
import type * as lib_whatsappOutbound from "../lib/whatsappOutbound.js";
import type * as lib_whatsappOutboundConversation from "../lib/whatsappOutboundConversation.js";
import type * as notifications from "../notifications.js";
import type * as orderCommissionOverview from "../orderCommissionOverview.js";
import type * as orders from "../orders.js";
import type * as platformSettings from "../platformSettings.js";
import type * as presence from "../presence.js";
import type * as pushInternal from "../pushInternal.js";
import type * as pushSubscriptions from "../pushSubscriptions.js";
import type * as quotes from "../quotes.js";
import type * as rentalReminders from "../rentalReminders.js";
import type * as seedTestSupplier from "../seedTestSupplier.js";
import type * as staff from "../staff.js";
import type * as staffInvitations from "../staffInvitations.js";
import type * as statistics from "../statistics.js";
import type * as supplierInvitations from "../supplierInvitations.js";
import type * as supplierNotifications from "../supplierNotifications.js";
import type * as supplierOrderCommissions from "../supplierOrderCommissions.js";
import type * as supplierPortal from "../supplierPortal.js";
import type * as supplierQuoteCorrections from "../supplierQuoteCorrections.js";
import type * as supplierTimeouts from "../supplierTimeouts.js";
import type * as suppliers from "../suppliers.js";
import type * as validators from "../validators.js";
import type * as webPush from "../webPush.js";
import type * as whatsappChannels from "../whatsappChannels.js";
import type * as whatsappClicks from "../whatsappClicks.js";
import type * as whatsappMessenger from "../whatsappMessenger.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  apportAffaires: typeof apportAffaires;
  apportDemandes: typeof apportDemandes;
  apporteurInvitations: typeof apporteurInvitations;
  auditLogs: typeof auditLogs;
  auth: typeof auth;
  authAdmin: typeof authAdmin;
  authSession: typeof authSession;
  blogArticles: typeof blogArticles;
  cmsPages: typeof cmsPages;
  commissionOverview: typeof commissionOverview;
  commissionReminders: typeof commissionReminders;
  commissions: typeof commissions;
  complaints: typeof complaints;
  conversations: typeof conversations;
  crmSearch: typeof crmSearch;
  crons: typeof crons;
  customers: typeof customers;
  email: typeof email;
  http: typeof http;
  "lib/apportDemandeNotifications": typeof lib_apportDemandeNotifications;
  "lib/audioUpload": typeof lib_audioUpload;
  "lib/auditLog": typeof lib_auditLog;
  "lib/authz": typeof lib_authz;
  "lib/clientOffer": typeof lib_clientOffer;
  "lib/commissionReminderMessage": typeof lib_commissionReminderMessage;
  "lib/createOrder": typeof lib_createOrder;
  "lib/customers": typeof lib_customers;
  "lib/linkApporteurStaff": typeof lib_linkApporteurStaff;
  "lib/linkSupplierStaff": typeof lib_linkSupplierStaff;
  "lib/messenger360": typeof lib_messenger360;
  "lib/notifications": typeof lib_notifications;
  "lib/orderClient": typeof lib_orderClient;
  "lib/orderEvents": typeof lib_orderEvents;
  "lib/orderStatus": typeof lib_orderStatus;
  "lib/presenceStatistics": typeof lib_presenceStatistics;
  "lib/pricing": typeof lib_pricing;
  "lib/purgeAuthUser": typeof lib_purgeAuthUser;
  "lib/quoteCorrection": typeof lib_quoteCorrection;
  "lib/quotePricing": typeof lib_quotePricing;
  "lib/refs": typeof lib_refs;
  "lib/rentalDates": typeof lib_rentalDates;
  "lib/rescheduleRentalQuote": typeof lib_rescheduleRentalQuote;
  "lib/rescheduleServiceQuote": typeof lib_rescheduleServiceQuote;
  "lib/siteUrl": typeof lib_siteUrl;
  "lib/submitSupplierQuote": typeof lib_submitSupplierQuote;
  "lib/supplierOrderNotifications": typeof lib_supplierOrderNotifications;
  "lib/supplierProfile": typeof lib_supplierProfile;
  "lib/whatsappChannelCity": typeof lib_whatsappChannelCity;
  "lib/whatsappConversationRouting": typeof lib_whatsappConversationRouting;
  "lib/whatsappOutbound": typeof lib_whatsappOutbound;
  "lib/whatsappOutboundConversation": typeof lib_whatsappOutboundConversation;
  notifications: typeof notifications;
  orderCommissionOverview: typeof orderCommissionOverview;
  orders: typeof orders;
  platformSettings: typeof platformSettings;
  presence: typeof presence;
  pushInternal: typeof pushInternal;
  pushSubscriptions: typeof pushSubscriptions;
  quotes: typeof quotes;
  rentalReminders: typeof rentalReminders;
  seedTestSupplier: typeof seedTestSupplier;
  staff: typeof staff;
  staffInvitations: typeof staffInvitations;
  statistics: typeof statistics;
  supplierInvitations: typeof supplierInvitations;
  supplierNotifications: typeof supplierNotifications;
  supplierOrderCommissions: typeof supplierOrderCommissions;
  supplierPortal: typeof supplierPortal;
  supplierQuoteCorrections: typeof supplierQuoteCorrections;
  supplierTimeouts: typeof supplierTimeouts;
  suppliers: typeof suppliers;
  validators: typeof validators;
  webPush: typeof webPush;
  whatsappChannels: typeof whatsappChannels;
  whatsappClicks: typeof whatsappClicks;
  whatsappMessenger: typeof whatsappMessenger;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
