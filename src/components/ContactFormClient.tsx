"use client";

import { useState } from "react";

export default function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          description: message.trim(),
          source: "contact-page",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Unable to send your message right now.");
      }
      setStatus({
        type: "success",
        text: "Thank you for reaching out. Our support team will reply within 24 hours.",
      });
      setName("");
      setEmail("");
      setMessage("");
    } catch (err: unknown) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send message. Please email ekorabazaar@gmail.com.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 mb-10">
      {status && (
        <div
          className={`p-3 rounded-lg text-sm border ${
            status.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {status.text}
        </div>
      )}
      <div>
        <label htmlFor="contact-name" className="block text-sm font-medium text-brand-charcoal mb-1">
          Name
        </label>
        <input
          id="contact-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="w-full p-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sage"
          required
        />
      </div>
      <div>
        <label htmlFor="contact-email" className="block text-sm font-medium text-brand-charcoal mb-1">
          Email
        </label>
        <input
          id="contact-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          className="w-full p-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sage"
          required
        />
      </div>
      <div>
        <label htmlFor="contact-message" className="block text-sm font-medium text-brand-charcoal mb-1">
          Message
        </label>
        <textarea
          id="contact-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can we help?"
          rows={5}
          className="w-full p-3 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sage"
          required
        />
      </div>
      <button
        type="submit"
        disabled={submitting}
        className="mt-2 bg-brand-charcoal text-brand-bg py-3 px-4 md:px-12 rounded-full font-medium hover:bg-brand-sage hover:text-brand-charcoal transition-colors duration-300 w-full md:w-auto disabled:opacity-60 cursor-pointer"
      >
        {submitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
