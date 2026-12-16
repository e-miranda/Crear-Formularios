export type FieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'number'
  | 'phone'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'rating'
  | 'nps'
  | 'file'
  | 'signature'
  | 'heading'
  | 'divider'
  | 'terms';

export interface FieldOption {
  id: string;
  label: string;
  value: string;
}

export interface ConditionalRule {
  id: string;
  fieldId: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_empty' | 'is_not_empty';
  value: string;
  action: 'show' | 'hide';
}

export interface FormField {
  id: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  defaultValue?: string | number | boolean;
  options?: FieldOption[];
  min?: number;
  max?: number;
  step?: number;
  width?: 'full' | 'half' | 'third';
  conditionalRules?: ConditionalRule[];
  validationRegex?: string;
  termsText?: string;
}

export interface FormTheme {
  primaryColor: string;
  backgroundColor: string;
  cardColor: string;
  textColor: string;
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  fontFamily: 'sans' | 'serif' | 'mono';
  bannerImage?: string;
  submitButtonText: string;
  thankYouTitle: string;
  thankYouMessage: string;
}

export interface Form {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'draft' | 'archived';
  fields: FormField[];
  theme: FormTheme;
  createdAt: string;
  updatedAt: string;
  creatorId: string;
  creatorName: string;
  submissionCount: number;
  subscriptionConfig?: FormSubscriptionConfig;
}

export interface FormSubmission {
  id: string;
  formId: string;
  formTitle: string;
  data: Record<string, any>;
  createdAt: string;
  status: 'new' | 'reviewed' | 'approved' | 'rejected';
  ipAddress?: string;
}

export type JotformRole = string;

export interface AppPermission {
  key: string;
  name: string;
  category: 'Formularios' | 'Respuestas' | 'Seguridad y Roles' | 'Facturación' | 'Sistema';
  description: string;
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  isSystem?: boolean;
  permissions: string[];
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string;
  department: string;
  status: 'active' | 'inactive' | 'blocked';
  lockReason?: 'manual' | 'temp_timeout' | 'subscription_expired';
  blockedUntil?: string | null;
  subscriptionExpiresAt?: string | null;
  customPermissions?: string[] | null;
  passwordHash?: string | null;
  passwordSalt?: string | null;
  pendingApproval?: boolean;
  requestedRole?: string;
  requestedPlanId?: SubscriptionPlanId;
  accountNote?: string;
  passwordResetRequestedAt?: string | null;
  hasPassword?: boolean;
  hasActiveRecoveryCode?: boolean;
}

export type SubscriptionPlanId = 'starter' | 'pro' | 'business' | 'enterprise';
export type BillingCycle = 'monthly' | 'annual';

export type USPaymentMethodType =
  | 'card'
  | 'ach'
  | 'qr_pay'
  | 'bank_transfer'
  | 'apple_pay'
  | 'google_pay'
  | 'paypal'
  | 'venmo'
  | 'cash_app';

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unknown';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualMonthlyPriceUsd: number;
  maxForms: number | 'unlimited';
  maxSubmissionsPerMonth: number | 'unlimited';
  maxSeats: number | 'unlimited';
  popular?: boolean;
  features: string[];
}

export interface SavedPaymentMethod {
  id: string;
  type: USPaymentMethodType;
  label: string;
  brand?: CardBrand;
  last4?: string;
  expMonth?: string;
  expYear?: string;
  bankName?: string;
  accountType?: 'checking' | 'savings';
  walletHandle?: string;
  holderName: string;
  billingZip?: string;
  billingState?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface SubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  date: string;
  planId: SubscriptionPlanId;
  planName: string;
  billingCycle: BillingCycle;
  amountUsd: number;
  paymentMethodSummary: string;
  paymentType: USPaymentMethodType;
  status: 'paid' | 'pending' | 'refunded';
  billingEmail: string;
}

export interface SubscriptionState {
  planId: SubscriptionPlanId;
  billingCycle: BillingCycle;
  status: 'active' | 'trialing' | 'canceled';
  currentPeriodEnd: string;
  autoRenew: boolean;
}

export interface FormSubscriptionConfig {
  enabled: boolean;
  planTitle: string;
  priceUsd: number;
  interval: 'monthly' | 'annual' | 'one_time';
  description?: string;
  acceptedMethods: USPaymentMethodType[];
}
