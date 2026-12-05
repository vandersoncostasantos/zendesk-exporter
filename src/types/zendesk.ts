export interface ZendeskUser {
  // Identity Fields
  id: number;
  url: string;
  email: string | null;
  name: string;
  external_id: string | null;
  alias: string | null;

  // Role & Access
  role: "end-user" | "agent" | "admin";
  custom_role_id: number | null;
  active: boolean;
  verified: boolean;
  suspended: boolean;
  chat_only: boolean;

  // Organization
  organization_id: number | null;
  default_group_id: number | null;

  // Locale & Timezone
  locale: string;
  locale_id: number;
  time_zone: string;

  // Profile
  phone: string | null;
  shared_phone_number: string | null;
  photo: {
    url: string;
    id: number;
    file_name: string;
    content_url: string;
    content_type: string;
    size: number;
    width: number;
    height: number;
    inline: boolean;
  } | null;

  // Details
  details: string | null;
  notes: string | null;
  signature: string | null;

  // Tickets
  ticket_restriction:
    | "organization"
    | "groups"
    | "assigned"
    | "requested"
    | null;
  only_private_comments: boolean;
  restricted_agent: boolean;

  // Tags
  tags: string[];

  // User Fields (custom)
  user_fields: Record<string, any>;

  // Timestamps
  created_at: string;
  updated_at: string;
  last_login_at: string | null;

  // Moderator Status
  moderator: boolean;

  // Report Access
  report_csv: boolean;

  // Shared Agent
  shared: boolean;
  shared_agent: boolean;

  // Two Factor Auth
  two_factor_auth_enabled: boolean | null;
}

export interface ZendeskUsersResponse {
  users: ZendeskUser[];
  meta: {
    has_more: boolean;
    after_cursor: string | null;
    before_cursor: string | null;
  };
  links: {
    prev: string | null;
    next: string | null;
  };
  count?: number;
  next_page?: string | null;
  previous_page?: string | null;
}

export type UserExportMode = "full" | "compact";
export type TicketExportFormat = "csv" | "json";
export type ReportType = "users" | "tickets";
export type ReportDateField = "created" | "updated";
export type ReportFormat = "csv" | "json";
export type ExportMode = UserExportMode | "tickets" | "report";

export interface BaseZendeskConfig {
  subdomain: string;
  email: string;
  apiToken: string;
}

export interface UserExportConfig extends BaseZendeskConfig {
  exportMode: UserExportMode;
  outputFile: string;
}

export interface TicketFilters {
  startDate?: string;
  endDate?: string;
  status?: string;
}

export interface ReportFilters {
  startDate: string;
  endDate: string;
  dateField: ReportDateField;
}

export interface TicketArtifactConfig {
  format: TicketExportFormat;
  csvOutputPath?: string;
  jsonOutputPath?: string;
  failureLogDir: string;
  failureArchiveDir: string;
  summaryDir: string;
  filters: TicketFilters;
}

export interface TicketExportConfig extends BaseZendeskConfig {
  exportMode: "tickets";
  ticket: TicketArtifactConfig;
}

export interface ReportArtifactConfig {
  type: ReportType;
  format: ReportFormat;
  outputPath: string;
  filters: ReportFilters;
}

export interface ReportExportConfig extends BaseZendeskConfig {
  exportMode: "report";
  report: ReportArtifactConfig;
}

export type ZendeskConfig =
  | UserExportConfig
  | TicketExportConfig
  | ReportExportConfig;

export interface ZendeskOrganization {
  id: number;
  url: string;
  name: string;
  external_id: string | null;
  created_at: string;
  updated_at: string;
  domain_names: string[];
  details: string | null;
  notes: string | null;
  group_id: number | null;
  shared_tickets: boolean;
  shared_comments: boolean;
  tags: string[];
}

export interface ZendeskOrganizationsResponse {
  organizations: ZendeskOrganization[];
  meta?: {
    has_more: boolean;
    after_cursor: string | null;
    before_cursor: string | null;
  };
  links?: {
    prev: string | null;
    next: string | null;
  };
  count?: number;
}

export interface CompactUserExport {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
  verified: boolean;
  suspended: boolean;
  organization_id: string;
  organization_name: string;
  created_at: string;
  last_login_at: string;
}

export interface ZendeskTicket {
  id: number;
  url: string;
  subject: string | null;
  raw_subject?: string | null;
  description: string | null;
  status: string;
  priority: string | null;
  type: "problem" | "incident" | "question" | "task" | null;
  tags: string[];
  via: {
    channel: string;
    source: Record<string, unknown>;
  } | null;
  created_at: string;
  updated_at: string;
  due_at: string | null;
  requester_id: number | null;
  submitter_id: number | null;
  assignee_id: number | null;
  assignee_email?: string | null;
  organization_id: number | null;
  group_id: number | null;
  brand_id: number | null;
  satisfaction_rating: {
    score: string | null;
    comment?: string | null;
    id?: number;
    reason?: string | null;
  } | null;
  custom_fields: Array<{
    id: number;
    value: unknown;
  }>;
  custom_status_id?: number | null;
  allow_attachments?: boolean;
  allow_channelback?: boolean;
  is_public?: boolean;
  has_incidents?: boolean;
  collaborator_ids?: number[];
  follower_ids?: number[];
  email_cc_ids?: number[];
  problem_id?: number | null;
  ticket_form_id?: number | null;
  external_id?: string | null;
  metadata?: Record<string, unknown> | null;
  generated_timestamp?: number;
}

// Response of GET /tickets/show_many (not paginated).
export interface ZendeskTicketsResponse {
  tickets: ZendeskTicket[];
}

// Response of the cursor-based incremental export
// (GET /incremental/tickets/cursor). Pagination fields are top-level; unlike
// standard cursor pagination there is no `meta` or `links` object.
export interface ZendeskIncrementalTicketsResponse {
  tickets: ZendeskTicket[];
  after_url: string | null;
  after_cursor: string | null;
  before_url: string | null;
  before_cursor: string | null;
  end_of_stream: boolean;
}

export interface TicketCSVRow {
  id: number;
  subject: string;
  status: string;
  priority: string;
  type: string;
  request_id: string;
  request_name: string;
  request_email: string;
  assignee_id: string;
  assignee_name: string;
  assignee_email: string;
  created_at: string;
  updated_at: string;
  tags: string;
  custom_fields: string;
  url: string;
}

export interface TicketJSONRecord {
  id: number;
  subject: string | null;
  status: string;
  priority: string | null;
  type: string | null;
  description: string | null;
  requester_id: number | null;
  submitter_id: number | null;
  assignee_id: number | null;
  organization_id: number | null;
  group_id: number | null;
  brand_id: number | null;
  created_at: string;
  updated_at: string;
  due_at: string | null;
  tags: string[];
  satisfaction_rating: {
    score: string | null;
    comment?: string | null;
  } | null;
  custom_fields: Array<{
    id: number;
    value: unknown;
  }>;
  url: string;
}

export interface TicketFailureLog {
  version: 1;
  uuid: string;
  createdAt: string;
  updatedAt: string;
  filters: TicketFilters;
  format: TicketExportFormat;
  cursor: string | null;
  ticketIds: number[];
  executionSummaryId?: string;
}

export interface TicketWriteResult {
  writtenCount: number;
  failedTicketIds: number[];
}

export interface ExecutionSummaryTotals {
  requested: number;
  succeeded: number;
  failed: number;
}

export interface ExecutionSummary {
  version: 1;
  uuid: string;
  mode: ExportMode;
  format?: TicketExportFormat;
  startedAt: string;
  finishedAt: string;
  filters?: TicketFilters;
  outputPath: string;
  failureLogPath?: string;
  archivedFailureLogPath?: string;
  totals: ExecutionSummaryTotals;
}
