export type Role = "patient" | "operator" | "admin";

export type DoctorStatus = "pending" | "approved" | "rejected" | "suspended";

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "In-Progress"
  | "Completed"
  | "Cancelled";

export type PaymentStatus = "Unpaid" | "Pending" | "Paid" | "Failed" | "Cancelled" | "Refunded";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  image?: string;
  doctorId?: string | null;
  doctorStatus?: DoctorStatus | null;
}

export interface UserDTO {
  _id: string;
  name: string;
  email: string;
  role: Role;
  image?: string;
  phone?: string;
  city?: string;
  address?: string;
  bio?: string;
  isActive?: boolean;
  createdAt?: string;
}

export interface DoctorDTO {
  _id: string;
  user: string;
  name: string;
  email?: string;
  image?: string;
  department: string;
  specialty: string;
  qualifications: string;
  experienceYears: number;
  fee: number;
  bio: string;
  clinicName: string;
  location: string;
  address: string;
  languages: string[];
  rating: number;
  reviewCount: number;
  verified: boolean;
  status: DoctorStatus;
  licenseNumber: string;
  licenseDocument?: string;
  certificateUrl?: string;
  rejectionReason?: string;
  totalConsultations: number;
  nextAvailable?: SlotDTO | null;
  createdAt?: string;
}

export interface SlotDTO {
  _id: string;
  doctor: string;
  doctorName: string;
  department: string;
  clinicName: string;
  date: string;
  startTime: string;
  endTime: string;
  fee: number;
  mode: "In-Person" | "Online";
  isBooked: boolean;
  appointment?: string | null;
}

export interface Medicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface Prescription {
  diagnosis: string;
  medicines: Medicine[];
  advice?: string;
  followUpDate?: string;
  issuedAt?: string;
}

export interface AppointmentDTO {
  _id: string;
  patient: string;
  patientName: string;
  patientEmail?: string;
  patientPhone?: string;
  doctor: string;
  doctorName: string;
  doctorImage?: string;
  doctorUser?: string;
  department: string;
  clinicName: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: "In-Person" | "Online";
  fee: number;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  paymentGateway?: string;
  symptoms?: string;
  attendance?: "Pending" | "Present" | "Absent";
  prescription?: Prescription | null;
  consultationNotes?: string;
  notesAttachment?: { name: string; url: string } | null;
  cancellationReason?: string;
  reviewed?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentDTO {
  _id: string;
  appointment: string;
  patient: string;
  doctor: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  gateway: "sandbox" | "sslcommerz" | "stripe";
  transactionId: string;
  bookingRef: string;
  tranId?: string;
  valId?: string;
  gatewayPageUrl?: string;
  bankName?: string;
  cardType?: string;
  paidAt?: string;
  createdAt?: string;
  appointmentInfo?: {
    doctorName?: string;
    patientName?: string;
    department?: string;
    date?: string;
    startTime?: string;
    mode?: string;
  };
}

export interface DepartmentDTO {
  _id: string;
  name: string;
  slug: string;
  icon: string;
  tagline: string;
  description: string;
  color: string;
  doctorCount?: number;
  fromFee?: number | null;
  avgRating?: number | null;
}

export interface ReviewDTO {
  _id: string;
  patient: string;
  patientName: string;
  patientImage?: string;
  doctor: string;
  rating: number;
  comment: string;
  createdAt?: string;
}

export interface ContactTicketDTO {
  _id: string;
  ticketId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "open" | "resolved";
  createdAt?: string;
}

export interface MonthlyPoint {
  month: string;
  label: string;
  appointments: number;
  revenue: number;
}

export interface OperatorAnalytics {
  totalAppointments: number;
  totalRevenue: number;
  completedAppointments: number;
  upcomingAppointments: number;
  uniquePatients: number;
  avgRating: number;
  reviewCount: number;
  monthly: MonthlyPoint[];
  statusBreakdown: { status: string; count: number }[];
  topDepartments?: { department: string; count: number }[];
}

export interface AdminAnalytics {
  totalRevenue: number;
  totalUsers: number;
  totalPatients: number;
  totalDoctors: number;
  activeAppointments: number;
  completedAppointments: number;
  pendingVerifications: number;
  avgRating: number;
  monthly: MonthlyPoint[];
  topSpecialties: { department: string; appointments: number; revenue: number }[];
  recentPayments: PaymentDTO[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
