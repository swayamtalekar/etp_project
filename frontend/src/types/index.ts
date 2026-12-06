export type Priority = 'Low' | 'Medium' | 'High' | 'Critical';
export type Sentiment = 'Positive' | 'Neutral' | 'Negative';
export type TicketStatus =
  | 'Open'
  | 'In Review'
  | 'Waiting on Customer'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export interface Business {
  id: number;
  name: string;
  slug: string;
  industry: string;
  website_url: string;
  api_key: string;
  owner_name: string;
  owner_email?: string;
  bot_name: string;
  bot_subtitle: string;
  bot_greeting: string;
  accent_color: string;
  widget_position: 'bottom-right' | 'bottom-left';
  placeholder_text: string;
  collect_order_id?: boolean;
  auto_followup?: boolean;
  is_demo: boolean;
  created_at?: string;
  ticket_count?: number;
  open_count?: number;
}

export interface StaffMember {
  id: number;
  business_id: number;
  name: string;
  role: string;
  email: string;
  initials: string;
}

export interface CategoryScore {
  category: string;
  confidence: number;
  raw_score: number;
}

export interface TokenHighlight {
  token: string;
  polarity: 'positive' | 'negative';
  weight: number;
  reason: string;
}

export interface MatchedRule {
  rule_id?: number | null;
  name: string;
  rule_type: string;
  target_priority: Priority;
  explanation: string;
}

export interface ExtractedEntities {
  order_refs: string[];
  emails: string[];
  amounts: { raw: string; value: number; currency: string }[];
  max_amount_usd_equiv: number | null;
  delay_days: number | null;
  delay_phrase: string;
  repeat_contacts: number;
}

export interface AnalysisResult {
  is_complaint: boolean;
  intent: string;
  category: string;
  primary_category: string;
  secondary_category: string;
  category_confidence: number;
  category_scores: CategoryScore[];
  sentiment: Sentiment;
  sentiment_score: number;
  frustration_detected: boolean;
  frustration_cues: string[];
  sentiment_label: string;
  priority: Priority;
  priority_label: string;
  matched_rules: MatchedRule[];
  summary: string;
  next_step: string;
  draft_reply: string;
  keywords: string[];
  entities: ExtractedEntities;
  token_highlights: TokenHighlight[];
  word_count: number;
  analysis_engine: string;
  analysis_ms: number;
  disclaimer: string;
}

export interface Conversation {
  id: number;
  ticket_code: string;
  business_id: number;
  session_id: string;
  customer_name: string;
  customer_email: string;
  channel: string;
  order_ref: string;
  status: TicketStatus;
  assignee: string;
  is_complaint: boolean;
  intent: string;

  ai_category: string;
  ai_secondary_category: string;
  ai_category_confidence: number;
  ai_category_scores: CategoryScore[];
  ai_sentiment: Sentiment;
  ai_sentiment_score: number;
  ai_frustration_detected: boolean;
  ai_sentiment_label: string;
  ai_priority: Priority;
  ai_priority_label: string;
  ai_summary: string;
  ai_next_step: string;
  ai_draft_reply: string;
  ai_keywords: string[];
  ai_entities: ExtractedEntities;
  ai_matched_rules: MatchedRule[];
  ai_tokens: TokenHighlight[];
  analysis_engine: string;
  analysis_ms: number;

  category: string;
  sentiment: Sentiment;
  priority: Priority;
  human_verified: boolean;
  verified_by: string;
  verified_at: string;
  has_human_override: boolean;
  internal_notes: string;
  resolution_notes: string;
  resolved_at: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface ChatMessage {
  id?: number;
  sender: 'customer' | 'bot' | 'staff';
  sender_name: string;
  content: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  conversation_id: number;
  business_id: number;
  ticket_code?: string;
  actor: string;
  action: string;
  field_name: string;
  old_value: string;
  new_value: string;
  reason: string;
  created_at: string;
}

export interface UrgencyRule {
  id: number;
  business_id: number;
  name: string;
  description: string;
  rule_type: 'repeat_contact' | 'delay_days' | 'amount_threshold' | 'keyword_match' | 'negative_sentiment';
  threshold_value: number | null;
  keywords: string[];
  target_priority: 'Medium' | 'High' | 'Critical';
  enabled: boolean;
  created_at: string;
}

export interface AnalyticsOverview {
  kpis: {
    total_conversations: number;
    complaints_total: number;
    open_active: number;
    urgent_open: number;
    urgent_total: number;
    negative_rate: number;
    frustrated_count: number;
    avg_sentiment_score: number;
    verified_count: number;
    verified_rate: number;
    resolved_total: number;
    avg_resolution_hours: number;
    ai_agreement_rate: number;
    recurring_theme_count: number;
  };
  daily_trend: {
    date: string;
    label: string;
    total: number;
    negative: number;
    neutral: number;
    positive: number;
    urgent: number;
  }[];
  category_breakdown: {
    category: string;
    count: number;
    negative: number;
    urgent: number;
    share: number;
  }[];
  priority_breakdown: { priority: Priority; count: number }[];
  sentiment_breakdown: { sentiment: Sentiment; count: number }[];
  status_breakdown: { status: TicketStatus; count: number }[];
  recurring_clusters: {
    category: string;
    title: string;
    recommendation: string;
    count: number;
    open_count: number;
    urgent_count: number;
    negative_rate: number;
    top_keywords: string[];
    tickets: { id: number; ticket_code: string; priority: Priority; status: TicketStatus }[];
    is_recurring: boolean;
  }[];
  rule_trigger_stats: { rule: string; hits: number }[];
  recent_overrides: AuditLog[];
  attention_queue: Conversation[];
}

export const ALL_CATEGORIES = [
  'Delivery delay',
  'Delivery delay / customer support',
  'Defective / damaged product',
  'Billing / refund error',
  'Customer support',
  'Service interruption / bug',
  'Account & access',
  'Return / exchange request',
  'General inquiry / praise',
];

export const ALL_STATUSES: TicketStatus[] = [
  'Open',
  'In Review',
  'Waiting on Customer',
  'Escalated',
  'Resolved',
  'Closed',
];

export const DEMO_SCENARIOS = [
  {
    id: 'pdf-example',
    label: 'Synopsis example',
    tag: 'Delayed + Support',
    customerName: 'Kavita Rao',
    text: 'My order was supposed to arrive three days ago. I have contacted support twice and nobody has helped me.',
    followup: 'Sure, the order number is #KR-5210 and my email is kavita.rao@example.com.',
  },
  {
    id: 'damaged-vase',
    label: 'Damaged ceramic',
    tag: 'Defective item',
    customerName: 'Arjun Nair',
    text: 'The stoneware pitcher in order #KR-5184 arrived cracked straight out of the box. I paid $168 and there was almost no padding inside!',
    followup: 'I would prefer a free replacement packed with better cushioning.',
  },
  {
    id: 'duplicate-billing',
    label: 'Duplicate charge',
    tag: 'Billing error',
    customerName: 'Rachel Menon',
    text: 'I was charged twice on my credit card for invoice INV-8842 — $240 deducted two times yesterday. Please refund the extra charge right away.',
    followup: 'My email on file is rachel.m@example.com — thank you.',
  },
  {
    id: 'fraud-alert',
    label: 'Fraud / Chargeback',
    tag: 'Critical rule',
    customerName: 'Vikram Shetty',
    text: 'Someone made an unauthorized charge of $620 on my account and this looks like fraud. I am calling my bank for a chargeback if not fixed today.',
    followup: 'Please reach me urgently at vikram.s@example.com.',
  },
  {
    id: 'positive-note',
    label: 'Positive review',
    tag: 'Non-complaint',
    customerName: 'Maya Rodrigues',
    text: 'Just wanted to say my ceramic mug set arrived early and looks gorgeous. Not a single scratch, super happy with the packaging!',
    followup: 'Thanks! No further issue, just wanted to compliment your team.',
  },
];

export const TEAM_MEMBERS = [
  { no: 1, name: 'Swayam Talekar', usn: '4SO25CB402' },
  { no: 2, name: 'Satyam Manjrekar', usn: '4SO25CB401' },
  { no: 3, name: 'Geoffrey Antony', usn: '4SO25CB400' },
  { no: 4, name: 'Yaschita MS', usn: '4SO24CB062' },
  { no: 5, name: 'Yashaswi Shetty', usn: '4SO24CB063' },
  { no: 6, name: 'Rhea Rodrigues', usn: '4SO22CB036' },
];
