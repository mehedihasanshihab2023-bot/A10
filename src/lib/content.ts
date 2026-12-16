export const TRUST_METRICS = [
  { value: "10,000+", label: "Consultations completed", detail: "Across 64 cities in Bangladesh" },
  { value: "98.4%", label: "Patient satisfaction", detail: "Based on verified post-visit reviews" },
  { value: "450+", label: "Verified specialists", detail: "BMDC credentials reviewed by our team" },
  { value: "24/7", label: "Care coordination", detail: "Human support for urgent booking issues" },
];

export const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Find the right specialist",
    description:
      "Filter by department, city, consultation fee or rating. Every profile shows verified credentials, clinic address and languages spoken.",
    icon: "Search",
  },
  {
    step: "02",
    title: "Pick a guaranteed slot",
    description:
      "Choose an in-person or online slot that fits your day. CareSync locks the time the moment you begin checkout — no double booking.",
    icon: "CalendarCheck",
  },
  {
    step: "03",
    title: "Pay securely",
    description:
      "Complete payment through SSLCommerz or the CareSync sandbox. Your receipt, transaction ID and invoice are stored instantly.",
    icon: "CreditCard",
  },
  {
    step: "04",
    title: "Get your consultation",
    description:
      "Meet your specialist at the clinic or over secure video. Prescriptions and consultation notes arrive in your dashboard afterwards.",
    icon: "Stethoscope",
  },
];

export const TESTIMONIALS = [
  {
    name: "Farhana Islam",
    role: "Patient · Cardiology follow-up",
    quote:
      "I booked a cardiology slot at 11 pm and was seen the next morning. The doctor already had my reports, and the prescription appeared in my dashboard before I left the clinic.",
    rating: 5,
    image: "https://randomuser.me/api/portraits/women/21.jpg",
  },
  {
    name: "Arif Mahmud",
    role: "Patient · Neurology",
    quote:
      "My father's stroke follow-up used to take a full day of waiting. With CareSync we picked a 4:00 pm slot, paid online and were called in within ten minutes.",
    rating: 5,
    image: "https://randomuser.me/api/portraits/men/29.jpg",
  },
  {
    name: "Nusrat Jahan",
    role: "Parent · Pediatrics",
    quote:
      "The AI assistant helped me understand that my daughter's rash was not an emergency and pointed me to a paediatric dermatologist. That reassurance mattered at midnight.",
    rating: 5,
    image: "https://randomuser.me/api/portraits/women/36.jpg",
  },
  {
    name: "Rashed Karim",
    role: "Patient · Orthopedics",
    quote:
      "Transparent pricing, a real invoice with the doctor's BMDC number, and no surprise charges. I have recommended CareSync to everyone at my office.",
    rating: 4,
    image: "https://randomuser.me/api/portraits/men/48.jpg",
  },
  {
    name: "Sadia Afrin",
    role: "Patient · Dermatology",
    quote:
      "The online consultation was clear and professional. Dr. Tanvir reviewed photos I uploaded and sent a treatment plan the same evening.",
    rating: 5,
    image: "https://randomuser.me/api/portraits/women/51.jpg",
  },
];

export const PARTNER_CENTERS = [
  { name: "Lakeshore Cardiac Centre", city: "Dhaka", type: "Cardiac hospital" },
  { name: "Neuron Health Institute", city: "Dhaka", type: "Neurology centre" },
  { name: "Shishu Care Clinic", city: "Dhaka", type: "Paediatric clinic" },
  { name: "SkinLab Dermatology", city: "Chattogram", type: "Dermatology clinic" },
  { name: "Bone & Joint Specialists", city: "Dhaka", type: "Orthopedic centre" },
  { name: "Green Life Polyclinic", city: "Sylhet", type: "Multi-specialty clinic" },
  { name: "HeartFirst Clinic", city: "Chattogram", type: "Cardiology clinic" },
  { name: "OrthoPlus Centre", city: "Khulna", type: "Orthopedic centre" },
];

export const ADVISORY_TEAM = [
  {
    name: "Prof. Dr. Salma Khatun",
    role: "Clinical Advisor, Internal Medicine",
    bio: "Former professor of medicine with 28 years of teaching and clinical practice. Reviews CareSync clinical safety guidelines.",
    image: "https://randomuser.me/api/portraits/women/79.jpg",
  },
  {
    name: "Dr. Anisur Rahman",
    role: "Advisor, Emergency & Triage",
    bio: "Emergency physician who helped design the red-flag escalation rules used by the CareSync AI Health Assistant.",
    image: "https://randomuser.me/api/portraits/men/60.jpg",
  },
  {
    name: "Dr. Maliha Sattar",
    role: "Advisor, Patient Experience",
    bio: "Family physician focused on health literacy and accessible communication for first-time digital health users.",
    image: "https://randomuser.me/api/portraits/women/17.jpg",
  },
];

export const CLINICAL_STANDARDS = [
  {
    title: "Credential verification",
    description:
      "Every specialist submits a BMDC registration number and licence document. Our team verifies both before a profile becomes bookable.",
  },
  {
    title: "Guaranteed slots",
    description:
      "A slot is locked atomically during checkout. If two patients attempt the same time, the second request is rejected with a clear message.",
  },
  {
    title: "Transparent pricing",
    description:
      "Consultation fees are shown before booking, confirmed at payment, and itemised on every invoice — no hidden platform surcharges.",
  },
  {
    title: "Data privacy",
    description:
      "Medical notes and prescriptions are visible only to the treating specialist, the patient and authorised administrators.",
  },
];

export const FAQS = [
  {
    q: "How do I know a specialist is verified?",
    a: "Verified specialists carry a teal verification badge on their profile. Our team checks the doctor's BMDC registration number and uploaded licence document before approving the listing.",
  },
  {
    q: "What happens if two patients book the same slot?",
    a: "CareSync locks a slot atomically when checkout begins. If another patient completes first, the second booking is rejected before payment and you are prompted to choose a new time.",
  },
  {
    q: "Can I cancel or reschedule an appointment?",
    a: "Pending and confirmed appointments can be cancelled from your patient dashboard. Paid consultations are marked for refund and the slot is released back to the specialist's schedule.",
  },
  {
    q: "Is the AI Health Assistant a replacement for a doctor?",
    a: "No. The assistant offers general triage guidance, suggests the most relevant department and points you to available specialists. It does not diagnose conditions or prescribe medication.",
  },
  {
    q: "Which payment methods are supported?",
    a: "In production CareSync uses SSLCommerz for cards, mobile banking and net banking. In this demo environment the built-in sandbox checkout simulates success, failure and cancellation.",
  },
  {
    q: "Do I receive a prescription after an online consultation?",
    a: "Yes. Specialists issue a digital prescription with medicines, dosage instructions and follow-up advice. It appears in your dashboard and can be downloaded as a PDF invoice or prescription record.",
  },
];

export const SPECIALTY_KEYWORDS: Record<string, string[]> = {
  Cardiology: [
    "chest pain", "chest tightness", "palpitation", "heart", "blood pressure", "hypertension",
    "cholesterol", "ecg", "angina", "shortness of breath", "cardiac", "heartbeat",
  ],
  Neurology: [
    "headache", "migraine", "seizure", "epilepsy", "stroke", "numbness", "tingling",
    "memory", "dizziness", "tremor", "brain", "nerve", "paralysis", "fainting",
  ],
  Pediatrics: [
    "child", "baby", "infant", "newborn", "toddler", "vaccination", "growth",
    "feeding", "paediatric", "pediatric", "my son", "my daughter", "kid",
  ],
  Dermatology: [
    "rash", "skin", "acne", "itch", "eczema", "psoriasis", "hair loss", "dandruff",
    "pigmentation", "mole", "allergy", "hives", "fungal",
  ],
  Orthopedics: [
    "back pain", "knee", "joint", "fracture", "bone", "sprain", "shoulder", "spine",
    "neck pain", "arthritis", "sports injury", "ankle", "hip", "muscle",
  ],
  "General Medicine": [
    "fever", "cough", "cold", "fatigue", "diabetes", "sugar", "thyroid", "infection",
    "stomach", "vomiting", "diarrhea", "weakness", "weight loss", "checkup", "general",
  ],
};

export const RED_FLAGS = [
  "crushing chest pain",
  "severe difficulty breathing",
  "uncontrolled bleeding",
  "sudden weakness on one side",
  "slurred speech",
  "loss of consciousness",
  "suicidal thoughts",
  "severe abdominal pain",
];
