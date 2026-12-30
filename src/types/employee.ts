import type { UserRole } from "@/types/database";

export type EmployeeAttendanceStatus = "present" | "half_day" | "absent" | "holiday" | "leave";
export type LeaveType = "casual" | "sick" | "other";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type VerificationStatus = "pending" | "verified" | "rejected";
export type DprStatus = "submitted" | "reviewed" | "needs_revision";
export type TaPaymentStatus = "pending" | "paid";

export interface EmployeeProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  designation: string;
  employee_code: string;
  department: string;
  joining_date: string;
  blood_group: string;
  emergency_contact: string;
  address: string;
  avatar_url: string;
  is_active: boolean;
}

export interface EmployeeAttendanceRecord {
  id: string;
  employee_id: string;
  attendance_date: string;
  status: EmployeeAttendanceStatus;
  check_in_time: string;
  check_out_time: string;
  remarks: string;
}

export interface EmployeeLeaveBalance {
  id: string;
  employee_id: string;
  year: number;
  casual_total: number;
  casual_used: number;
  sick_total: number;
  sick_used: number;
  other_total: number;
  other_used: number;
}

export interface EmployeeLeaveRequest {
  id: string;
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: ApprovalStatus;
  admin_remarks: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface EmployeeHoliday {
  id: string;
  title: string;
  holiday_date: string;
  category: "holiday" | "event" | "important";
  description: string;
  is_published: boolean;
}

export interface EmployeeSalarySlip {
  id: string;
  employee_id: string;
  salary_year: number;
  salary_month: number;
  basic_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  payment_date: string | null;
  payment_status: "paid" | "pending" | "hold";
  pdf_path: string;
  notes: string;
}

export interface EmployeeOnboardingRecord {
  id: string;
  employee_id: string;
  joining_date: string;
  department: string;
  reporting_manager: string;
  bank_name: string;
  bank_account_last4: string;
  ifsc_code: string;
  id_proof_type: string;
  id_proof_last4: string;
  photo_path: string;
  id_proof_path: string;
  notes: string;
  verification_status: VerificationStatus;
  admin_remarks: string;
  verified_at: string | null;
}

export interface EmployeeTravelPlan {
  id: string;
  employee_id: string;
  destination: string;
  start_date: string;
  end_date: string;
  purpose: string;
  estimated_cost: number;
  status: ApprovalStatus;
  admin_remarks: string;
  created_at: string;
}

export interface EmployeeDocument {
  id: string;
  employee_id: string;
  doc_type: string;
  title: string;
  file_path: string;
  mime_type: string;
  verification_status: VerificationStatus;
  admin_remarks: string;
  created_at: string;
}

export interface EmployeeDpr {
  id: string;
  employee_id: string;
  report_date: string;
  title: string;
  work_description: string;
  progress_percent: number;
  photo_path: string;
  status: DprStatus;
  admin_remarks: string;
  created_at: string;
}

export interface EmployeeTaClaim {
  id: string;
  employee_id: string;
  travel_plan_id: string | null;
  claim_date: string;
  route_details: string;
  expense_details: string;
  amount: number;
  bill_path: string;
  approval_status: ApprovalStatus;
  payment_status: TaPaymentStatus;
  admin_remarks: string;
  created_at: string;
}

export interface EmployeeNotification {
  id: string;
  recipient_id: string;
  title: string;
  body: string;
  module: string;
  is_read: boolean;
  created_at: string;
}

export interface EmployeeDashboardBundle {
  profile: EmployeeProfile;
  attendance: EmployeeAttendanceRecord[];
  leaveBalance: EmployeeLeaveBalance;
  leaves: EmployeeLeaveRequest[];
  holidays: EmployeeHoliday[];
  salarySlips: EmployeeSalarySlip[];
  onboarding: EmployeeOnboardingRecord | null;
  travelPlans: EmployeeTravelPlan[];
  documents: EmployeeDocument[];
  dprs: EmployeeDpr[];
  taClaims: EmployeeTaClaim[];
  notifications: EmployeeNotification[];
}
