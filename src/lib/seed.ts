import bcrypt from "bcryptjs";
import { User } from "@/models/User";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Department } from "@/models/Department";
import { Slot } from "@/models/Slot";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { Review } from "@/models/Review";
import { ContactMessage } from "@/models/ContactMessage";
import { Wishlist } from "@/models/Wishlist";
import { addDaysISO, todayISO, timeToMinutes } from "@/lib/utils";

export const DEMO_ACCOUNTS = {
  admin: { email: "admin@caresync.health", password: "Admin@123" },
  operator: { email: "ayesha.rahman@caresync.health", password: "Doctor@123" },
  patient: { email: "patient@caresync.health", password: "Patient@123" },
};

const DEPARTMENTS = [
  {
    name: "Cardiology",
    slug: "cardiology",
    icon: "HeartPulse",
    tagline: "Heart & vascular care",
    description:
      "Comprehensive cardiac evaluation, echocardiography, hypertension management and interventional cardiology consultations.",
    color: "rose",
    order: 1,
  },
  {
    name: "Neurology",
    slug: "neurology",
    icon: "Brain",
    tagline: "Brain, spine & nerves",
    description:
      "Expert care for migraine, epilepsy, stroke recovery, movement disorders and other neurological conditions.",
    color: "violet",
    order: 2,
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    icon: "Baby",
    tagline: "Care for growing children",
    description:
      "Newborn screening, growth monitoring, vaccination guidance and treatment for childhood illnesses and allergies.",
    color: "amber",
    order: 3,
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    icon: "Sparkles",
    tagline: "Skin, hair & nails",
    description:
      "Medical and cosmetic dermatology for acne, eczema, pigmentation, hair loss and chronic skin conditions.",
    color: "teal",
    order: 4,
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    icon: "Bone",
    tagline: "Bones, joints & mobility",
    description:
      "Joint replacement, sports injuries, spine care and fracture rehabilitation guided by orthopedic surgeons.",
    color: "sky",
    order: 5,
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    icon: "Stethoscope",
    tagline: "Everyday health & wellness",
    description:
      "Preventive health checks, diabetes and thyroid management, fever clinics and internal medicine consultations.",
    color: "emerald",
    order: 6,
  },
];

type SeedDoctor = {
  name: string;
  email: string;
  image: string;
  department: string;
  specialty: string;
  qualifications: string;
  experienceYears: number;
  fee: number;
  clinicName: string;
  location: string;
  address: string;
  bio: string;
  rating: number;
  reviewCount: number;
  totalConsultations: number;
  verified: boolean;
  status: "pending" | "approved" | "rejected" | "suspended";
  licenseNumber: string;
  licenseDocument?: string;
  rejectionReason?: string;
};

const DOCTORS: SeedDoctor[] = [
  {
    name: "Dr. Ayesha Rahman",
    email: "ayesha.rahman@caresync.health",
    image: "https://randomuser.me/api/portraits/women/44.jpg",
    department: "Cardiology",
    specialty: "Interventional Cardiology",
    qualifications: "MBBS, FCPS (Cardiology), MD (Cardiology)",
    experienceYears: 12,
    fee: 1200,
    clinicName: "Lakeshore Cardiac Centre",
    location: "Dhaka",
    address: "House 12, Road 7, Gulshan-2, Dhaka 1212",
    bio: "Dr. Ayesha Rahman is an interventional cardiologist with 12 years of experience treating coronary artery disease, hypertension and heart failure. She leads the preventive cardiology clinic at Lakeshore Cardiac Centre and has performed over 900 angiographic procedures.",
    rating: 4.9,
    reviewCount: 214,
    totalConsultations: 1840,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-48219",
  },
  {
    name: "Dr. Imran Hossain",
    email: "imran.hossain@caresync.health",
    image: "https://randomuser.me/api/portraits/men/32.jpg",
    department: "Neurology",
    specialty: "Stroke & Epilepsy",
    qualifications: "MBBS, FCPS (Neurology), MRCP (UK)",
    experienceYears: 15,
    fee: 1500,
    clinicName: "Neuron Health Institute",
    location: "Dhaka",
    address: "Road 9/A, Dhanmondi, Dhaka 1209",
    bio: "Dr. Imran Hossain specialises in stroke prevention, epilepsy management and neuro-critical care. He is a fellow of the Royal College of Physicians (UK) and runs a dedicated epilepsy follow-up clinic every Thursday.",
    rating: 4.8,
    reviewCount: 187,
    totalConsultations: 2100,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-39541",
  },
  {
    name: "Dr. Nusrat Jahan",
    email: "nusrat.jahan@caresync.health",
    image: "https://randomuser.me/api/portraits/women/68.jpg",
    department: "Pediatrics",
    specialty: "Neonatology & Child Nutrition",
    qualifications: "MBBS, FCPS (Pediatrics), DCH",
    experienceYears: 9,
    fee: 900,
    clinicName: "Shishu Care Clinic",
    location: "Dhaka",
    address: "Sector 4, Uttara, Dhaka 1230",
    bio: "Dr. Nusrat Jahan provides compassionate care for newborns, infants and adolescents. Her special interests include preterm follow-up, childhood nutrition and developmental screening.",
    rating: 4.9,
    reviewCount: 176,
    totalConsultations: 1520,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-51782",
  },
  {
    name: "Dr. Tanvir Ahmed",
    email: "tanvir.ahmed@caresync.health",
    image: "https://randomuser.me/api/portraits/men/75.jpg",
    department: "Dermatology",
    specialty: "Clinical & Cosmetic Dermatology",
    qualifications: "MBBS, DDV, FCPS (Dermatology)",
    experienceYears: 8,
    fee: 800,
    clinicName: "SkinLab Dermatology",
    location: "Chattogram",
    address: "2nd Floor, Nasirabad Tower, Chattogram 4000",
    bio: "Dr. Tanvir Ahmed treats chronic acne, eczema, psoriasis and pigmentation disorders. He combines evidence-based medical dermatology with carefully selected cosmetic procedures.",
    rating: 4.7,
    reviewCount: 132,
    totalConsultations: 980,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-60218",
  },
  {
    name: "Dr. Farhana Akter",
    email: "farhana.akter@caresync.health",
    image: "https://randomuser.me/api/portraits/women/12.jpg",
    department: "Orthopedics",
    specialty: "Joint Replacement & Sports Injury",
    qualifications: "MBBS, MS (Orthopedics), AO Fellow (Switzerland)",
    experienceYears: 11,
    fee: 1100,
    clinicName: "Bone & Joint Specialists",
    location: "Dhaka",
    address: "Plot 6, Mirpur-10 Circle, Dhaka 1216",
    bio: "Dr. Farhana Akter is an orthopedic surgeon focused on minimally invasive joint replacement and sports injury rehabilitation. She has completed an AO fellowship in trauma and arthroplasty.",
    rating: 4.8,
    reviewCount: 143,
    totalConsultations: 1210,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-44108",
  },
  {
    name: "Dr. Rafiqul Islam",
    email: "rafiqul.islam@caresync.health",
    image: "https://randomuser.me/api/portraits/men/11.jpg",
    department: "General Medicine",
    specialty: "Internal Medicine & Diabetes Care",
    qualifications: "MBBS, FCPS (Medicine), MD (Internal Medicine)",
    experienceYears: 18,
    fee: 600,
    clinicName: "Green Life Polyclinic",
    location: "Sylhet",
    address: "Zindabazar Point, Sylhet 3100",
    bio: "Dr. Rafiqul Islam has 18 years of internal medicine experience with a focus on diabetes, thyroid disorders and preventive health screening. He believes in clear explanations and long-term lifestyle planning.",
    rating: 4.6,
    reviewCount: 208,
    totalConsultations: 2650,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-28117",
  },
  {
    name: "Dr. Sadia Karim",
    email: "sadia.karim@caresync.health",
    image: "https://randomuser.me/api/portraits/women/32.jpg",
    department: "Cardiology",
    specialty: "Non-Invasive Cardiology & Echocardiography",
    qualifications: "MBBS, FCPS (Cardiology)",
    experienceYears: 7,
    fee: 1000,
    clinicName: "HeartFirst Clinic",
    location: "Chattogram",
    address: "Agrabad C/A, Chattogram 4100",
    bio: "Dr. Sadia Karim specialises in echocardiography, stress testing and preventive heart care for young adults. She also counsels patients on cholesterol and blood pressure management.",
    rating: 4.7,
    reviewCount: 96,
    totalConsultations: 720,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-63902",
  },
  {
    name: "Dr. Mahbub Alam",
    email: "mahbub.alam@caresync.health",
    image: "https://randomuser.me/api/portraits/men/54.jpg",
    department: "Neurology",
    specialty: "Headache & Movement Disorders",
    qualifications: "MBBS, FCPS (Neurology), Fellowship in Movement Disorders",
    experienceYears: 13,
    fee: 1400,
    clinicName: "NeuroCare BD",
    location: "Dhaka",
    address: "House 44, Road 11, Banani, Dhaka 1213",
    bio: "Dr. Mahbub Alam runs a dedicated headache clinic and manages Parkinson's disease, tremors and other movement disorders. He is known for detailed, unhurried consultations.",
    rating: 4.7,
    reviewCount: 118,
    totalConsultations: 1340,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-37064",
  },
  {
    name: "Dr. Farzana Yasmin",
    email: "farzana.yasmin@caresync.health",
    image: "https://randomuser.me/api/portraits/women/65.jpg",
    department: "Pediatrics",
    specialty: "Pediatric Allergy & Asthma",
    qualifications: "MBBS, FCPS (Pediatrics)",
    experienceYears: 6,
    fee: 750,
    clinicName: "Child Health Hub",
    location: "Rajshahi",
    address: "Shaheb Bazar Road, Rajshahi 6100",
    bio: "Dr. Farzana Yasmin helps families manage childhood asthma, food allergies and recurrent infections. She emphasises parent education and safe, step-wise treatment plans.",
    rating: 4.5,
    reviewCount: 74,
    totalConsultations: 610,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-71540",
  },
  {
    name: "Dr. Asif Chowdhury",
    email: "asif.chowdhury@caresync.health",
    image: "https://randomuser.me/api/portraits/men/85.jpg",
    department: "Dermatology",
    specialty: "Hair & Scalp Disorders",
    qualifications: "MBBS, DDV, Fellowship in Trichology",
    experienceYears: 10,
    fee: 950,
    clinicName: "DermaPoint",
    location: "Dhaka",
    address: "Bashundhara City Medical Wing, Panthapath, Dhaka 1215",
    bio: "Dr. Asif Chowdhury is a trichology-trained dermatologist treating pattern hair loss, alopecia areata and scalp psoriasis with medically supervised regimens.",
    rating: 4.8,
    reviewCount: 155,
    totalConsultations: 1130,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-49871",
  },
  {
    name: "Dr. Shirin Sultana",
    email: "shirin.sultana@caresync.health",
    image: "https://randomuser.me/api/portraits/women/90.jpg",
    department: "Orthopedics",
    specialty: "Spine & Trauma Surgery",
    qualifications: "MBBS, MS (Orthopedics)",
    experienceYears: 14,
    fee: 1300,
    clinicName: "OrthoPlus Centre",
    location: "Khulna",
    address: "Sonadanga Residential Area, Khulna 9100",
    bio: "Dr. Shirin Sultana is an orthopedic surgeon specialising in spinal decompression, disc surgery and complex trauma reconstruction. She also leads the osteoporosis awareness programme in Khulna.",
    rating: 4.6,
    reviewCount: 89,
    totalConsultations: 1450,
    verified: true,
    status: "approved",
    licenseNumber: "BMDC-A-33427",
  },
  {
    name: "Dr. Kamrul Hasan",
    email: "kamrul.hasan@caresync.health",
    image: "https://randomuser.me/api/portraits/men/23.jpg",
    department: "General Medicine",
    specialty: "Preventive Care & Infectious Diseases",
    qualifications: "MBBS, FCPS (Medicine)",
    experienceYears: 5,
    fee: 500,
    clinicName: "CareFirst Clinic",
    location: "Barishal",
    address: "Band Road, Barishal 8200",
    bio: "Dr. Kamrul Hasan provides general medicine consultations with a focus on fever of unknown origin, dengue and seasonal infections. He is currently completing his fellowship in infectious diseases.",
    rating: 0,
    reviewCount: 0,
    totalConsultations: 0,
    verified: false,
    status: "pending",
    licenseNumber: "BMDC-A-77310",
    licenseDocument: "/documents/license-kamrul-hasan.svg",
  },
  {
    name: "Dr. Mehedi Hasan",
    email: "mehedi.hasan@caresync.health",
    image: "https://randomuser.me/api/portraits/men/45.jpg",
    department: "Cardiology",
    specialty: "Heart Failure & Preventive Cardiology",
    qualifications: "MBBS, MD (Cardiology)",
    experienceYears: 9,
    fee: 1150,
    clinicName: "National Heart Care",
    location: "Dhaka",
    address: "Mohakhali DOHS, Dhaka 1206",
    bio: "Dr. Mehedi Hasan focuses on heart failure management, cardiac rehabilitation and preventive cardiology for patients with a family history of heart disease.",
    rating: 0,
    reviewCount: 0,
    totalConsultations: 0,
    verified: false,
    status: "pending",
    licenseNumber: "BMDC-A-68224",
    licenseDocument: "/documents/license-mehedi-hasan.svg",
  },
  {
    name: "Dr. Rezaul Karim",
    email: "rezaul.karim@caresync.health",
    image: "https://randomuser.me/api/portraits/men/66.jpg",
    department: "Neurology",
    specialty: "Neuro-Rehabilitation",
    qualifications: "MBBS, FCPS (Neurology)",
    experienceYears: 16,
    fee: 1350,
    clinicName: "City Neuro Centre",
    location: "Dhaka",
    address: "Shyamoli Ring Road, Dhaka 1207",
    bio: "Dr. Rezaul Karim supports recovery after stroke and traumatic brain injury through structured neuro-rehabilitation plans. His account is currently under review following a patient complaint.",
    rating: 4.4,
    reviewCount: 61,
    totalConsultations: 1980,
    verified: true,
    status: "suspended",
    licenseNumber: "BMDC-A-25663",
    rejectionReason: "Temporarily suspended pending review of a patient complaint.",
  },
];

const EXTRA_PATIENTS = [
  { name: "Fatima Akter", email: "fatima.akter@example.com", image: "https://randomuser.me/api/portraits/women/26.jpg", city: "Dhaka", phone: "+880 1711 204 556" },
  { name: "Sabrina Islam", email: "sabrina.islam@example.com", image: "https://randomuser.me/api/portraits/women/57.jpg", city: "Chattogram", phone: "+880 1813 662 109" },
  { name: "Hasan Mahmud", email: "hasan.mahmud@example.com", image: "https://randomuser.me/api/portraits/men/18.jpg", city: "Sylhet", phone: "+880 1912 441 873" },
  { name: "Rima Das", email: "rima.das@example.com", image: "https://randomuser.me/api/portraits/women/8.jpg", city: "Khulna", phone: "+880 1614 885 230" },
  { name: "Tanjila Rahman", email: "tanjila.rahman@example.com", image: "https://randomuser.me/api/portraits/women/73.jpg", city: "Rajshahi", phone: "+880 1515 309 674" },
];

const TIME_GRID = ["09:00", "10:30", "12:00", "16:00", "17:30", "19:00"];
const MODES = ["In-Person", "Online"] as const;

function plusMinutes(time: string, minutes: number): string {
  const total = timeToMinutes(time) + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

let seedPromise: Promise<void> | null = null;

export async function seedDatabase(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((error) => {
    seedPromise = null;
    throw error;
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existing = await User.estimatedDocumentCount();
  if (existing > 0) return;

  console.info("[caresync] Seeding demo data…");

  await Department.insertMany(DEPARTMENTS);

  const adminPassword = await bcrypt.hash(DEMO_ACCOUNTS.admin.password, 10);
  const doctorPassword = await bcrypt.hash(DEMO_ACCOUNTS.operator.password, 10);
  const patientPassword = await bcrypt.hash(DEMO_ACCOUNTS.patient.password, 10);

  const admin = await User.create({
    name: "Shahriar Kabir",
    email: DEMO_ACCOUNTS.admin.email,
    passwordHash: adminPassword,
    role: "admin",
    image: "https://randomuser.me/api/portraits/men/41.jpg",
    phone: "+880 1700 112 233",
    city: "Dhaka",
    bio: "Platform administrator at CareSync. Oversees specialist verification, clinical standards and payment integrity.",
  });

  const demoPatient = await User.create({
    name: "Rahim Uddin",
    email: DEMO_ACCOUNTS.patient.email,
    passwordHash: patientPassword,
    role: "patient",
    image: "https://randomuser.me/api/portraits/men/62.jpg",
    phone: "+880 1712 889 340",
    city: "Dhaka",
    address: "Flat 5B, Road 3, Dhanmondi, Dhaka",
    bio: "Software engineer and father of two. Uses CareSync to keep family consultations and prescriptions in one place.",
  });

  const extraPatients = await User.insertMany(
    EXTRA_PATIENTS.map((p) => ({
      ...p,
      passwordHash: patientPassword,
      role: "patient",
      address: `${p.city}, Bangladesh`,
    }))
  );

  const doctorDocs: any[] = [];
  for (const d of DOCTORS) {
    const user = await User.create({
      name: d.name,
      email: d.email,
      passwordHash: doctorPassword,
      role: "operator",
      image: d.image,
      phone: "+880 17" + String(10000000 + DOCTORS.indexOf(d) * 137).slice(0, 8),
      city: d.location,
      address: d.address,
      bio: d.bio,
    });
    const profile = await DoctorProfile.create({
      user: user._id,
      name: d.name,
      email: d.email,
      image: d.image,
      department: d.department,
      specialty: d.specialty,
      qualifications: d.qualifications,
      experienceYears: d.experienceYears,
      fee: d.fee,
      bio: d.bio,
      clinicName: d.clinicName,
      location: d.location,
      address: d.address,
      languages: ["English", "Bangla"],
      rating: d.rating,
      reviewCount: d.reviewCount,
      verified: d.verified,
      status: d.status,
      licenseNumber: d.licenseNumber,
      licenseDocument: d.licenseDocument || "",
      certificateUrl: d.licenseDocument || "",
      rejectionReason: d.rejectionReason || "",
      totalConsultations: d.totalConsultations,
    });
    doctorDocs.push({ ...d, user, profile });
  }

  const approved = doctorDocs.filter((d) => d.status === "approved");
  const findDoctor = (name: string) => doctorDocs.find((d) => d.name === name)!;

  const allPatients = [demoPatient, ...extraPatients];

  // ---- Past + upcoming appointments for the demo patient --------------------
  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Ayesha Rahman"),
    date: addDaysISO(-45),
    start: "10:30",
    mode: "In-Person",
    status: "Completed",
    paymentStatus: "Paid",
    gateway: "sslcommerz",
    symptoms:
      "Chest tightness after climbing stairs and occasional palpitations over the last three weeks. Family history of coronary artery disease.",
    notes:
      "ECG showed normal sinus rhythm. Lipid profile borderline high. Started lifestyle modification and low-dose statin; review in 8 weeks.",
    prescription: {
      diagnosis: "Stable angina with borderline hyperlipidaemia",
      medicines: [
        { name: "Atorvastatin 10 mg", dosage: "1 tablet", frequency: "Once daily at night", duration: "8 weeks", instructions: "Take after dinner" },
        { name: "Aspirin 75 mg", dosage: "1 tablet", frequency: "Once daily after lunch", duration: "8 weeks", instructions: "Report any black stool or unusual bruising" },
      ],
      advice: "30 minutes brisk walking five days a week. Reduce fried food and salt. Repeat lipid profile before follow-up.",
      followUpDate: addDaysISO(11),
      issuedAt: addDaysISO(-45),
    },
    review: { rating: 5, comment: "Dr. Ayesha explained every test result in detail and never rushed the consultation. The follow-up plan was clear and practical." },
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Rafiqul Islam"),
    date: addDaysISO(-18),
    start: "09:00",
    mode: "Online",
    status: "Completed",
    paymentStatus: "Paid",
    gateway: "sslcommerz",
    symptoms: "Persistent fatigue, increased thirst and frequent urination for two weeks. Fasting glucose 7.8 mmol/L at a local lab.",
    notes: "HbA1c 7.1%. Counselled on portion control and started metformin 500 mg with breakfast. Review in 3 months with repeat HbA1c.",
    prescription: {
      diagnosis: "Type 2 diabetes mellitus, newly diagnosed",
      medicines: [
        { name: "Metformin 500 mg", dosage: "1 tablet", frequency: "Once daily with breakfast", duration: "90 days", instructions: "Take with food to reduce stomach upset" },
      ],
      advice: "Monitor fasting glucose twice weekly. Aim for 150 minutes of moderate exercise per week. Book a dietitian review.",
      followUpDate: addDaysISO(72),
      issuedAt: addDaysISO(-18),
    },
    review: { rating: 4, comment: "Very thorough online consultation. The connection dropped once but the doctor called back and completed the review." },
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Tanvir Ahmed"),
    date: addDaysISO(-7),
    start: "16:00",
    mode: "In-Person",
    status: "Completed",
    paymentStatus: "Paid",
    gateway: "sandbox",
    symptoms: "Recurring itchy rash on both forearms after using a new detergent. No fever.",
    notes: "Contact dermatitis confirmed on examination. Advised hypoallergenic detergent and a short topical steroid course.",
    prescription: {
      diagnosis: "Contact dermatitis (detergent sensitivity)",
      medicines: [
        { name: "Mometasone furoate 0.1% cream", dosage: "Thin layer", frequency: "Twice daily", duration: "10 days", instructions: "Apply only on affected areas" },
        { name: "Cetirizine 10 mg", dosage: "1 tablet", frequency: "Once daily at night", duration: "7 days", instructions: "May cause mild drowsiness" },
      ],
      advice: "Switch to fragrance-free detergent and moisturise twice daily. Return if the rash spreads or weeps.",
      followUpDate: "",
      issuedAt: addDaysISO(-7),
    },
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Sadia Karim"),
    date: addDaysISO(-3),
    start: "18:00",
    mode: "Online",
    status: "Cancelled",
    paymentStatus: "Refunded",
    gateway: "sslcommerz",
    symptoms: "Requested a second opinion on echocardiography report.",
    cancellationReason: "Specialist had an emergency procedure; CareSync refunded the consultation fee automatically.",
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Imran Hossain"),
    date: addDaysISO(2),
    start: "11:00",
    mode: "In-Person",
    status: "Confirmed",
    paymentStatus: "Paid",
    gateway: "sslcommerz",
    symptoms:
      "Recurring migraine with visual aura, about four episodes per month. Sumatriptan helps but episodes are becoming more frequent.",
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Nusrat Jahan"),
    date: addDaysISO(4),
    start: "17:30",
    mode: "Online",
    status: "Confirmed",
    paymentStatus: "Paid",
    gateway: "sandbox",
    symptoms:
      "Consultation for my 4-year-old daughter: poor appetite, mild iron deficiency noted in a recent school health check.",
  });

  await createAppointment({
    patient: demoPatient,
    doctor: findDoctor("Dr. Farhana Akter"),
    date: addDaysISO(6),
    start: "10:30",
    mode: "In-Person",
    status: "Pending",
    paymentStatus: "Unpaid",
    gateway: "sandbox",
    symptoms: "Lower back pain radiating to the left leg for six weeks, worse after sitting for long hours.",
  });

  // ---- Additional history so operator & admin analytics look real ----------
  const history: Array<{
    patient: any;
    doctor: string;
    day: number;
    start: string;
    status: "Completed" | "Cancelled" | "Confirmed" | "In-Progress";
    paymentStatus: "Paid" | "Refunded" | "Unpaid";
    review?: { rating: number; comment: string };
    symptoms: string;
  }> = [
    { patient: extraPatients[0], doctor: "Dr. Ayesha Rahman", day: -62, start: "12:00", status: "Completed", paymentStatus: "Paid", symptoms: "Palpitations during pregnancy follow-up, referred by obstetrician.", review: { rating: 5, comment: "Extremely reassuring and careful. She coordinated directly with my gynaecologist." } },
    { patient: extraPatients[1], doctor: "Dr. Ayesha Rahman", day: -34, start: "09:00", status: "Completed", paymentStatus: "Paid", symptoms: "High blood pressure readings at home, headaches in the morning.", review: { rating: 5, comment: "Blood pressure is finally under control after years. Very grateful." } },
    { patient: extraPatients[2], doctor: "Dr. Ayesha Rahman", day: -12, start: "16:00", status: "Completed", paymentStatus: "Paid", symptoms: "Post-COVID breathlessness on exertion.", review: { rating: 4, comment: "Helpful advice and a clear cardiac rehab plan." } },
    { patient: extraPatients[3], doctor: "Dr. Ayesha Rahman", day: 3, start: "09:00", status: "Confirmed", paymentStatus: "Paid", symptoms: "Annual heart check with family history of early heart attack." },
    { patient: extraPatients[4], doctor: "Dr. Ayesha Rahman", day: 5, start: "19:00", status: "Confirmed", paymentStatus: "Paid", symptoms: "Echocardiography review after a recent hospital admission." },
    { patient: extraPatients[1], doctor: "Dr. Imran Hossain", day: -25, start: "10:30", status: "Completed", paymentStatus: "Paid", symptoms: "Seizure follow-up, medication adherence review.", review: { rating: 5, comment: "Detailed explanation of seizure triggers and a safer medication schedule." } },
    { patient: extraPatients[2], doctor: "Dr. Imran Hossain", day: -9, start: "12:00", status: "Completed", paymentStatus: "Paid", symptoms: "Numbness in the right hand with neck pain.", review: { rating: 4, comment: "Good consultation, though the clinic was running 20 minutes late." } },
    { patient: extraPatients[0], doctor: "Dr. Nusrat Jahan", day: -40, start: "17:30", status: "Completed", paymentStatus: "Paid", symptoms: "Six-month-old with feeding difficulties and slow weight gain.", review: { rating: 5, comment: "So patient with our baby. The feeding plan worked within a week." } },
    { patient: extraPatients[3], doctor: "Dr. Tanvir Ahmed", day: -21, start: "10:30", status: "Completed", paymentStatus: "Paid", symptoms: "Severe acne flare with scarring on the cheeks.", review: { rating: 4, comment: "Realistic expectations explained. Skin is improving after six weeks." } },
    { patient: extraPatients[4], doctor: "Dr. Farhana Akter", day: -16, start: "16:00", status: "Completed", paymentStatus: "Paid", symptoms: "Knee pain after a fall while jogging.", review: { rating: 5, comment: "Accurate diagnosis and a rehab plan I could actually follow." } },
    { patient: extraPatients[2], doctor: "Dr. Rafiqul Islam", day: -30, start: "09:00", status: "Completed", paymentStatus: "Paid", symptoms: "Thyroid swelling and unexplained weight gain.", review: { rating: 5, comment: "Kind, knowledgeable and very clear about the treatment plan." } },
    { patient: extraPatients[0], doctor: "Dr. Asif Chowdhury", day: -8, start: "19:00", status: "Completed", paymentStatus: "Paid", symptoms: "Hair thinning at the crown for the last year.", review: { rating: 4, comment: "Evidence-based advice instead of expensive products. Appreciated that." } },
    { patient: extraPatients[1], doctor: "Dr. Shirin Sultana", day: -5, start: "12:00", status: "Completed", paymentStatus: "Paid", symptoms: "Chronic lower back pain with morning stiffness.", review: { rating: 5, comment: "The physiotherapy referral and posture guidance made a real difference." } },
    { patient: extraPatients[3], doctor: "Dr. Mahbub Alam", day: 1, start: "10:30", status: "Confirmed", paymentStatus: "Paid", symptoms: "Tremor in both hands, worsening over six months." },
    { patient: extraPatients[4], doctor: "Dr. Farzana Yasmin", day: 2, start: "12:00", status: "Confirmed", paymentStatus: "Paid", symptoms: "Recurrent wheezing in a 7-year-old, worse at night." },
    { patient: extraPatients[0], doctor: "Dr. Sadia Karim", day: -14, start: "12:00", status: "Cancelled", paymentStatus: "Refunded", symptoms: "Routine echocardiography review." },
  ];

  for (const item of history) {
    await createAppointment({
      patient: item.patient,
      doctor: findDoctor(item.doctor),
      date: addDaysISO(item.day),
      start: item.start,
      mode: MODES[Math.abs(item.day) % 2],
      status: item.status,
      paymentStatus: item.paymentStatus,
      gateway: Math.abs(item.day) % 3 === 0 ? "sandbox" : "sslcommerz",
      symptoms: item.symptoms,
      review: item.review,
    });
  }

  // ---- Future availability grid -------------------------------------------
  const today = todayISO();
  const now = new Date();
  const existingSlots = await Slot.find({ date: { $gte: today } })
    .select("doctor date startTime")
    .lean<any[]>();
  const taken = new Set(existingSlots.map((s) => `${s.doctor}_${s.date}_${s.startTime}`));

  const slotDocs: any[] = [];
  approved.forEach((doctor, index) => {
    for (let day = 0; day < 10; day++) {
      const date = addDaysISO(day);
      const times = day % 7 === 5 ? ["10:30", "12:00"] : ["09:00", "10:30", "12:00", "16:00", "17:30"];
      times.forEach((start, tIndex) => {
        if (date === today) {
          const [h, m] = start.split(":").map(Number);
          const slotDate = new Date(now);
          slotDate.setHours(h, m, 0, 0);
          if (slotDate.getTime() <= now.getTime() + 60 * 60 * 1000) return;
        }
        const key = `${doctor.profile._id}_${date}_${start}`;
        if (taken.has(key)) return;
        taken.add(key);
        slotDocs.push({
          doctor: doctor.profile._id,
          doctorUser: doctor.user._id,
          doctorName: doctor.name,
          department: doctor.department,
          clinicName: doctor.clinicName,
          date,
          startTime: start,
          endTime: plusMinutes(start, 30),
          fee: doctor.fee,
          mode: MODES[(index + tIndex + day) % 2],
          isBooked: false,
        });
      });
    }
  });
  if (slotDocs.length) await Slot.insertMany(slotDocs);

  // ---- Contact tickets -----------------------------------------------------
  await ContactMessage.insertMany([
    {
      ticketId: "CS-TK-10241",
      name: "Nafisa Anjum",
      email: "nafisa.anjum@example.com",
      subject: "Reschedule a cardiology appointment",
      message:
        "I booked an in-person consultation for next Tuesday but need to move it to the following week due to travel. Could you advise whether the fee carries over?",
      status: "open",
    },
    {
      ticketId: "CS-TK-10238",
      name: "Shafin Ahmed",
      email: "shafin.ahmed@example.com",
      subject: "Invoice needed for insurance claim",
      message:
        "Please share a PDF invoice for appointment CS-2026-8841 with the doctor's BMDC registration number so I can submit it to my insurer.",
      status: "resolved",
    },
    {
      ticketId: "CS-TK-10235",
      name: "Mehjabin Chowdhury",
      email: "mehjabin.chowdhury@example.com",
      subject: "Video consultation audio issue",
      message:
        "During my last online consultation the doctor could not hear me. The consultation was completed over phone instead. Is a partial refund possible?",
      status: "open",
    },
  ]);

  // ---- Wishlist for the demo patient --------------------------------------
  await Wishlist.insertMany([
    { patient: demoPatient._id, doctor: findDoctor("Dr. Ayesha Rahman").profile._id },
    { patient: demoPatient._id, doctor: findDoctor("Dr. Nusrat Jahan").profile._id },
    { patient: demoPatient._id, doctor: findDoctor("Dr. Imran Hossain").profile._id },
  ]);

  // Keep profile aggregates consistent with seeded reviews.
  const ratings = await Review.aggregate([
    { $group: { _id: "$doctor", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  for (const r of ratings) {
    await DoctorProfile.updateOne(
      { _id: r._id },
      { $set: { rating: Math.round(r.avg * 10) / 10, reviewCount: Math.max(r.count, 1) } }
    );
  }

  console.info(
    `[caresync] Seed complete — ${doctorDocs.length} specialists, ${allPatients.length} patients, ${slotDocs.length} open slots.`
  );
  void admin;
}

type CreateAppointmentInput = {
  patient: any;
  doctor: any;
  date: string;
  start: string;
  mode: "In-Person" | "Online";
  status: "Pending" | "Confirmed" | "In-Progress" | "Completed" | "Cancelled";
  paymentStatus: "Paid" | "Unpaid" | "Refunded";
  gateway: "sandbox" | "sslcommerz";
  symptoms: string;
  notes?: string;
  prescription?: any;
  review?: { rating: number; comment: string };
  cancellationReason?: string;
};

async function createAppointment(input: CreateAppointmentInput) {
  const { patient, doctor, date, start, mode, status, paymentStatus, gateway } = input;
  const active = status !== "Cancelled";

  const slot = await Slot.create({
    doctor: doctor.profile._id,
    doctorUser: doctor.user._id,
    doctorName: doctor.name,
    department: doctor.department,
    clinicName: doctor.clinicName,
    date,
    startTime: start,
    endTime: plusMinutes(start, 30),
    fee: doctor.fee,
    mode,
    isBooked: active,
  });

  const bookingRef = `CS-${date.replace(/-/g, "")}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const transactionId =
    paymentStatus === "Unpaid"
      ? ""
      : `TXN${date.replace(/-/g, "")}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const appointment = await Appointment.create({
    patient: patient._id,
    patientName: patient.name,
    patientEmail: patient.email,
    patientPhone: patient.phone || "",
    doctor: doctor.profile._id,
    doctorUser: doctor.user._id,
    doctorName: doctor.name,
    doctorImage: doctor.image,
    department: doctor.department,
    clinicName: doctor.clinicName,
    slot: slot._id,
    date,
    startTime: start,
    endTime: plusMinutes(start, 30),
    mode,
    fee: doctor.fee,
    status,
    paymentStatus,
    transactionId,
    paymentGateway: paymentStatus === "Unpaid" ? "" : gateway,
    symptoms: input.symptoms,
    attendance: status === "Completed" ? "Present" : "Pending",
    prescription: input.prescription || null,
    consultationNotes: input.notes || "",
    cancellationReason: input.cancellationReason || "",
    reviewed: Boolean(input.review),
    activeKey: active ? `${doctor.profile._id}_${date}_${start}` : undefined,
  });

  slot.appointment = appointment._id;
  await slot.save();

  if (paymentStatus !== "Unpaid") {
    await Payment.create({
      appointment: appointment._id,
      patient: patient._id,
      doctor: doctor.profile._id,
      amount: doctor.fee,
      currency: "BDT",
      status: paymentStatus === "Refunded" ? "Refunded" : "Paid",
      gateway,
      transactionId,
      bookingRef,
      bankName: gateway === "sslcommerz" ? "BRAC Bank" : "CareSync Sandbox",
      cardType: "VISA-Debit",
      paidAt: new Date(`${date}T${start}:00`),
    });
  }

  if (input.review) {
    await Review.create({
      patient: patient._id,
      patientName: patient.name,
      patientImage: patient.image || "",
      doctor: doctor.profile._id,
      appointment: appointment._id,
      rating: input.review.rating,
      comment: input.review.comment,
    });
  }

  return appointment;
}
