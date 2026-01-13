# Design Guidelines: AI Finance Operations Platform

## Design Approach

**Selected Framework:** Modern Fintech Design System (inspired by Ramp, Brex, Mercury) + Material Design patterns

**Rationale:** Enterprise finance application requiring data density, clarity, and trust. The chat-first interaction model needs to coexist with powerful dashboard views and complex workflows.

**Core Principles:**
- Information hierarchy over decoration
- Scannable data tables and status indicators
- Clear approval/action states with visual confidence
- Professional credibility through restraint

---

## Typography

**Font Stack:** Inter (primary UI), JetBrains Mono (monospace for numbers, codes, IDs)

**Hierarchy:**
- Display/Hero: 36px/40px, semibold (dashboard headers, page titles)
- H1: 28px/32px, semibold (section headers)
- H2: 20px/24px, medium (card headers, subsections)
- Body Large: 16px/24px, regular (primary content, chat messages)
- Body: 14px/20px, regular (table content, form labels)
- Small: 12px/16px, medium (metadata, timestamps, status badges)
- Micro: 11px/14px, medium (table headers, captions)

**Number Treatment:** Tabular numbers enabled, monospace for financial figures, IDs, account codes

---

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, 8, 12, 16 (p-2, gap-4, mb-6, mt-8, py-12, px-16)

**Grid System:**
- Dashboard: 12-column responsive grid
- Chat Interface: Fixed 400px sidebar (left), fluid main content
- Tables: Full-width with horizontal scroll when needed
- Forms: Max-width 640px for optimal completion

**Container Strategy:**
- Full-bleed dashboards: max-w-screen-2xl with px-6 md:px-8 lg:px-12
- Content containers: max-w-5xl
- Dialogs/Modals: max-w-2xl (forms), max-w-4xl (data review)

---

## Component Library

### Navigation & Structure
**Top Bar:** Fixed height 64px, org switcher, global search, notifications, user menu, role indicator badge
**Sidebar Navigation:** 240px collapsible, grouped by Finance Admin/AP/AR/Reconciliation/Reports/Settings sections with role-based visibility
**Breadcrumbs:** Show path with document IDs for audit trail context

### Chat Interface (Primary Interaction)
**Chat Sidebar:** 400px fixed width, message thread with user/AI distinction, typing indicators, message timestamps
**Message Cards:** User messages right-aligned with send timestamp, AI responses left-aligned with structured data cards embedded
**Action Confirmations:** Inline approval cards with "Confirm & Post" / "Edit Draft" / "Cancel" buttons, show diff preview for updates
**Quick Replies:** Button grid below AI messages for guided flows (numbered for WhatsApp compatibility)
**Evidence Links:** Inline document chips with icons, clickable to open preview modal

### Data Tables
**Table Structure:** Sticky headers, alternating row hover states, sortable columns with icons, inline action menus (3-dot)
**Dense Mode:** Toggle for power users (reduce row height from 56px to 40px)
**Column Types:** Status badges (pill shape), currency (right-aligned, monospace), dates (formatted with relative time), actions (icon buttons)
**Key Tables:** AP Aging (vendor/amount/days overdue), AR Aging (client/invoice/status), Journal Entries (date/ref/account/debit/credit), Reconciliation Matches (bank line / system record / confidence score)

### Status & Indicators
**Status Badges:** Pill-shaped, 24px height
- Draft, Pending Review, Approved, Posted, Paid, Overdue, Matched, Exception
**Confidence Scores:** Progress bar + percentage (extraction/matching confidence)
**Budget Indicators:** Progress bars with threshold markers at 80%/100%, variance chips showing +/- with direction arrows
**Alert Banners:** Full-width at page top for period locks, close readiness, approval queues

### Forms & Input
**Form Layout:** Stacked labels above inputs, helper text below, validation inline with icons
**Input Types:** Text (single-line), textarea (multi-line), number (monospace), date picker, dropdown select, multi-select with tags, file upload with drag-drop zone
**Document Upload:** Large drop zone (200px height) with file type icons, progress bars, classification results display
**Approval Workflows:** Stepper component showing Draft → Review → Approve → Post with current stage highlighted

### Cards & Panels
**Dashboard Cards:** 4-6 cards per row (responsive), 200px min height, title + metric + trend/comparison + mini chart
**Document Cards:** Thumbnail preview (left), metadata (right), classification badge, confidence score, action menu
**Invoice/Bill Preview:** Header section (parties, amounts, dates), line items table, footer (totals, taxes), attachment list
**Exception Cards:** Warning icon, issue description, suggested actions, assign/resolve buttons

### Modals & Overlays
**Review Dialogs:** Side-by-side view for reconciliation (bank statement left, system records right, match controls center)
**Document Viewer:** Full-screen modal with zoom controls, rotation, page navigation for multi-page PDFs
**Approval Modal:** Document preview top, approval form bottom, role/threshold info, comment field, approve/reject/request changes

### Reports & Statements
**Financial Statement View:** Report header (period, version, generated date), expandable account hierarchy, drill-down links, export buttons (PDF/Excel)
**Trial Balance:** Two-column (Debit/Credit) with monospace alignment, subtotals, grand totals highlighted
**Aging Reports:** Grouped by time buckets (Current, 1-30, 31-60, 61-90, 90+), totals per bucket

### Close & Compliance
**Close Checklist:** Task list with assignee avatars, due dates, status icons, evidence attachment counts, dependency indicators
**Compliance Calendar:** Month view with due date markers, status badges, evidence links
**Evidence Panel:** Document gallery with tags, upload date, uploaded by, access log

---

## Interaction Patterns

**Chat Flow:** User types → AI processes (typing indicator) → AI presents structured action with data → User reviews → Confirms/edits → Success confirmation with audit reference
**Table Actions:** Row hover reveals action buttons, bulk select with checkbox column for batch operations
**Reconciliation:** Drag-and-drop matching (bank line to system record), confidence-based auto-suggestions, split allocation interface
**Approval:** One-click approve for trusted items, modal review for thresholds/exceptions, comment required for rejections
**Period Lock:** Warning dialog before closing period, show impact (what will be locked), require admin confirmation

---

## Images

**Dashboard Hero (Optional):** No large hero image. Finance dashboards are data-first.
**Empty States:** Simple illustrations (200x200px) for empty tables/lists - document icon for no bills, clock for no pending approvals, checkmark for reconciliation complete
**Document Thumbnails:** 80x80px preview tiles in lists, expandable to full viewer
**Profile/Org Logos:** 40x40px circular avatars in navigation and message threads