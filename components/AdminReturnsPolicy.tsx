"use client";

import { useEffect, useState } from "react";

type ReturnsPolicyForm = {
  title: string;
  intro: string;
  returnSectionHeading: string;
  returnReasons: string[];
  returnWindowDays: string;
  excludedSectionHeading: string;
  excludedItemsText: string;
  excludedReportText: string;
  howToReturnHeading: string;
  contactInstruction: string;
  returnInstruction: string;
  refundsHeading: string;
  refundProcessingDays: string;
};

const EMPTY_POLICY: ReturnsPolicyForm = {
  title: "Returns & refunds",
  intro: "Our policy if something is not right.",
  returnSectionHeading: "When you can return an item",
  returnReasons: [
    "The item arrived damaged or faulty.",
    "You received the wrong item.",
    "The item is different from its description.",
  ],
  returnWindowDays: "",
  excludedSectionHeading: "Items we cannot take back",
  excludedItemsText:
    "For hygiene and freshness reasons, perishable goods, live animals and opened personal-care items cannot be returned unless they arrived damaged, spoiled or incorrect.",
  excludedReportText:
    "Please report this on the day of delivery with a photo.",
  howToReturnHeading: "How to return",
  contactInstruction:
    "Contact us with your order number and a short description.",
  returnInstruction:
    "We will tell you how to send the item back or arrange collection.",
  refundsHeading: "Refunds",
  refundProcessingDays: "",
};

const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-gray-800";

export default function AdminReturnsPolicy() {
  const [form, setForm] = useState<ReturnsPolicyForm>(EMPTY_POLICY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPolicy() {
      try {
        const response = await fetch("/api/admin/returns-policy", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success || !data.settings) {
          throw new Error(data.error || "Could not load the returns policy.");
        }

        if (active) {
          setForm({
            ...EMPTY_POLICY,
            ...data.settings,
            returnReasons: Array.isArray(data.settings.returnReasons)
              ? data.settings.returnReasons
              : EMPTY_POLICY.returnReasons,
          });
        }
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load the returns policy."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPolicy();

    return () => {
      active = false;
    };
  }, []);

  function updateField<K extends keyof ReturnsPolicyForm>(
    field: K,
    value: ReturnsPolicyForm[K]
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateReason(index: number, value: string) {
    setForm((current) => ({
      ...current,
      returnReasons: current.returnReasons.map((reason, i) =>
        i === index ? value : reason
      ),
    }));
  }

  function addReason() {
    if (form.returnReasons.length >= 20) return;
    updateField("returnReasons", [...form.returnReasons, ""]);
  }

  function removeReason(index: number) {
    updateField(
      "returnReasons",
      form.returnReasons.filter((_, i) => i !== index)
    );
  }

  async function saveSettings() {
    setMessage("");

    if (!form.title.trim()) {
      setMessage("Please enter a page title.");
      return;
    }

    if (
      !form.returnSectionHeading.trim() ||
      !form.excludedSectionHeading.trim() ||
      !form.howToReturnHeading.trim() ||
      !form.refundsHeading.trim()
    ) {
      setMessage("Please complete all section headings.");
      return;
    }

    if (
      form.returnReasons.length === 0 ||
      form.returnReasons.some((reason) => !reason.trim())
    ) {
      setMessage("Please complete or remove every blank return reason.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/admin/returns-policy", {
        method: "PUT",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          returnReasons: form.returnReasons.map((reason) => reason.trim()),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not save the returns policy.");
      }

      setMessage("Returns Policy saved successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "An unexpected error occurred while saving."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-gray-600">Loading Returns Policy...</p>;
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Returns & Refunds Policy
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Edit the policy customers see on the Returns & Refunds page.
        </p>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-lg bg-orange-50 p-3 text-sm text-orange-800"
        >
          {message}
        </p>
      )}

      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Page introduction</h2>

        <label className={labelClass}>
          Page title
          <input
            className={inputClass}
            value={form.title}
            maxLength={120}
            onChange={(event) => updateField("title", event.target.value)}
          />
        </label>

        <label className={labelClass}>
          Introduction
          <textarea
            className={inputClass}
            rows={3}
            value={form.intro}
            maxLength={500}
            onChange={(event) => updateField("intro", event.target.value)}
          />
        </label>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Return conditions</h2>

        <label className={labelClass}>
          Section heading
          <input
            className={inputClass}
            value={form.returnSectionHeading}
            maxLength={150}
            onChange={(event) =>
              updateField("returnSectionHeading", event.target.value)
            }
          />
        </label>

        <div>
          <p className={labelClass}>Reasons customers can return an item</p>
          <div className="mt-2 space-y-2">
            {form.returnReasons.map((reason, index) => (
              <div key={index} className="flex gap-2">
                <input
                  className={inputClass + " mt-0"}
                  value={reason}
                  maxLength={300}
                  onChange={(event) => updateReason(index, event.target.value)}
                  aria-label={`Return reason ${index + 1}`}
                />
                <button
                  type="button"
                  onClick={() => removeReason(index)}
                  className="shrink-0 rounded-lg border border-red-200 px-3 text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addReason}
            disabled={form.returnReasons.length >= 20}
            className="mt-3 text-sm font-semibold text-orange-700 hover:underline disabled:opacity-50"
          >
            + Add return reason
          </button>
        </div>

        <label className={labelClass}>
          Return period (number of days)
          <input
            type="number"
            min="1"
            max="365"
            className={inputClass}
            value={form.returnWindowDays}
            placeholder="Leave blank until decided"
            onChange={(event) =>
              updateField("returnWindowDays", event.target.value)
            }
          />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            Leave blank if the return period has not yet been approved.
          </span>
        </label>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">
          Items excluded from returns
        </h2>

        <label className={labelClass}>
          Section heading
          <input
            className={inputClass}
            value={form.excludedSectionHeading}
            maxLength={150}
            onChange={(event) =>
              updateField("excludedSectionHeading", event.target.value)
            }
          />
        </label>

        <label className={labelClass}>
          Excluded items and exceptions
          <textarea
            className={inputClass}
            rows={5}
            value={form.excludedItemsText}
            maxLength={3000}
            onChange={(event) =>
              updateField("excludedItemsText", event.target.value)
            }
          />
        </label>

        <label className={labelClass}>
          Reporting instructions for excluded-item exceptions
          <textarea
            className={inputClass}
            rows={3}
            value={form.excludedReportText}
            maxLength={1000}
            onChange={(event) =>
              updateField("excludedReportText", event.target.value)
            }
          />
        </label>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">
          How to return an item
        </h2>

        <label className={labelClass}>
          Section heading
          <input
            className={inputClass}
            value={form.howToReturnHeading}
            maxLength={150}
            onChange={(event) =>
              updateField("howToReturnHeading", event.target.value)
            }
          />
        </label>

        <label className={labelClass}>
          Contact instructions
          <textarea
            className={inputClass}
            rows={3}
            value={form.contactInstruction}
            maxLength={1000}
            onChange={(event) =>
              updateField("contactInstruction", event.target.value)
            }
          />
        </label>

        <label className={labelClass}>
          Return or collection instructions
          <textarea
            className={inputClass}
            rows={3}
            value={form.returnInstruction}
            maxLength={1000}
            onChange={(event) =>
              updateField("returnInstruction", event.target.value)
            }
          />
        </label>
      </div>

      <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold text-gray-900">Refunds</h2>

        <label className={labelClass}>
          Section heading
          <input
            className={inputClass}
            value={form.refundsHeading}
            maxLength={150}
            onChange={(event) =>
              updateField("refundsHeading", event.target.value)
            }
          />
        </label>

        <label className={labelClass}>
          Refund processing period (working days)
          <input
            type="number"
            min="1"
            max="365"
            className={inputClass}
            value={form.refundProcessingDays}
            placeholder="Leave blank until decided"
            onChange={(event) =>
              updateField("refundProcessingDays", event.target.value)
            }
          />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            Leave blank until the refund timeframe is approved.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="/returns"
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold text-orange-700 hover:underline"
        >
          Preview public Returns page
        </a>

        <button
          type="button"
          onClick={saveSettings}
          disabled={saving}
          className="rounded-lg bg-orange-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Returns Policy"}
        </button>
      </div>
    </section>
  );
}
