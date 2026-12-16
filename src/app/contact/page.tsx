"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Headset, Mail, MapPin, Phone, Send, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { FaqAccordion } from "@/components/faq-accordion";
import { api } from "@/lib/client";
import { isValidEmail } from "@/lib/utils";

const SUBJECTS = [
  "Appointment or booking issue",
  "Payment, refund or invoice",
  "Specialist verification",
  "Technical problem",
  "Feedback or complaint",
  "Something else",
];

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: SUBJECTS[0], message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState<{ ticketId: string } | null>(null);

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "Please enter your name.";
    if (!isValidEmail(form.email.trim())) errs.email = "Enter a valid email address.";
    if (form.subject.trim().length < 3) errs.subject = "Choose a subject.";
    if (form.message.trim().length < 15) errs.message = "Please describe your issue in at least 15 characters.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setLoading(true);
    try {
      const data = await api<{ ticket: { ticketId: string }; message: string }>("/api/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setTicket(data.ticket);
      toast.success(data.message);
      setForm({ name: "", email: "", subject: SUBJECTS[0], message: "" });
    } catch (err: any) {
      toast.error(err.message || "Could not submit your message. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <section className="mesh-hero border-b border-line">
        <div className="container-page py-12 sm:py-14">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Help & support
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.5rem] sm:leading-[1.1]">
              We&apos;re here to help
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
              Questions about a booking, payment or your specialist profile? Send us a message and our care
              coordination team will reply within one business day.
            </p>
          </div>
        </div>
      </section>

      <section className="section !pt-10">
        <div className="container-page grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Contact form */}
          <div className="card p-6 sm:p-8">
            {ticket ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h2 className="mt-5 text-2xl font-bold text-fg">Support ticket created</h2>
                <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">
                  Thanks for reaching out. Your reference number is{" "}
                  <strong className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[13px] text-primary-strong dark:text-primary">
                    {ticket.ticketId}
                  </strong>
                  . Keep it handy — we reply to the email address you provided within one business day.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" onClick={() => setTicket(null)}>
                    Submit another request
                  </Button>
                  <Link href="/doctors" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg">
                    Browse specialists
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-fg">Send us a message</h2>
                  <p className="mt-1 text-[13.5px] text-muted">All fields are required. We never share your details with third parties.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" required error={errors.name}>
                    <Input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Nafisa Anjum" autoComplete="name" />
                  </Field>
                  <Field label="Email address" required error={errors.email}>
                    <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="you@example.com" autoComplete="email" />
                  </Field>
                </div>
                <Field label="Subject" required error={errors.subject}>
                  <select
                    value={form.subject}
                    onChange={(e) => update("subject", e.target.value)}
                    className="h-11 w-full cursor-pointer rounded-xl border border-line bg-surface px-3.5 text-sm text-fg outline-none transition focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Message" required error={errors.message} hint={`${form.message.length}/2500`}>
                  <Textarea
                    value={form.message}
                    onChange={(e) => update("message", e.target.value)}
                    maxLength={2500}
                    rows={6}
                    placeholder="Tell us what happened, including any booking reference or transaction ID if you have one."
                  />
                </Field>
                <Button type="submit" size="lg" loading={loading} className="w-full sm:w-auto">
                  <Send className="h-4 w-4" /> Submit support ticket
                </Button>
              </form>
            )}
          </div>

          {/* Contact info */}
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
                  <Headset className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-fg">Support hotline</h3>
                  <a href="tel:+8809612345678" className="mt-1 block text-lg font-extrabold text-primary-strong hover:underline dark:text-primary">
                    +880 9612 345 678
                  </a>
                  <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-muted">
                    <Clock className="h-3.5 w-3.5" /> Saturday–Thursday, 9:00 AM – 9:00 PM
                  </p>
                </div>
              </div>
            </div>

            <div className="card border-rose-500/30 bg-rose-500/[0.06] p-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-fg">Emergency helpline</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">
                    For chest pain, breathing difficulty, stroke symptoms or any life-threatening emergency:
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <a href="tel:999" className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-[13px] font-bold text-white transition hover:bg-rose-700">
                      <Phone className="h-3.5 w-3.5" /> Call 999 now
                    </a>
                    <span className="inline-flex items-center rounded-xl border border-rose-500/25 px-3.5 py-2 text-[12.5px] font-semibold text-rose-700 dark:text-rose-300">
                      Shastho Batayon: 16263
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-fg">Email support</h3>
                  <a href="mailto:support@caresync.health" className="mt-1 block text-[14px] font-bold text-primary-strong hover:underline dark:text-primary">
                    support@caresync.health
                  </a>
                  <p className="mt-1 text-[12.5px] text-muted">For refunds, invoices and specialist verification.</p>
                </div>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-fg">Head office</h3>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
                    Level 6, Gulshan Avenue<br />Gulshan-2, Dhaka 1212, Bangladesh
                  </p>
                </div>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl border border-line">
                <iframe
                  title="CareSync head office location on OpenStreetMap"
                  src="https://www.openstreetmap.org/export/embed.html?bbox=90.3980%2C23.7650%2C90.4320%2C23.7920&layer=mapnik&marker=23.7806%2C90.4160"
                  className="h-[220px] w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <p className="mt-2 flex items-center justify-between text-[11.5px] text-muted">
                <span>Gulshan-2, Dhaka 1212</span>
                <a
                  href="https://www.openstreetmap.org/?mlat=23.7806&mlon=90.4160#map=15/23.7806/90.4160"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-semibold text-primary-strong hover:underline dark:text-primary"
                >
                  Open larger map
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-surface-2/60 !pt-4">
        <div className="container-page">
          <div className="mx-auto max-w-3xl">
            <div className="mb-7 text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
                <Ticket className="h-3.5 w-3.5" /> Quick answers
              </span>
              <h2 className="mt-3 text-2xl font-bold text-fg sm:text-3xl">Frequently asked questions</h2>
              <p className="mt-2 text-[14.5px] text-muted">Most support tickets are answered instantly here.</p>
            </div>
            <FaqAccordion />
          </div>
        </div>
      </section>
    </div>
  );
}
