export type AgencyRole = 'owner' | 'member';
export type WebsiteStatus = 'up' | 'down' | 'paused' | 'pending';
export type PlanId = 'free' | 'starter' | 'agency';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled';
export type CurrencyCode = 'USD' | 'INR';
export type PaymentProviderId = 'local_dev' | 'razorpay' | 'dodo' | 'lemon_squeezy' | 'stripe';
export type IncidentStatus = 'open' | 'resolved';
export type AlertType = 'downtime' | 'recovery' | 'ssl_expiry';
export type AlertStatus = 'pending' | 'sent' | 'failed' | 'suppressed';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export interface Agency {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  timezone: string;
  notification_email: string | null;
  alert_on_down: boolean;
  alert_on_recovery: boolean;
  alert_on_ssl: boolean;
  alert_on_ssl_days: number;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  default_agency_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgencyMember {
  id: string;
  agency_id: string;
  user_id: string;
  role: AgencyRole;
  created_at: string;
}

export interface Subscription {
  id: string;
  agency_id: string;
  provider: PaymentProviderId;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  plan: PlanId;
  status: SubscriptionStatus;
  currency: CurrencyCode;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  agency_id: string;
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Website {
  id: string;
  agency_id: string;
  client_id: string | null;
  name: string;
  url: string;
  normalized_url: string;
  status: WebsiteStatus;
  check_interval_minutes: number;
  failure_threshold: number;
  consecutive_failures: number;
  last_checked_at: string | null;
  last_status_code: number | null;
  last_response_time_ms: number | null;
  ssl_expires_at: string | null;
  ssl_issuer: string | null;
  is_paused: boolean;
  created_at: string;
  updated_at: string;
}

export interface MonitoringCheck {
  id: string;
  agency_id: string;
  website_id: string;
  status: 'up' | 'down';
  status_code: number | null;
  response_time_ms: number | null;
  ssl_expires_at: string | null;
  error_message: string | null;
  checked_at: string;
}

export interface Incident {
  id: string;
  agency_id: string;
  website_id: string;
  status: IncidentStatus;
  started_at: string;
  resolved_at: string | null;
  duration_seconds: number | null;
  cause: string | null;
  created_at: string;
}

export interface Alert {
  next_attempt: string | null;
  last_attempt_at: string | null;
  retry_requested_at: string | null;
  id: string;
  agency_id: string;
  website_id: string;
  incident_id: string | null;
  type: AlertType;
  recipient_email: string;
  status: AlertStatus;
  attempts: number;
  last_error: string | null;
  dedupe_key: string;
  provider_message_id: string | null;
  sent_at: string | null;
  created_at: string;
}
